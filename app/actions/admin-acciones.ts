"use server"
import { revalidatePath } from "next/cache"
import { after } from "next/server"
import { db } from "@/lib/db"
import { auth } from "@/lib/auth"
import { Prisma } from "@prisma/client"
import bcrypt from "bcryptjs"
import { randomBytes } from "crypto"
import { sumarMeses, DIAS_PRUEBA_GRATUITA, DIAS_GRACIA_PAGO, determinarEstadoAlReactivar, registrarEventoSuscripcion } from "@/lib/suscripciones"
import { cancelarNotificacionesPorPrefijo, notificar } from "@/lib/notificaciones"
import { formatCLP } from "@/lib/utils"
import { verificarCuentaActivaOExpulsar } from "@/lib/sesion-activa"
import * as Sentry from "@sentry/nextjs"

async function getAdminSession() {
  const session = await auth()
  if (!session || session.user.role !== "ADMIN" || session.user.esEmpleado) throw new Error("No autorizado")
  await verificarCuentaActivaOExpulsar(session)
  return session
}

/** 12 caracteres al azar — suficiente para una clave temporal de un solo uso. */
function generarPasswordAleatoria(): string {
  return randomBytes(9).toString("base64url").slice(0, 12)
}

// ── Crear cliente ──────────────────────────────────────────────────────
// Por defecto el primer mes es gratis, sea cual sea el plan elegido — el
// plan real recién se cobra cuando termina la prueba (fechaFinPrueba, ver
// aplicarTransicion en lib/suscripciones.ts) — pero el admin puede elegir
// otra fecha (ej. 2 meses gratis de regalo) desde el propio formulario.
// El dueño de la cuenta nunca ve ni define una contraseña acá: la define él
// mismo desde el link de invitación (ver enviarInvitacionCliente en
// password-reset-acciones.ts).
export async function crearClienteNelyx(formData: FormData) {
  const session = await getAdminSession()
  const nombre = formData.get("nombre") as string
  const email = formData.get("email") as string
  const negocio = formData.get("negocio") as string | null
  const telefono = formData.get("telefono") as string | null
  const planId = formData.get("plan") as string
  const fechaInicioInput = formData.get("fechaInicio") as string | null
  const fechaFinPruebaInput = formData.get("fechaFinPrueba") as string | null
  const comentario = (formData.get("comentario") as string | null)?.trim() || null
  const esPrueba = formData.get("esPrueba") === "on"

  const plan = await db.planNelyx.findUnique({ where: { id: planId } })
  if (!plan) throw new Error("Selecciona un plan válido")
  const fechaInicio = fechaInicioInput ? new Date(fechaInicioInput) : new Date()

  // Contraseña al azar que nadie conoce — solo para llenar la columna NOT
  // NULL hasta que el cliente cree la suya propia vía invitación.
  const hashed = await bcrypt.hash(generarPasswordAleatoria(), 10)

  let user
  try {
    user = await db.user.create({
      data: {
        nombre: nombre.trim(),
        email: email.trim().toLowerCase(),
        password: hashed,
        negocio: negocio?.trim() || null,
        telefono: telefono?.trim() || null,
        activo: true,
        rol: "USER",
      },
    })
  } catch (err) {
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") {
      throw new Error("Ya existe una cuenta con ese email.")
    }
    throw err
  }

  let fechaFinPrueba: Date
  if (fechaFinPruebaInput) {
    fechaFinPrueba = new Date(fechaFinPruebaInput)
  } else {
    fechaFinPrueba = new Date(fechaInicio)
    fechaFinPrueba.setDate(fechaFinPrueba.getDate() + DIAS_PRUEBA_GRATUITA)
  }
  const sus = await db.suscripcionNelyx.create({
    data: {
      userId: user.id,
      planId: plan.id,
      estado: "prueba_gratuita",
      fechaInicio,
      fechaFinPrueba,
      precioPlan: 0,
      esPrueba,
    },
  })
  const detalleCreacion = [`Cliente creado con plan ${plan.nombre}${esPrueba ? " (cuenta de prueba)" : ""}`, comentario].filter(Boolean).join(" — ")
  await registrarEventoSuscripcion(sus.id, "creada", detalleCreacion, session.user.name)

  revalidatePath("/admin/clientes")
  return { id: user.id }
}

