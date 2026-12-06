import { describe, it, expect, vi } from "vitest"
import { db } from "@/lib/db"
import bcrypt from "bcryptjs"
import { cambiarEstadoCliente, registrarPagoCobro, actualizarDatosCliente, actualizarSuscripcion, crearClienteNelyx } from "@/app/actions/admin-acciones"
import { determinarEstadoAlReactivar } from "@/lib/suscripciones"
import { verificarBloqueoLogin } from "@/app/actions/empleados-acciones"
import { GET as checkSession } from "@/app/api/check-session/route"
import { verificarCuentaActivaOExpulsar } from "@/lib/sesion-activa"

let sesionActual: any = null
vi.mock("@/lib/auth", () => ({
  auth: vi.fn(() => Promise.resolve(sesionActual)),
  demasiadosIntentosDesdeIp: vi.fn(() => Promise.resolve(false)),
  registrarIntentoFallido: vi.fn(() => Promise.resolve()),
}))
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }))
vi.mock("next/headers", () => ({ headers: vi.fn(() => Promise.resolve(new Map())) }))
// Next.js redirect() real lanza un error especial con digest "NEXT_REDIRECT"
// que su propio runtime intercepta — acá se imita lo mínimo necesario para
// poder comprobar, desde el test, a dónde intentó mandar a la persona.
vi.mock("next/navigation", async (importOriginal) => ({
  ...(await importOriginal<typeof import("next/navigation")>()),
  redirect: vi.fn((url: string) => { throw new Error(`NEXT_REDIRECT:${url}`) }),
}))

async function crearAdmin() {
  const admin = await db.user.create({
    data: { nombre: "Admin Nelyx", email: `admin-${Math.random()}@nelyx.cl`, password: "x", rol: "ADMIN" },
  })
  sesionActual = { user: { id: admin.id, name: admin.nombre, role: "ADMIN", esEmpleado: false } }
  return admin
}

async function crearPlanDePrueba(overrides?: { nombre?: string; precio?: number; meses?: number }) {
  return db.planNelyx.create({
    data: { nombre: overrides?.nombre ?? "Mensual", precio: overrides?.precio ?? 20000, meses: overrides?.meses ?? 1 },
  })
}

function formData(campos: Record<string, string>) {
  const fd = new FormData()
  for (const [k, v] of Object.entries(campos)) fd.set(k, v)
  return fd
}

async function crearClienteConSuscripcion(overrides?: { estado?: string; fechaFinPrueba?: Date | null; precioPlan?: number }) {
  const cliente = await db.user.create({
    data: { nombre: "Cliente de prueba", email: `cliente-${Math.random()}@nelyx.cl`, password: await bcrypt.hash("x", 4), rol: "USER", activo: true },
  })
  const plan = await crearPlanDePrueba()
  const sus = await db.suscripcionNelyx.create({
    data: {
      userId: cliente.id,
      planId: plan.id,
      estado: overrides?.estado ?? "al_dia",
      fechaFinPrueba: overrides?.fechaFinPrueba ?? null,
      precioPlan: overrides?.precioPlan ?? 20000,
    },
  })
  return { cliente, sus, plan }
}

// Bug real reportado: el admin suspendía una cuenta de cliente y luego la
// reactivaba — el botón "Reactivar" siempre mandaba la suscripción
// directo a "al_dia", sin importar si en realidad tenía un cobro vencido
// sin pagar. Eso borraba la deuda de la vista del admin como si se
// hubiera pagado sola.
describe("Reactivar una cuenta de cliente (admin/clientes)", () => {
  it("no marca 'al día' una cuenta reactivada que tenía un cobro VENCIDO sin pagar", async () => {
    await crearAdmin()
    const { cliente, sus } = await crearClienteConSuscripcion({ estado: "suspendido" })
    await db.cobroNelyx.create({
      data: {
        suscripcionId: sus.id, plan: "mensual", monto: 20000,
        fechaEmision: new Date(Date.now() - 20 * 86400000),
        fechaVencimiento: new Date(Date.now() - 5 * 86400000), // ya pasó
        estado: "vencido",
      },
    })

    await cambiarEstadoCliente(sus.id, "al_dia") // "Reactivar"

    const susFinal = await db.suscripcionNelyx.findUniqueOrThrow({ where: { id: sus.id } })
    expect(susFinal.estado).toBe("vencido")
    const clienteFinal = await db.user.findUniqueOrThrow({ where: { id: cliente.id } })
    expect(clienteFinal.activo).toBe(true) // recupera el acceso igual, aunque deba plata
  })

  it("no marca 'al día' una cuenta reactivada que tenía un cobro PENDIENTE (no vencido aún)", async () => {
    await crearAdmin()
    const { sus } = await crearClienteConSuscripcion({ estado: "suspendido" })
    await db.cobroNelyx.create({
      data: {
        suscripcionId: sus.id, plan: "mensual", monto: 20000,
        fechaEmision: new Date(),
        fechaVencimiento: new Date(Date.now() + 3 * 86400000), // todavía no vence
        estado: "pendiente",
      },
    })

    await cambiarEstadoCliente(sus.id, "al_dia")

    const susFinal = await db.suscripcionNelyx.findUniqueOrThrow({ where: { id: sus.id } })
    expect(susFinal.estado).toBe("pendiente")
  })

  it("devuelve una cuenta cancelada a 'prueba_gratuita' si la prueba seguía vigente", async () => {
    await crearAdmin()
    const { sus } = await crearClienteConSuscripcion({ estado: "cancelado", fechaFinPrueba: new Date(Date.now() + 10 * 86400000) })

    await cambiarEstadoCliente(sus.id, "al_dia") // "Reactivar" también aplica a cancelado

    const susFinal = await db.suscripcionNelyx.findUniqueOrThrow({ where: { id: sus.id } })
    expect(susFinal.estado).toBe("prueba_gratuita")
  })

  it("sí marca 'al día' una reactivación sin ningún cobro pendiente ni prueba vigente", async () => {
    await crearAdmin()
    const { sus } = await crearClienteConSuscripcion({ estado: "suspendido" })

    await cambiarEstadoCliente(sus.id, "al_dia")

    const susFinal = await db.suscripcionNelyx.findUniqueOrThrow({ where: { id: sus.id } })
    expect(susFinal.estado).toBe("al_dia")
  })
})

describe("determinarEstadoAlReactivar", () => {
  it("devuelve 'al_dia' para una suscripción inexistente (no debería pasar, pero no debe reventar)", async () => {
    const estado = await determinarEstadoAlReactivar("no-existe")
    expect(estado).toBe("al_dia")
  })
})

// Bug relacionado reportado: al suspender una cuenta de cliente, el login
// no distinguía "cuenta suspendida" de "contraseña incorrecta" — la
// persona suspendida no tenía forma de saber por qué no podía entrar.
describe("verificarBloqueoLogin — cuenta suspendida", () => {
  it("reporta suspendido:true para una cuenta con activo:false", async () => {
    await db.user.create({
      data: { nombre: "Cliente suspendido", email: "suspendido-login@nelyx.cl", password: await bcrypt.hash("x", 4), rol: "USER", activo: false },
    })
    const resultado = await verificarBloqueoLogin("suspendido-login@nelyx.cl")
    expect(resultado.registrado).toBe(true)
    expect(resultado.bloqueado).toBe(false)
    expect(resultado.suspendido).toBe(true)
  })

  it("no reporta suspendido:true para una cuenta activa normal", async () => {
    await db.user.create({
      data: { nombre: "Cliente activo", email: "activo-login@nelyx.cl", password: await bcrypt.hash("x", 4), rol: "USER", activo: true },
    })
    const resultado = await verificarBloqueoLogin("activo-login@nelyx.cl")
    expect(resultado.suspendido).toBe(false)
  })
})

// Bug real reportado: Nelyx suspende la cuenta de un negocio (el dueño),
// pero los EMPLEADOS de ese negocio que ya estaban conectados seguían
// adentro — /api/check-session solo revisaba el registro propio del
// empleado (que nadie tocó), nunca el de la cuenta dueña de la que
// depende.
describe("GET /api/check-session — cascada dueño → empleados", () => {
  async function crearNegocioConEmpleado() {
    const dueno = await db.user.create({
      data: { nombre: "Dueño del negocio", email: `dueno-${Math.random()}@nelyx.cl`, password: "x", rol: "USER", activo: true },
    })
    const empleado = await db.user.create({
      data: { nombre: "Empleado", email: `empleado-${Math.random()}@nelyx.cl`, password: "x", rol: "USER", activo: true, cuentaPrincipalId: dueno.id, modulosPermitidos: ["ventas"] },
    })
    return { dueno, empleado }
  }

  it("expulsa a un empleado conectado cuando Nelyx suspende la cuenta del negocio (dueño)", async () => {
    const { dueno, empleado } = await crearNegocioConEmpleado()
    await db.user.update({ where: { id: dueno.id }, data: { activo: false } }) // Nelyx admin suspende el negocio

    // session.user.id = cuenta dueña (por diseño); empleadoId = el propio empleado
    sesionActual = { user: { id: dueno.id, empleadoId: empleado.id } }
    const res = await checkSession()
    const body = await res.json()

    expect(body.activo).toBe(false)
  })

  it("mantiene adentro a un empleado activo de un negocio activo", async () => {
    const { dueno, empleado } = await crearNegocioConEmpleado()
    sesionActual = { user: { id: dueno.id, empleadoId: empleado.id } }
    const res = await checkSession()
    const body = await res.json()

    expect(body.activo).toBe(true)
  })

  it("sigue expulsando a un empleado cuyo PROPIO registro se desactivó (regresión del fix anterior)", async () => {
    const { dueno, empleado } = await crearNegocioConEmpleado()
    await db.user.update({ where: { id: empleado.id }, data: { activo: false } })

    sesionActual = { user: { id: dueno.id, empleadoId: empleado.id } }
    const res = await checkSession()
    const body = await res.json()

    expect(body.activo).toBe(false)
  })
})