// ── Editar datos del cliente (nombre, negocio, email, teléfono) ───────
export async function actualizarDatosCliente(userId: string, datos: { nombre: string; negocio: string; email: string; telefono: string }) {
  await getAdminSession()
  const nombre = datos.nombre.trim()
  const email = datos.email.trim().toLowerCase()
  if (!nombre || !email) throw new Error("Nombre y email son obligatorios")

  try {
    await db.user.update({
      where: { id: userId },
      data: { nombre, email, negocio: datos.negocio.trim() || null, telefono: datos.telefono.trim() || null },
    })
  } catch (err) {
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") {
      throw new Error("Ya existe otra cuenta con ese email.")
    }
    throw err
  }
  revalidatePath("/admin/clientes")
}

/**
 * Reintenta ante conflicto de concurrencia (P2034) en una transacción
 * Serializable — mismo patrón que `conTransaccionSerializable` en
 * acciones.ts, duplicado acá porque es un helper interno de implementación,
 * no algo que valga la pena acoplar entre módulos.
 */
async function conTransaccionSerializable<T>(fn: (tx: Prisma.TransactionClient) => Promise<T>): Promise<T> {
  const INTENTOS_MAX = 5
  for (let intento = 1; intento <= INTENTOS_MAX; intento++) {
    try {
      return await db.$transaction(fn, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable })
    } catch (err: any) {
      const esConflictoConcurrencia = err?.code === "P2034"
      if (!esConflictoConcurrencia || intento === INTENTOS_MAX) throw err
      await new Promise(r => setTimeout(r, 30 + Math.random() * 70))
    }
  }
  throw new Error("No se pudo completar la operación por alta concurrencia, intenta de nuevo")
}

// ── Registrar pago de un cobro pendiente ───────────────────────────────
export async function registrarPagoCobro(formData: FormData) {
  const session = await getAdminSession()
  const cobroId = formData.get("cobroId") as string
  const metodoPago = (formData.get("metodoPago") as string) || "transferencia"
  const observacion = (formData.get("observacion") as string | null) || null

  const cobroBase = await db.cobroNelyx.findUnique({ where: { id: cobroId }, include: { suscripcion: true } })
  if (!cobroBase) return

  const resultado = await conTransaccionSerializable(async (tx) => {
    // Se relee "estado" DENTRO de la transacción: dos clics casi
    // simultáneos en "Registrar pago" no deben poder crear dos PagoNelyx
    // para el mismo cobro.
    const cobro = await tx.cobroNelyx.findUnique({ where: { id: cobroId } })
    if (!cobro || cobro.estado === "pagado") return null

    const pago = await tx.pagoNelyx.create({
      data: {
        suscripcionId: cobro.suscripcionId,
        monto: cobro.monto,
        metodoPago,
        observacion,
        estado: "pagado",
      },
    })

    // La recurrencia (cada cuántos meses) se toma del plan QUE LA SUSCRIPCIÓN
    // TIENE HOY, no del nombre guardado en este cobro — en el caso normal
    // son el mismo, y si cambió de plan entremedio, lo correcto es agendar
    // el próximo cobro según el plan vigente ahora. Sin plan asignado
    // (no debería pasar), se asume mensual para no dejar la fecha sin agendar.
    const planVigente = cobroBase.suscripcion.planId
      ? await tx.planNelyx.findUnique({ where: { id: cobroBase.suscripcion.planId }, select: { meses: true } })
      : null
    const fechaProximoCobro = sumarMeses(new Date(), planVigente?.meses ?? 1)

    await tx.cobroNelyx.update({ where: { id: cobroId }, data: { estado: "pagado", pagoId: pago.id } })
    await tx.suscripcionNelyx.update({
      where: { id: cobro.suscripcionId },
      data: { estado: "al_dia", fechaProximoCobro },
    })
    await tx.user.update({ where: { id: cobroBase.suscripcion.userId }, data: { activo: true } })
    await tx.suscripcionNelyxEvento.create({
      data: { suscripcionId: cobro.suscripcionId, tipo: "pago_registrado", detalle: `${formatCLP(Number(cobro.monto))} vía ${metodoPago}`, adminNombre: session.user.name },
    })
    return cobro.suscripcionId
  })

  if (!resultado) return
  await cancelarNotificacionesPorPrefijo(`nelyx:${resultado}:pagopendiente`)

  revalidatePath("/admin/clientes")
}

// ── Editar suscripción (plan, fechas, precio, estado, renovación) ─────
export async function actualizarSuscripcion(formData: FormData) {
  const session = await getAdminSession()
  const suscripcionId = formData.get("suscripcionId") as string
  const planId = formData.get("plan") as string
  const fechaProximoCobroRaw = formData.get("fechaProximoCobro") as string | null
  const fechaFinPruebaRaw = formData.get("fechaFinPrueba") as string | null
  const motivo = (formData.get("motivo") as string | null)?.trim() || null
  const renovacionAutomatica = formData.get("renovacionAutomatica") === "on"
  const generarCobroAhora = formData.get("generarCobroAhora") === "on"

  const sus = await db.suscripcionNelyx.findUnique({ where: { id: suscripcionId } })
  if (!sus) return
  const plan = await db.planNelyx.findUnique({ where: { id: planId } })
  if (!plan) return

  const nuevoPrecio = Number(plan.precio)
  const fechaProximoCobro = fechaProximoCobroRaw ? new Date(fechaProximoCobroRaw) : sus.fechaProximoCobro
  const fechaFinPrueba = fechaFinPruebaRaw ? new Date(fechaFinPruebaRaw) : sus.fechaFinPrueba
  const cambioDePlan = sus.planId !== plan.id
  // Si de verdad cambió el día (no solo se reenvió el mismo valor del form)
  const cambioFecha =
    (!!fechaFinPruebaRaw && sus.fechaFinPrueba?.toISOString().slice(0, 10) !== fechaFinPruebaRaw) ||
    (!!fechaProximoCobroRaw && sus.fechaProximoCobro?.toISOString().slice(0, 10) !== fechaProximoCobroRaw)
  // Mientras sigue en prueba gratuita, guardar este formulario (ej. para
  // correr la fecha de fin de prueba) no debe "adelantar" el precio real —
  // precioPlan se queda en 0 hasta que la prueba termine de verdad (ver
  // aplicarTransicion en lib/suscripciones.ts), salvo que el admin pida
  // generar el cobro ya mismo.
  const seActualizaElPrecio = sus.estado !== "prueba_gratuita" || generarCobroAhora

  await db.suscripcionNelyx.update({
    where: { id: suscripcionId },
    data: { planId: plan.id, ...(seActualizaElPrecio ? { precioPlan: nuevoPrecio } : {}), fechaProximoCobro, fechaFinPrueba, renovacionAutomatica },
  })
  if (cambioDePlan) {
    const planAnteriorNombre = sus.planId
      ? (await db.planNelyx.findUnique({ where: { id: sus.planId }, select: { nombre: true } }))?.nombre ?? "Sin plan"
      : "Sin plan"
    await registrarEventoSuscripcion(suscripcionId, "cambio_plan", [`${planAnteriorNombre} → ${plan.nombre}`, motivo].filter(Boolean).join(" — "), session.user.name)
  } else if (cambioFecha || motivo) {
    // Cambió la fecha de facturación y/o el admin dejó un motivo, sin
    // cambiar de plan — igual queda en el historial, para no perder el
    // "por qué" de un ajuste manual (ej. regalar meses extra gratis).
    const detalle = [cambioFecha ? "Se ajustó la fecha de facturación" : null, motivo].filter(Boolean).join(" — ")
    await registrarEventoSuscripcion(suscripcionId, "ajuste_manual", detalle, session.user.name)
  }

  // Si cambió de plan y se pide generar el cobro del nuevo monto de inmediato
  if (generarCobroAhora) {
    const fechaVencimiento = new Date()
    fechaVencimiento.setDate(fechaVencimiento.getDate() + DIAS_GRACIA_PAGO)
    await db.$transaction([
      db.cobroNelyx.create({
        data: {
          suscripcionId,
          plan: plan.nombre,
          monto: nuevoPrecio,
          fechaEmision: new Date(),
          fechaVencimiento,
          estado: "pendiente",
        },
      }),
      db.suscripcionNelyx.update({ where: { id: suscripcionId }, data: { estado: "pendiente" } }),
      db.suscripcionNelyxEvento.create({
        data: { suscripcionId, tipo: "cobro_generado", detalle: `Cobro manual por ${formatCLP(nuevoPrecio)}`, adminNombre: session.user.name },
      }),
    ])
  }

  revalidatePath("/admin/clientes")
}