// Bug real reportado: una Server Action disparada SIN que la persona haya
// vuelto a navegar antes (ej. parada en un formulario cuando su cuenta se
// desactiva) no pasaba por ningún chequeo fresco — getSession() en cada
// acciones.ts solo decodificaba el JWT, nunca consultaba la DB. El
// middleware sí detecta la cuenta inactiva en ese POST, pero un redirect
// HTTP crudo ahí rompe el protocolo de respuesta que Next.js espera de una
// Server Action ("An unexpected response was received from the server"),
// así que la persona se queda pegada en la pantalla sin ningún aviso.
// verificarCuentaActivaOExpulsar() es la pieza que cada getSession() de
// app/actions/*.ts llama ahora, para que sea la propia Server Action quien
// expulse con redirect() — la única forma que Next.js sí sabe traducir en
// una navegación real del lado del cliente en ese caso.
describe("verificarCuentaActivaOExpulsar — defensa dentro de la Server Action", () => {
  it("no hace nada cuando la cuenta está activa", async () => {
    const user = await db.user.create({
      data: { nombre: "Cuenta activa", email: `activa-${Math.random()}@nelyx.cl`, password: "x", rol: "USER", activo: true },
    })
    await expect(verificarCuentaActivaOExpulsar({ user: { id: user.id } } as any)).resolves.toBeUndefined()
  })

  it("expulsa con redirect() a /auth/forzar-salida cuando la cuenta está desactivada", async () => {
    const user = await db.user.create({
      data: { nombre: "Cuenta desactivada", email: `inactiva-${Math.random()}@nelyx.cl`, password: "x", rol: "USER", activo: false },
    })
    await expect(verificarCuentaActivaOExpulsar({ user: { id: user.id } } as any)).rejects.toThrow("NEXT_REDIRECT:/auth/forzar-salida")
  })

  it("expulsa a un empleado cuya cuenta dueña fue desactivada, aunque su propio registro siga activo", async () => {
    const dueno = await db.user.create({
      data: { nombre: "Dueño suspendido", email: `dueno2-${Math.random()}@nelyx.cl`, password: "x", rol: "USER", activo: false },
    })
    const empleado = await db.user.create({
      data: { nombre: "Empleado", email: `empleado2-${Math.random()}@nelyx.cl`, password: "x", rol: "USER", activo: true, cuentaPrincipalId: dueno.id },
    })
    await expect(verificarCuentaActivaOExpulsar({ user: { id: dueno.id, empleadoId: empleado.id } } as any)).rejects.toThrow("NEXT_REDIRECT:/auth/forzar-salida")
  })

  it("deja pasar a un empleado activo de una cuenta dueña activa", async () => {
    const dueno = await db.user.create({
      data: { nombre: "Dueño activo", email: `dueno3-${Math.random()}@nelyx.cl`, password: "x", rol: "USER", activo: true },
    })
    const empleado = await db.user.create({
      data: { nombre: "Empleado", email: `empleado3-${Math.random()}@nelyx.cl`, password: "x", rol: "USER", activo: true, cuentaPrincipalId: dueno.id },
    })
    await expect(verificarCuentaActivaOExpulsar({ user: { id: dueno.id, empleadoId: empleado.id } } as any)).resolves.toBeUndefined()
  })
})

// Historial de auditoría de la suscripción (nueva funcionalidad pedida
// junto con el fix de suspensión): cada acción del admin debe quedar
// registrada con quién y qué pasó, para "control total" sobre clientes y
// cobranza.
describe("Historial de auditoría de la suscripción", () => {
  it("registra un evento 'suspendida' con el nombre del admin al suspender", async () => {
    const admin = await crearAdmin()
    const { sus } = await crearClienteConSuscripcion({ estado: "al_dia" })

    await cambiarEstadoCliente(sus.id, "suspendido")

    const eventos = await db.suscripcionNelyxEvento.findMany({ where: { suscripcionId: sus.id } })
    expect(eventos).toHaveLength(1)
    expect(eventos[0].tipo).toBe("suspendida")
    expect(eventos[0].adminNombre).toBe(admin.nombre)
  })

  it("registra 'reactivada' y 'cancelada' en sus respectivas transiciones", async () => {
    await crearAdmin()
    const { sus } = await crearClienteConSuscripcion({ estado: "al_dia" })

    await cambiarEstadoCliente(sus.id, "suspendido")
    await cambiarEstadoCliente(sus.id, "al_dia") // reactivar
    await cambiarEstadoCliente(sus.id, "cancelado")

    const eventos = await db.suscripcionNelyxEvento.findMany({ where: { suscripcionId: sus.id }, orderBy: { createdAt: "asc" } })
    expect(eventos.map(e => e.tipo)).toEqual(["suspendida", "reactivada", "cancelada"])
  })

  it("registra 'pago_registrado' con el monto y método al registrar un pago", async () => {
    const admin = await crearAdmin()
    const { sus } = await crearClienteConSuscripcion({ estado: "pendiente" })
    const cobro = await db.cobroNelyx.create({
      data: { suscripcionId: sus.id, plan: "mensual", monto: 20000, fechaEmision: new Date(), fechaVencimiento: new Date(Date.now() + 5 * 86400000), estado: "pendiente" },
    })

    const fd = new FormData()
    fd.set("cobroId", cobro.id)
    fd.set("metodoPago", "efectivo")
    await registrarPagoCobro(fd)

    const eventos = await db.suscripcionNelyxEvento.findMany({ where: { suscripcionId: sus.id, tipo: "pago_registrado" } })
    expect(eventos).toHaveLength(1)
    expect(eventos[0].adminNombre).toBe(admin.nombre)
    expect(eventos[0].detalle).toContain("efectivo")
  })
})

describe("actualizarDatosCliente", () => {
  it("actualiza nombre, negocio, email y teléfono del cliente", async () => {
    await crearAdmin()
    const { cliente } = await crearClienteConSuscripcion()

    await actualizarDatosCliente(cliente.id, { nombre: "Nombre Nuevo", negocio: "Negocio Nuevo", email: `nuevo-${Math.random()}@nelyx.cl`, telefono: "+56912345678" })

    const actualizado = await db.user.findUniqueOrThrow({ where: { id: cliente.id } })
    expect(actualizado.nombre).toBe("Nombre Nuevo")
    expect(actualizado.negocio).toBe("Negocio Nuevo")
    expect(actualizado.telefono).toBe("+56912345678")
  })

  it("rechaza con un mensaje claro si el email ya pertenece a otra cuenta", async () => {
    await crearAdmin()
    const { cliente: clienteA } = await crearClienteConSuscripcion()
    const { cliente: clienteB } = await crearClienteConSuscripcion()

    await expect(
      actualizarDatosCliente(clienteA.id, { nombre: clienteA.nombre, negocio: "", email: clienteB.email, telefono: "" })
    ).rejects.toThrow(/ya existe/i)
  })
})

describe("crearClienteNelyx — fecha de facturación flexible y comentario", () => {
  it("sin indicar fechaFinPrueba, usa el default de 30 días desde la fecha de inicio", async () => {
    await crearAdmin()
    const plan = await crearPlanDePrueba({ nombre: "Plan Normal" })
    const fechaInicio = "2026-01-01"
    const { id: userId } = await crearClienteNelyx(formData({ nombre: "Cliente Default", email: `def-${Math.random()}@nelyx.cl`, plan: plan.id, fechaInicio }))

    const sus = await db.suscripcionNelyx.findUniqueOrThrow({ where: { userId } })
    expect(sus.fechaFinPrueba?.toISOString().slice(0, 10)).toBe("2026-01-31")
  })

  it("con fechaFinPrueba explícita, el admin puede regalar más (o menos) tiempo gratis del default", async () => {
    await crearAdmin()
    const plan = await crearPlanDePrueba({ nombre: "Plan Regalo" })
    const { id: userId } = await crearClienteNelyx(formData({
      nombre: "Cliente Regalo", email: `reg-${Math.random()}@nelyx.cl`, plan: plan.id,
      fechaInicio: "2026-01-01", fechaFinPrueba: "2026-03-01",
    }))

    const sus = await db.suscripcionNelyx.findUniqueOrThrow({ where: { userId } })
    expect(sus.fechaFinPrueba?.toISOString().slice(0, 10)).toBe("2026-03-01")
  })

  it("el comentario opcional queda registrado en el evento de creación", async () => {
    await crearAdmin()
    const plan = await crearPlanDePrueba()
    const { id: userId } = await crearClienteNelyx(formData({
      nombre: "Cliente Con Comentario", email: `com-${Math.random()}@nelyx.cl`, plan: plan.id,
      comentario: "Le ofrecí 2 meses gratis por promoción de lanzamiento",
    }))

    const sus = await db.suscripcionNelyx.findUniqueOrThrow({ where: { userId } })
    const evento = await db.suscripcionNelyxEvento.findFirstOrThrow({ where: { suscripcionId: sus.id, tipo: "creada" } })
    expect(evento.detalle).toContain("Le ofrecí 2 meses gratis por promoción de lanzamiento")
  })
})