// ── Suspender / reactivar / cancelar ───────────────────────────────────
export async function cambiarEstadoCliente(suscripcionId: string, estado: "suspendido" | "al_dia" | "cancelado") {
  const session = await getAdminSession()
  const sus = await db.suscripcionNelyx.findUnique({ where: { id: suscripcionId } })
  if (!sus) return

  // "al_dia" acá siempre significa "reactivar" (el botón "Reactivar" lo usa
  // tanto para una cuenta suspendida como una cancelada) — no se puede
  // asumir que reactivar deja a la cuenta al día: si tenía un cobro vencido
  // sin pagar antes de suspenderla, reactivar no debe borrar esa deuda.
  // El estado real se recalcula aparte; lo único que "al_dia" garantiza
  // acá es que la persona recupera el acceso (activo: true).
  const reactivando = estado === "al_dia"
  const estadoFinal = reactivando ? await determinarEstadoAlReactivar(suscripcionId) : estado

  await db.suscripcionNelyx.update({ where: { id: suscripcionId }, data: { estado: estadoFinal } })
  await db.user.update({ where: { id: sus.userId }, data: { activo: reactivando } })

  const tipoEvento = reactivando ? "reactivada" : estado === "suspendido" ? "suspendida" : "cancelada"
  const detalle = reactivando && estadoFinal !== "al_dia" ? `Quedó en "${estadoFinal}" — seguía con un cobro sin pagar` : null
  await registrarEventoSuscripcion(suscripcionId, tipoEvento, detalle, session.user.name)

  revalidatePath("/admin/clientes")
}

export async function actualizarNotaCliente(suscripcionId: string, nota: string) {
  await getAdminSession()
  await db.suscripcionNelyx.update({ where: { id: suscripcionId }, data: { notas: nota } })
  revalidatePath("/admin/clientes")
}

// ── Marcar/desmarcar como cuenta de prueba ─────────────────────────────
// La excluye del MRR y del monto pendiente en /admin/clientes, y de acá en
// adelante el motor de cobros (aplicarTransicion en lib/suscripciones.ts)
// nunca vuelve a generarle un cobro real: cuando termine su prueba actual
// pasa directo a "al día" sin cobrarle nada.
export async function cambiarEsPruebaCliente(suscripcionId: string, esPrueba: boolean) {
  const session = await getAdminSession()
  await db.suscripcionNelyx.update({ where: { id: suscripcionId }, data: { esPrueba } })
  await registrarEventoSuscripcion(suscripcionId, esPrueba ? "marcada_prueba" : "desmarcada_prueba", null, session.user.name)

  // Si esta suscripción YA tenía un cobro pendiente/vencido real antes de
  // marcarla de prueba, esa deuda no debía seguir viva — sin esto, el
  // cliente seguía viendo el monto en "Mi suscripción" (podía hasta subir
  // un comprobante para algo que el admin ya había condonado) y el cron
  // diario le seguía avisando "pago pendiente" a él y al admin. Se marca
  // "pagado" (reutiliza el estado existente, no un pago real) y queda un
  // evento que lo explica, para no confundirlo con un cobro cobrado de verdad.
  if (esPrueba) {
    const cobrosVivos = await db.cobroNelyx.findMany({
      where: { suscripcionId, estado: { in: ["pendiente", "vencido"] } },
      include: { pago: true },
    })
    for (const cobro of cobrosVivos) {
      const ops: Prisma.PrismaPromise<any>[] = []
      // Un comprobante que el cliente ya subió y está esperando revisión
      // queda sin sentido — se rechaza con un motivo claro (mismo patrón
      // de desvinculación que rechazarPagoCliente) en vez de dejarlo
      // flotando "en revisión" para siempre.
      if (cobro.pago && cobro.pago.estado === "pendiente_confirmacion") {
        ops.push(db.pagoNelyx.update({
          where: { id: cobro.pago.id },
          data: { estado: "rechazado", motivoRechazo: "Cuenta marcada como prueba — el cobro quedó condonado, no hace falta este comprobante." },
        }))
      }
      ops.push(db.cobroNelyx.update({ where: { id: cobro.id }, data: { estado: "pagado", pagoId: null } }))
      ops.push(db.suscripcionNelyxEvento.create({
        data: {
          suscripcionId, tipo: "cobro_condonado_prueba",
          detalle: `${formatCLP(Number(cobro.monto))} — cobro pendiente condonado al marcar la cuenta como prueba`,
          adminNombre: session.user.name,
        },
      }))
      await db.$transaction(ops)
    }
    if (cobrosVivos.length > 0) await cancelarNotificacionesPorPrefijo(`nelyx:${suscripcionId}:pagopendiente`)
  }

  revalidatePath("/admin/clientes")
}

// ── Revisar un comprobante que el cliente subió desde "Mi suscripción" ──
// Nunca se confirma solo — siempre es un clic explícito del admin acá.
export async function confirmarPagoCliente(pagoId: string) {
  const session = await getAdminSession()

  const resultado = await conTransaccionSerializable(async (tx) => {
    const pago = await tx.pagoNelyx.findUnique({ where: { id: pagoId }, include: { cobro: true, suscripcion: true } })
    if (!pago || pago.estado !== "pendiente_confirmacion" || !pago.cobro) return null

    const planVigente = pago.suscripcion.planId
      ? await tx.planNelyx.findUnique({ where: { id: pago.suscripcion.planId }, select: { meses: true } })
      : null
    const fechaProximoCobro = sumarMeses(new Date(), planVigente?.meses ?? 1)

    await tx.pagoNelyx.update({ where: { id: pagoId }, data: { estado: "pagado" } })
    await tx.cobroNelyx.update({ where: { id: pago.cobro.id }, data: { estado: "pagado" } })
    await tx.suscripcionNelyx.update({ where: { id: pago.suscripcionId }, data: { estado: "al_dia", fechaProximoCobro } })
    await tx.user.update({ where: { id: pago.suscripcion.userId }, data: { activo: true } })
    await tx.suscripcionNelyxEvento.create({
      data: { suscripcionId: pago.suscripcionId, tipo: "pago_confirmado", detalle: `${formatCLP(Number(pago.monto))} — comprobante confirmado`, adminNombre: session.user.name },
    })
    return { suscripcionId: pago.suscripcionId, userId: pago.suscripcion.userId, monto: Number(pago.monto) }
  })

  if (!resultado) return
  await cancelarNotificacionesPorPrefijo(`nelyx:${resultado.suscripcionId}:pagopendiente`)
  revalidatePath("/admin/clientes")
  revalidatePath("/dashboard/configuracion")

  // El aviso de "subí un comprobante" solo avisaba admin→cliente en una
  // dirección (ver reportarPagoCliente) — sin esto, el cliente se enteraba
  // de que ya quedó al día recién la próxima vez que entraba por su cuenta.
  after(() => notificar({
    userId: resultado.userId,
    categoria: "renovaciones",
    prioridad: "media",
    titulo: "✅ Tu pago fue confirmado",
    mensaje: `${formatCLP(resultado.monto)} — tu suscripción está al día`,
    accionUrl: "/dashboard/configuracion",
    claveUnica: `nelyx:pago:${pagoId}:confirmado`,
  }).catch(err => Sentry.captureException(err, { extra: { pagoId, etapa: "notificar-pago-confirmado" } })))
}