describe("actualizarSuscripcion — editar fecha/plan/motivo", () => {
  it("mientras sigue en prueba gratuita, guardar el formulario NO adelanta precioPlan (se queda en 0/Gratis)", async () => {
    await crearAdmin()
    const { sus } = await crearClienteConSuscripcion({ estado: "prueba_gratuita", fechaFinPrueba: new Date(Date.now() + 10 * 86400000), precioPlan: 0 })
    const plan = await db.planNelyx.findUniqueOrThrow({ where: { id: sus.planId! } })

    await actualizarSuscripcion(formData({ suscripcionId: sus.id, plan: plan.id, fechaFinPrueba: "2027-02-01", renovacionAutomatica: "on" }))

    const susFinal = await db.suscripcionNelyx.findUniqueOrThrow({ where: { id: sus.id } })
    expect(Number(susFinal.precioPlan)).toBe(0)
    expect(susFinal.fechaFinPrueba?.toISOString().slice(0, 10)).toBe("2027-02-01")
    expect(susFinal.estado).toBe("prueba_gratuita") // no se ve afectado solo por guardar la fecha
  })

  it("fuera de la prueba gratuita, sí actualiza precioPlan con el precio del plan elegido", async () => {
    await crearAdmin()
    const { sus } = await crearClienteConSuscripcion({ estado: "al_dia" })
    const plan = await db.planNelyx.findUniqueOrThrow({ where: { id: sus.planId! } })

    await actualizarSuscripcion(formData({ suscripcionId: sus.id, plan: plan.id, fechaProximoCobro: "2027-01-01", renovacionAutomatica: "on" }))

    const susFinal = await db.suscripcionNelyx.findUniqueOrThrow({ where: { id: sus.id } })
    expect(Number(susFinal.precioPlan)).toBe(Number(plan.precio))
  })

  it("un motivo sin cambio de plan queda en el historial como 'ajuste_manual'", async () => {
    await crearAdmin()
    const { sus } = await crearClienteConSuscripcion({ estado: "prueba_gratuita", fechaFinPrueba: new Date(Date.now() + 10 * 86400000), precioPlan: 0 })
    const plan = await db.planNelyx.findUniqueOrThrow({ where: { id: sus.planId! } })

    await actualizarSuscripcion(formData({
      suscripcionId: sus.id, plan: plan.id, fechaFinPrueba: "2027-02-01", renovacionAutomatica: "on",
      motivo: "Le ofrecí 2 meses gratis extra por tal motivo",
    }))

    const evento = await db.suscripcionNelyxEvento.findFirstOrThrow({ where: { suscripcionId: sus.id, tipo: "ajuste_manual" } })
    expect(evento.detalle).toContain("Le ofrecí 2 meses gratis extra por tal motivo")
  })

  it("un motivo junto con un cambio de plan se agrega al evento 'cambio_plan', no uno aparte", async () => {
    await crearAdmin()
    const { sus } = await crearClienteConSuscripcion({ estado: "al_dia" })
    const planNuevo = await crearPlanDePrueba({ nombre: "Plan Nuevo", precio: 30000 })

    await actualizarSuscripcion(formData({
      suscripcionId: sus.id, plan: planNuevo.id, fechaProximoCobro: "2027-01-01", renovacionAutomatica: "on",
      motivo: "Subió de plan por más stock",
    }))

    const eventos = await db.suscripcionNelyxEvento.findMany({ where: { suscripcionId: sus.id } })
    expect(eventos).toHaveLength(1)
    expect(eventos[0].tipo).toBe("cambio_plan")
    expect(eventos[0].detalle).toContain("Subió de plan por más stock")
  })
})