export async function rechazarPagoCliente(pagoId: string, motivo: string) {
  const session = await getAdminSession()
  const pago = await db.pagoNelyx.findUnique({ where: { id: pagoId }, include: { suscripcion: true } })
  if (!pago || pago.estado !== "pendiente_confirmacion") return

  const motivoLimpio = motivo.trim() || null

  await db.$transaction([
    db.pagoNelyx.update({ where: { id: pagoId }, data: { estado: "rechazado", motivoRechazo: motivoLimpio } }),
    // Se desvincula del cobro (que sigue "pendiente"/"vencido" tal cual
    // estaba) para que el cliente pueda subir un comprobante nuevo —
    // CobroNelyx.pagoId es 1 a 1, así que mientras siga apuntando al
    // rechazado no habría espacio para el siguiente intento.
    db.cobroNelyx.updateMany({ where: { pagoId }, data: { pagoId: null } }),
    db.suscripcionNelyxEvento.create({
      data: { suscripcionId: pago.suscripcionId, tipo: "pago_rechazado", detalle: motivoLimpio, adminNombre: session.user.name },
    }),
  ])

  revalidatePath("/admin/clientes")
  revalidatePath("/dashboard/configuracion")

  // Mismo motivo que en confirmarPagoCliente — sin esto, el cliente no
  // tenía forma de enterarse de que su comprobante fue rechazado hasta la
  // próxima vez que entrara por su cuenta a "Mi suscripción".
  after(() => notificar({
    userId: pago.suscripcion.userId,
    categoria: "renovaciones",
    prioridad: "alta",
    titulo: "❌ Tu comprobante fue rechazado",
    mensaje: motivoLimpio ?? "Subí un comprobante nuevo desde Mi suscripción",
    accionUrl: "/dashboard/configuracion",
    claveUnica: `nelyx:pago:${pagoId}:rechazado`,
  }).catch(err => Sentry.captureException(err, { extra: { pagoId, etapa: "notificar-pago-rechazado" } })))
}

export async function crearSuscripcionParaUsuario(userId: string) {
  const session = await getAdminSession()
  const existe = await db.suscripcionNelyx.findUnique({ where: { userId } })
  if (existe) return
  const fechaInicio = new Date()
  const fechaFinPrueba = new Date(fechaInicio)
  fechaFinPrueba.setDate(fechaFinPrueba.getDate() + DIAS_PRUEBA_GRATUITA)
  // Sin plan asignado a propósito — es una herramienta de reparación para
  // un caso que no debería pasar (usuario sin ninguna suscripción), así que
  // no corresponde adivinar cuál plan le toca. El admin le asigna uno desde
  // "Editar suscripción" apenas la vea en el panel.
  const sus = await db.suscripcionNelyx.create({
    data: { userId, estado: "prueba_gratuita", fechaInicio, fechaFinPrueba, precioPlan: 0 },
  })
  await registrarEventoSuscripcion(sus.id, "creada", null, session.user.name)
  revalidatePath("/admin/clientes")
}
