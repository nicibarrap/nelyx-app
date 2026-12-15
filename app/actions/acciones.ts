"use server"
import { unstable_rethrow } from "next/navigation"
import { auth } from "@/lib/auth"
import { db } from "@/lib/db"
import { Prisma } from "@prisma/client"
import { revalidatePath } from "next/cache"
import * as Sentry from "@sentry/nextjs"
import { notificar, cancelarNotificacionesPorPrefijo } from "@/lib/notificaciones"
import { aInterno, formatearStock, deInterno, type FormaVenta } from "@/lib/unidades"
import { registrarMovimientoStock, DIRECCION_MOTIVO_AJUSTE, TIPO_MOVIMIENTO_LABEL, MOTIVOS_PERDIDA_RECONOCIDA, type TipoMovimientoStock } from "@/lib/stock"
import { calcularConsumoFIFO } from "@/lib/lotes"
import { calcularUtilidadVenta } from "@/lib/financial-engine"
import { esSoloLectura, tieneAcceso, puedeEliminar, type ModuloKey } from "@/lib/permisos"
import { hoyEnChile, TZ_CHILE } from "@/lib/timezone"
import { diaOcurrenciaEnMes, esAplicableEnMes, type FrecuenciaCosto } from "@/lib/costos-fijos"
import { verificarCuentaActivaOExpulsar } from "@/lib/sesion-activa"
import { registrarSiProductoQuedaSinEmoji } from "@/lib/catalogo-telemetria"
import { registrarProductoGlobal } from "@/lib/catalogo-global"
import { sugerirClasificacionIA } from "@/lib/emoji-ia"
import { getEmojiProducto } from "@/lib/emojis"
import { resolverCajaParaMovimiento } from "@/app/actions/caja-acciones"
import type { ResultadoVenta } from "@/lib/tipos-venta"
import { ETIQUETAS, calcularDesglosePago, formatCLP, capitalizarSiEsMayuscula } from "@/lib/utils"
import { construirWhereMovimientos } from "@/lib/movimientos-filtro"

async function getSession() {
  const session = await auth()
  if (!session?.user?.id) throw new Error("No autorizado")
  await verificarCuentaActivaOExpulsar(session)
  return session
}

/** Igual que getSession(), pero además rechaza a un empleado sin acceso a
 * ese módulo, o al que se le dejó en "solo lectura" — usarla en toda
 * acción que CREE, EDITE o ELIMINE algo (nunca en una que solo lea).
 *
 * El chequeo de tieneAcceso() es el que de verdad importa acá: la UI ya
 * oculta los módulos no habilitados, y el middleware bloquea navegar a su
 * página (ver middleware.ts), pero una Server Action es un endpoint propio
 * — nada impide invocarla directo (sin pasar por esa página) con el mismo
 * fetch que usa React para cualquier Server Action. El middleware deja
 * pasar esas llamadas a propósito (ver su comentario sobre
 * "next-action"), así que esta función es la única barrera real para
 * ellas. Antes solo chequeaba esSoloLectura(), que únicamente cubre un
 * módulo marcado explícitamente "solo lectura" — un empleado al que
 * directamente NO se le había habilitado el módulo (ni siquiera en modo
 * lectura) pasaba de largo igual. */
async function getSessionEscritura(moduloKey: ModuloKey) {
  const session = await getSession()
  if (!tieneAcceso(session.user.modulosPermitidos, moduloKey)) {
    throw new Error("No tienes acceso a este módulo")
  }
  if (esSoloLectura(session.user.modulosPermitidos, moduloKey)) {
    throw new Error("Tu acceso a este módulo es solo de lectura")
  }
  return session
}

/**
 * Ejecuta `fn` dentro de una transacción Serializable, reintentando unas
 * pocas veces si Postgres detecta un conflicto de concurrencia (error 40001
 * / P2034 de Prisma) en vez de dejar pasar un resultado inconsistente.
 *
 * Se usa en cualquier "leer, calcular y escribir" sobre datos financieros
 * que dos requests casi simultáneas podrían pisarse (ej. dos cajeros o dos
 * pestañas registrando un pago sobre la misma cuenta/deuda a la vez): sin
 * esto, ambas leen el mismo saldo/estado, cada una calcula su propio
 * resultado a partir de ese valor ya obsoleto, y la segunda escritura
 * termina pisando (perdiendo) el efecto de la primera.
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

/**
 * Crea una CuentaPorCobrar con numeración correlativa por usuario, a prueba
 * de condición de carrera. Antes, cada punto que creaba una cuenta calculaba
 * el siguiente número con `aggregate({_max: numero}) + 1` y luego `create`
 * como dos pasos separados y sin transacción — si el mismo usuario generaba
 * dos ventas a crédito casi al mismo tiempo (ej. dos cajeros, o dos
 * pestañas), ambas podían leer el mismo máximo y terminar con el mismo
 * número, sin que nada lo impidiera.
 */
async function crearCuentaPorCobrarConNumero(
  userId: string,
  data: Omit<Prisma.CuentaPorCobrarUncheckedCreateInput, "userId" | "numero">
) {
  return conTransaccionSerializable(async (tx) => {
    const max = await tx.cuentaPorCobrar.aggregate({ where: { userId }, _max: { numero: true } })
    return tx.cuentaPorCobrar.create({ data: { ...data, userId, numero: (max._max.numero ?? 0) + 1 } })
  })
}

/** Validaciones de integridad para los campos numéricos de un producto.
 *  Es una red de seguridad en el servidor: el formulario y el wizard ya
 *  impiden estos valores desde la interfaz, esto solo evita que datos
 *  corruptos o manipulados lleguen a la base de datos. */
function validarNumerosProducto(campos: { precio: number | null; costo: number | null; stock: number | null; stockMinimo: number | null; unidadVentaCantidad?: number | null; ventaMinima?: number | null }) {
  const { precio, costo, stock, stockMinimo, unidadVentaCantidad, ventaMinima } = campos
  if (precio !== null && (!Number.isFinite(precio) || precio < 0)) throw new Error("El precio no puede ser negativo")
  if (costo !== null && (!Number.isFinite(costo) || costo < 0)) throw new Error("El costo no puede ser negativo")
  if (stock !== null && (!Number.isFinite(stock) || stock < 0)) throw new Error("El stock no puede ser negativo")
  if (stockMinimo !== null && (!Number.isFinite(stockMinimo) || stockMinimo < 0)) throw new Error("El stock mínimo no puede ser negativo")
  if (unidadVentaCantidad != null && (!Number.isFinite(unidadVentaCantidad) || unidadVentaCantidad <= 0)) throw new Error("La cantidad por presentación debe ser mayor a 0")
  if (ventaMinima != null && (!Number.isFinite(ventaMinima) || ventaMinima <= 0)) throw new Error("La venta mínima debe ser mayor a 0")
}

// ── MOVIMIENTOS ──────────────────────────────────────────────
// Devuelve {ok,error} en vez de lanzar — mismo motivo que registrarVenta más
// abajo: un throw crudo fuera de la Server Action se enmascara en
// producción. Antes esta función ya distinguía errores propios de errores
// de infraestructura, pero igual los relanzaba (throw) en ambos casos.
export async function ingresarMovimiento(formData: FormData): Promise<{ ok: boolean; error?: string }> {
  try {
    await ingresarMovimientoInterno(formData)
    return { ok: true }
  } catch (err: any) {
    unstable_rethrow(err) // re-lanza redirect()/notFound() de Next sin tocar — ver el comentario de registrarVenta en acciones.ts
    // Los errores propios (validaciones: "Stock insuficiente...", "Datos
    // inválidos", etc.) son un new Error() plano, sin .code — esos se
    // muestran tal cual porque ya son claros. Cualquier error con .code
    // viene de Prisma/la DB (constraint, timeout, conexión) — antes esto
    // llegaba crudo al usuario; ahora se registra en el servidor para
    // poder diagnosticarlo y se muestra un mensaje claro en su lugar.
    if (!err?.code) return { ok: false, error: err instanceof Error ? err.message : "No se pudo registrar el movimiento." }
    console.error("Error en ingresarMovimiento:", err)
    Sentry.captureException(err)
    return { ok: false, error: "No se pudo registrar el movimiento. Intenta de nuevo — si el problema persiste, contáctanos." }
  }
}

async function ingresarMovimientoInterno(formData: FormData) {
  const session = await getSessionEscritura("movimientos")
  const tipo = formData.get("tipo") as string
  const monto = parseFloat(formData.get("monto") as string)
  const fecha = new Date(formData.get("fecha") as string)
  const descripcion = (formData.get("descripcion") as string)?.trim() || null
  const productoId = (formData.get("productoId") as string) || null
  const clienteId = (formData.get("clienteId") as string) || null
  const proveedorId = (formData.get("proveedorId") as string) || null
  const categoria = (formData.get("categoria") as string)?.trim() || null
  const cantidad = parseInt(formData.get("cantidad") as string) || 1
  // Por qué importa este campo acá (antes no se guardaba en absoluto): es
  // la única señal que distingue un Gasto/Retiro/Ingreso Extra pagado en
  // efectivo (afecta el cierre de caja, ver lib/caja.ts) de uno pagado por
  // transferencia o tarjeta (no afecta la plata física de la caja).
  const metodoPago = (formData.get("metodoPago") as string) || "Efectivo"

  if (!tipo || isNaN(monto) || monto <= 0) throw new Error("Datos inválidos")

  // Un producto, cliente o proveedor de OTRA cuenta nunca debe poder quedar
  // asociado a un movimiento propio — sin esto, cualquier cuenta podía
  // pasar el id (adivinado o filtrado) de un producto/cliente/proveedor
  // ajeno y ese nombre terminaba mostrándose dentro de su propio panel.
  const prodParaCosto = productoId
    ? await db.producto.findFirst({ where: { id: productoId, userId: session.user.id }, select: { costo: true, nombre: true, stock: true, formaVenta: true, unidadMedida: true, unidadPersonalizada: true } })
    : null
  if (productoId && !prodParaCosto) throw new Error("Producto no encontrado")
  if (clienteId) {
    const clientePropio = await db.cliente.findFirst({ where: { id: clienteId, userId: session.user.id }, select: { id: true } })
    if (!clientePropio) throw new Error("Cliente no encontrado")
  }
  if (proveedorId) {
    const proveedorPropio = await db.proveedor.findFirst({ where: { id: proveedorId, userId: session.user.id }, select: { id: true } })
    if (!proveedorPropio) throw new Error("Proveedor no encontrado")
  }

  // Validar stock ANTES de crear cualquier registro — mismo chequeo que
  // registrarVentaInterno (el camino real de Venta): registrarMovimientoStock
  // nunca lanza error si el descuento supera el stock disponible, solo lo
  // "clampa" en silencio a 0, así que sin esta validación se podía vender
  // más unidades de las que había sin ningún aviso, dejando además un
  // Movimiento ya creado si el rechazo llegara después.
  if (productoId && tipo === "VENTA" && prodParaCosto?.stock != null && prodParaCosto.stock < cantidad) {
    throw new Error(`Stock insuficiente para "${prodParaCosto.nombre}". Disponible: ${formatearStock(prodParaCosto.stock, prodParaCosto.formaVenta, prodParaCosto.unidadMedida, prodParaCosto.unidadPersonalizada)}`)
  }

  // Snapshot financiero: el costo del producto AL MOMENTO de la venta, para
  // que el historial no cambie si el costo promedio del producto cambia después.
  let costoUnitarioSnap: number | null = null
  let utilidadSnap: number | null = null
  let margenSnap: number | null = null
  let nombreProductoVenta: string | null = null
  if (prodParaCosto && tipo === "VENTA") {
    nombreProductoVenta = prodParaCosto.nombre
    if (prodParaCosto.costo != null) {
      costoUnitarioSnap = Number(prodParaCosto.costo)
      const { utilidad, margen } = calcularUtilidadVenta(monto, costoUnitarioSnap, cantidad)
      utilidadSnap = utilidad
      margenSnap = margen
    }
  }

  // Auto-descontar stock si es VENTA con producto que tiene inventario —
  // ANTES de crear el Movimiento, no después (ver mismo comentario en
  // registrarVentaInterno): exigirStockSuficiente rechaza esta operación
  // completa si el stock ya no alcanza en el momento exacto de aplicarlo
  // (otra venta del mismo producto se adelantó), antes de que el dinero de
  // esta venta quede registrado. El chequeo de arriba (prodParaCosto.stock)
  // sigue dando el mensaje rápido en el caso normal, sin carrera — esto es
  // la garantía real para el caso raro en que sí la hay.
  let movStockCreado: { id: string } | null = null
  if (productoId && tipo === "VENTA") {
    const resultadoStock = await registrarMovimientoStock({
      productoId, userId: session.user.id, tipo: "venta",
      cantidad: -cantidad, exigirStockSuficiente: true,
    })
    movStockCreado = resultadoStock?.movimiento ?? null
  }

  const tipoPagoCheck = formData.get("tipoPago") as string
  // Only create movimiento for cash sales - credit sales register income when payment is received
  let movimientoCreado: { id: string } | null = null
  if (tipo !== "VENTA" || tipoPagoCheck !== "credito") {
    const operadorId = session.user.esEmpleado ? (session.user.empleadoId ?? null) : null
    const cierreCajaId = await resolverCajaParaMovimiento(db, session.user.id, operadorId)
    movimientoCreado = await db.movimiento.create({
      data: {
        tipo: tipo as any,
        monto,
        fecha,
        descripcion,
        categoria,
        productoId,
        clienteId,
        proveedorId,
        costoUnitario: costoUnitarioSnap,
        utilidad: utilidadSnap,
        margen: margenSnap,
        metodoPago,
        cantidad: productoId && tipo === "VENTA" ? cantidad : null,
        // Un retiro es plata tuya saliendo del negocio, no un costo
        // operativo — baja el Disponible (sí es caja real) pero no debería
        // bajar la Utilidad (ver comentario del campo en el schema).
        montoNoOperativo: tipo === "RETIRO" ? monto : 0,
        userId: session.user.id,
        realizadoPorNombre: session.user.esEmpleado ? session.user.name : null,
        realizadoPorEmpleadoId: operadorId,
        cierreCajaId,
      }
    })
    // Conecta el Kardex (creado arriba) con este Movimiento — antes se
    // pasaba movimientoId en el mismo llamado porque el Movimiento se
    // creaba primero; el orden se invirtió a propósito (ver comentario arriba).
    if (movStockCreado) {
      await db.movimientoStock.update({ where: { id: movStockCreado.id }, data: { movimientoId: movimientoCreado.id } })
    }
  }

  // Alerta inmediata si la venta se hizo con margen negativo
  if (margenSnap !== null && margenSnap < 0) {
    await notificar({
      userId: session.user.id, categoria: "alertasGenerales", prioridad: "alta",
      titulo: `Venta con margen negativo: ${nombreProductoVenta ?? "un producto"}`,
      mensaje: `Se vendió bajo costo — utilidad: ${Math.round(utilidadSnap ?? 0).toLocaleString("es-CL")}`,
      accionUrl: "/dashboard/movimientos",
      claveUnica: `margen-neg:${movimientoCreado?.id ?? productoId}:${Date.now()}`,
    })
  }

  // Auto-create CuentaPorCobrar si venta a crédito con cliente
  const tipoPagoIngr = formData.get("tipoPago") as string
  if (tipo === "VENTA" && tipoPagoIngr === "credito" && clienteId) {
    const fechaVenceIngr = formData.get("fechaVence") as string
    await crearCuentaPorCobrarConNumero(session.user.id, {
      clienteId,
      montoOriginal: monto,
      saldoPendiente: monto,
      fechaVenta: new Date(fecha),
      fechaVence: fechaVenceIngr ? new Date(fechaVenceIngr) : null,
      estado: "pendiente",
      costoAsociado: costoUnitarioSnap != null ? costoUnitarioSnap * cantidad : null,
    })
    revalidatePath("/dashboard/cuentas-cobrar")
  }

  revalidatePath("/dashboard/movimientos")
  revalidatePath("/dashboard/resumen")
  revalidatePath("/dashboard/productos")
  revalidatePath("/dashboard/alertas")
  revalidatePath("/dashboard/reportes")
  // Un GASTO puede quedar vinculado a un proveedor (es justo lo que invita
  // a hacer la pestaña "Compras" de su ficha) — sin esto, el gasto recién
  // registrado no aparecía en "Total comprado" hasta otra revalidación.
  if (proveedorId) revalidatePath("/dashboard/proveedores")
  // Una VENTA desde este formulario también puede quedar vinculada a un
  // cliente — misma razón que en registrarVentaInterno.
  if (clienteId) revalidatePath("/dashboard/clientes")
}

// Devuelve {ok,error} en vez de lanzar — ya se hacía a medias acá (ver nota
// vieja más abajo) solo para el permiso "eliminar" aparte; ahora cubre
// también getSessionEscritura y el resto de validaciones de esta función,
// mismo criterio que crearEventoCalendario/crearProducto más arriba.
export async function eliminarMovimiento(id: string): Promise<{ ok: boolean; error?: string }> {
 try {
  const session = await getSessionEscritura("movimientos")
  // Además del acceso normal de escritura a "movimientos" (ya exigido por
  // getSessionEscritura arriba), eliminar requiere el permiso aparte
  // "movimientos:eliminar" — el dueño decide caso por caso si confía esto a
  // un empleado, independiente de si puede registrar movimientos nuevos.
  if (session.user.esEmpleado && !puedeEliminar(session.user.modulosPermitidos, "movimientos")) {
    return { ok: false, error: "No tienes permiso para eliminar movimientos. Pídele al dueño que te habilite esta opción en Usuarios." }
  }
  const mov = await db.movimiento.findFirst({ where: { id, userId: session.user.id } })
  if (!mov) throw new Error("No encontrado")

  // Bitácora: queda un snapshot de texto de lo que había antes de borrarlo
  // — ver RegistroEliminacion en el schema. No es una relación al
  // Movimiento (que para esto mismo está a punto de dejar de existir), así
  // que se arma el resumen ACÁ, con los datos todavía en mano.
  const etiquetaTipo = ETIQUETAS[mov.tipo]?.label ?? mov.tipo
  const resumen = `${etiquetaTipo} de ${formatCLP(Number(mov.monto))}${mov.categoria ? ` — ${mov.categoria}` : ""}${mov.descripcion ? ` — ${mov.descripcion}` : ""} (registrado el ${mov.fecha.toLocaleDateString("es-CL")})`
  await db.registroEliminacion.create({
    data: {
      userId: session.user.id, tipo: "MOVIMIENTO", resumen,
      eliminadoPorNombre: session.user.esEmpleado ? session.user.name : null,
    },
  })

  // Revertir el stock si este movimiento tenía un descuento de inventario asociado
  const movsStock = await db.movimientoStock.findMany({ where: { movimientoId: id, userId: session.user.id } })
  for (const ms of movsStock) {
    await registrarMovimientoStock({
      productoId: ms.productoId, userId: session.user.id, tipo: "devolucion",
      cantidad: -ms.cantidad, // revierte exactamente el delta original
      fechaVencimiento: ms.fechaVencimiento, // ...al mismo lote del que salió, no a uno sin lote
      observacion: "Reversión automática por eliminación del movimiento",
    })
  }

  // Si este movimiento viene de "Marcar como pagado" en Costos Fijos,
  // GeneracionCosto.movimientoId lo referencia con un string suelto (sin
  // relación ni cascada en el esquema) — sin esto, al eliminar el
  // movimiento ese costo fijo quedaba "pagado" para siempre, apuntando a
  // un movimiento que ya no existe, aunque el dinero ya no esté en
  // Movimientos.
  if (mov.tipo === "COSTO_FIJO") {
    await db.generacionCosto.updateMany({
      where: { movimientoId: id },
      data: { pagado: false, fechaPagado: null, movimientoId: null },
    })
  }

  await db.movimiento.delete({ where: { id } })
  revalidatePath("/dashboard/movimientos")
  revalidatePath("/dashboard/resumen")
  revalidatePath("/dashboard/productos")
  revalidatePath("/dashboard/alertas")
  revalidatePath("/dashboard/reportes")
  if (mov.tipo === "COSTO_FIJO") revalidatePath("/dashboard/costos-fijos")
  if (mov.proveedorId) revalidatePath("/dashboard/proveedores")
  if (mov.clienteId) revalidatePath("/dashboard/clientes")
  return { ok: true }
 } catch (err) {
  unstable_rethrow(err) // re-lanza redirect()/notFound() de Next sin tocar — ver el comentario de registrarVenta en acciones.ts
  return { ok: false, error: err instanceof Error ? err.message : "No se pudo eliminar el movimiento." }
 }
}

/** Arma el CSV de Historial de movimientos respetando exactamente los
 * mismos filtros (período, tipo, método de pago, búsqueda) que la
 * pantalla tiene aplicados al momento de exportar — nunca todo el mes
 * entero si el usuario filtró algo, porque entonces el archivo no
 * coincide con lo que estaba mirando. Sin paginar: a diferencia del
 * listado en pantalla, el export trae todas las filas que calzan. */
export interface FilaExportMovimiento {
  fecha: string
  hora: string
  tipo: string
  metodoPago: string
  detalle: string
  monto: number
}

/** Filas listas para armar el Excel en el cliente (ver
 * exportar-movimientos-boton.tsx) — a propósito NO incluye costo, utilidad
 * ni margen: este archivo está pensado para compartir afuera (contador,
 * socio, banco), no como planilla de control interno. */
export async function exportarMovimientosExcel(filtros: { mes: number; anio: number; q?: string; tipo?: string; metodoPago?: string; realizadoPor?: string; orden?: string }): Promise<FilaExportMovimiento[]> {
  const session = await getSession()
  const { orden, ...filtrosWhere } = filtros
  const where = construirWhereMovimientos({ userId: session.user.id, ...filtrosWhere })
  // Mismo orden que se esté viendo en pantalla (ver movimientos/page.tsx) —
  // si alguien invirtió el orden para ubicar el día 1 del mes, el Excel que
  // descarga debería reflejar lo mismo que está mirando, no volver siempre
  // a "más reciente primero" por su cuenta.
  const ordenAsc = orden === "antiguos"
  const movimientos = await db.movimiento.findMany({
    where,
    include: { producto: { select: { nombre: true } } },
    orderBy: [{ fecha: ordenAsc ? "asc" : "desc" }, { createdAt: ordenAsc ? "asc" : "desc" }],
  })

  return movimientos.map(m => {
    // Mismo orden de prioridad que usa la tabla en pantalla para su
    // "Detalle" principal (ver detallePrincipal en tabla-movimientos.tsx) —
    // así el Excel no muestra vacío en ventas con producto, que es la
    // mayoría: ahí descripcion queda null a propósito (el nombre ya se ve
    // en el chip del producto) y solo el producto cuenta la historia.
    const nombreProducto = m.producto?.nombre ? capitalizarSiEsMayuscula(m.producto.nombre) : null
    const descripcion = m.descripcion ? capitalizarSiEsMayuscula(m.descripcion) : null
    const categoria = m.categoria ? capitalizarSiEsMayuscula(m.categoria) : null
    const detalle = nombreProducto ?? descripcion ?? categoria ?? ETIQUETAS[m.tipo]?.label ?? m.tipo

    return {
      fecha: m.fecha.toLocaleDateString("es-CL", { timeZone: "UTC" }),
      hora: m.createdAt ? new Date(m.createdAt).toLocaleTimeString("es-CL", { hour: "2-digit", minute: "2-digit", timeZone: TZ_CHILE }) : "",
      tipo: ETIQUETAS[m.tipo]?.label ?? m.tipo,
      metodoPago: m.metodoPago ?? "",
      detalle,
      monto: Number(m.monto),
    }
  })
}

// ── CAMBIO DE PRODUCTO ──────────────────────────────────────
// Un cliente se lleva un producto distinto al que ya pagó (ej. cambia un
// vino chico por uno grande) — la venta original NUNCA se toca ni se
// borra (sigue contando como lo que de verdad pasó ese día), y en vez de
// eso se crean dos movimientos nuevos enlazados entre sí: una DEVOLUCION
// (revierte el valor y el stock del producto viejo) y una VENTA normal
// del producto nuevo. La diferencia a cobrar o devolver nunca se guarda
// como su propio movimiento — ya queda implícita restando ambas filas
// (ver comentario del enum DEVOLUCION en schema.prisma), así que Resumen
// y Reportes no necesitan ninguna lógica especial para calcularla.
//
// Por qué no hace falta validar "venta a crédito" acá: una venta a
// crédito nunca llega a crear un Movimiento tipo VENTA (ver
// registrarVentaInterno — solo crea la CuentaPorCobrar) — así que
// cualquier fila que SÍ se pueda buscar acá con tipo VENTA fue,
// necesariamente, al contado. Un cambio sobre una venta a crédito queda
// fuera de alcance de esta función simplemente porque no hay ninguna fila
// así que encontrar.

/** Trae lo necesario para mostrar el banner de "modo cambio" en Venta y
 * para validar, antes de armar el carrito nuevo, que esta venta todavía
 * se puede cambiar. No modifica nada. */
export async function obtenerMovimientoParaCambio(id: string) {
  const session = await getSession()
  const mov = await db.movimiento.findFirst({
    where: { id, userId: session.user.id, tipo: "VENTA" },
    include: { producto: { select: { nombre: true } }, movimientoVinculadoDe: { select: { id: true } } },
  })
  if (!mov) throw new Error("Venta no encontrada")
  if (!mov.productoId) throw new Error("Esta venta no tiene un producto asociado — no se puede cambiar por otro.")
  if (mov.movimientoVinculadoDe) throw new Error("Esta venta ya fue cambiada por otra.")
  return {
    id: mov.id,
    productoNombre: mov.producto?.nombre ?? mov.descripcion ?? "Producto",
    monto: Number(mov.monto),
    fecha: mov.fecha.toISOString(),
  }
}

export async function registrarCambioProducto(
  movimientoOrigenId: string,
  items: Array<{ productoId?: string | null; nombre: string; precio: number; cantidad: number; cantidadInterna?: number | null }>,
  fecha: string,
  clienteId?: string | null,
  metodoPago?: string,
  notas?: string,
): Promise<ResultadoVenta> {
  try {
    await registrarCambioProductoInterno(movimientoOrigenId, items, fecha, clienteId, metodoPago, notas)
    return { ok: true }
  } catch (err: any) {
    unstable_rethrow(err) // re-lanza redirect()/notFound() de Next sin tocar — ver el comentario de registrarVenta en acciones.ts
    if (!err?.code) return { ok: false, error: err instanceof Error ? err.message : "No se pudo registrar el cambio." }
    console.error("Error en registrarCambioProducto:", err)
    Sentry.captureException(err)
    return { ok: false, error: "No se pudo registrar el cambio. Intenta de nuevo — si el problema persiste, contáctanos." }
  }
}

async function registrarCambioProductoInterno(
  movimientoOrigenId: string,
  items: Array<{ productoId?: string | null; nombre: string; precio: number; cantidad: number; cantidadInterna?: number | null }>,
  fecha: string,
  clienteId: string | null | undefined,
  metodoPago: string | undefined,
  notas: string | undefined,
) {
  const session = await getSessionEscritura("venta")
  if (!items || items.length === 0) throw new Error("Agrega al menos un producto nuevo")

  const origen = await db.movimiento.findFirst({
    where: { id: movimientoOrigenId, userId: session.user.id, tipo: "VENTA" },
    include: { movimientosStock: true, movimientoVinculadoDe: { select: { id: true } } },
  })
  if (!origen) throw new Error("Venta original no encontrada")
  if (!origen.productoId) throw new Error("Esta venta no tiene un producto asociado — no se puede cambiar por otro.")
  // Chequeo rápido acá (mejor mensaje); la restricción @unique de
  // movimientoVinculadoId en el schema es la que de verdad protege contra
  // dos cambios a la vez sobre la misma venta (dos cajeros, o dos pestañas).
  if (origen.movimientoVinculadoDe) throw new Error("Esta venta ya fue cambiada por otra.")

  if (clienteId) {
    const clientePropio = await db.cliente.findFirst({ where: { id: clienteId, userId: session.user.id }, select: { id: true } })
    if (!clientePropio) throw new Error("Cliente no encontrado")
  }

  for (const item of items) {
    if (item.productoId) {
      const prod = await db.producto.findFirst({ where: { id: item.productoId, userId: session.user.id } })
      if (!prod) throw new Error("Producto no encontrado")
      const cantidadDescuento = item.cantidadInterna ?? item.cantidad
      if (prod.stock !== null && prod.stock < cantidadDescuento) {
        throw new Error(`Stock insuficiente para "${prod.nombre}". Disponible: ${formatearStock(prod.stock, prod.formaVenta, prod.unidadMedida, prod.unidadPersonalizada)}`)
      }
    }
  }

  // ── Devolución del producto viejo ── revierte cada unidad al mismo lote
  // (misma fecha de vencimiento) del que salió en la venta original —
  // igual que hace eliminarMovimiento con una venta completa — pero tipada
  // "devolucion_cliente" (evento de negocio real), no "devolucion" (que
  // queda reservada para la reversión interna de eliminarMovimiento).
  const movsStockDevolucion: { id: string }[] = []
  for (const ms of origen.movimientosStock) {
    const resultado = await registrarMovimientoStock({
      productoId: ms.productoId, userId: session.user.id, tipo: "devolucion_cliente",
      cantidad: -ms.cantidad, fechaVencimiento: ms.fechaVencimiento,
      observacion: "Cambio de producto",
    })
    if (resultado?.movimiento) movsStockDevolucion.push(resultado.movimiento)
  }

  const operadorIdCambio = session.user.esEmpleado ? (session.user.empleadoId ?? null) : null
  const cierreCajaIdCambio = await resolverCajaParaMovimiento(db, session.user.id, operadorIdCambio)
  const devolucion = await db.movimiento.create({
    data: {
      tipo: "DEVOLUCION",
      // Negado: todo lugar que suma DEVOLUCION junto a VENTA/INGRESO_EXTRA
      // (lib/utils.ts, Resumen, Productos, Reportes) hace una suma simple,
      // sin mirar el tipo — un monto negativo es lo que hace que esa suma
      // termine restando exactamente lo que la venta original había sumado,
      // sin que ninguno de esos lugares necesite saber que esta fila es una
      // reversión.
      monto: -Number(origen.monto),
      fecha: new Date(fecha),
      descripcion: `Devolución: ${origen.descripcion ?? "producto"} (cambio)`,
      categoria: origen.categoria,
      productoId: origen.productoId,
      clienteId: origen.clienteId,
      costoUnitario: origen.costoUnitario,
      // Misma razón que monto: negada, resta exactamente la utilidad que la
      // venta original había sumado.
      utilidad: origen.utilidad != null ? -Number(origen.utilidad) : null,
      margen: origen.margen,
      metodoPago: origen.metodoPago,
      cantidad: origen.cantidad,
      userId: session.user.id,
      realizadoPorNombre: session.user.esEmpleado ? session.user.name : null,
      realizadoPorEmpleadoId: operadorIdCambio,
      cierreCajaId: cierreCajaIdCambio,
      movimientoVinculadoId: origen.id,
    },
  })
  if (movsStockDevolucion.length > 0) {
    await db.movimientoStock.updateMany({ where: { id: { in: movsStockDevolucion.map(m => m.id) } }, data: { movimientoId: devolucion.id } })
  }

  // ── Venta del producto nuevo ── mismo patrón que registrarVentaInterno
  // (FIFO automático + snapshot de costo/utilidad), item por item. Solo la
  // PRIMERA fila creada queda enlazada a la devolución (movimientoVinculadoId
  // es única por fila destino) — si el cambio trae más de un producto
  // nuevo, el resto se registra igual de bien, solo sin ese enlace visual
  // en Historial.
  let primeraVentaId: string | null = null
  for (const item of items) {
    const montoItem = Math.round(item.precio * item.cantidad)
    // Mismo criterio que registrarVentaInterno — ver ese comentario.
    const cantidadParaMovimiento = item.productoId ? (item.cantidadInterna ?? item.cantidad) : null
    let costoUnitarioSnap: number | null = null
    let utilidadSnap: number | null = null
    let margenSnap: number | null = null
    if (item.productoId) {
      const prodCosto = await db.producto.findFirst({ where: { id: item.productoId, userId: session.user.id }, select: { costo: true, unidadMedida: true, unidadVentaCantidad: true } })
      if (prodCosto?.costo != null) {
        costoUnitarioSnap = Number(prodCosto.costo)
        const cantidadDescuento = item.cantidadInterna ?? item.cantidad
        const cantidadEnUnidadCosto = prodCosto.unidadVentaCantidad ? cantidadDescuento / prodCosto.unidadVentaCantidad : deInterno(cantidadDescuento, prodCosto.unidadMedida)
        const { utilidad, margen } = calcularUtilidadVenta(montoItem, costoUnitarioSnap, cantidadEnUnidadCosto)
        utilidadSnap = utilidad
        margenSnap = margen
      }
    }

    const movsStockItem: { id: string }[] = []
    if (item.productoId) {
      const cantidadDescuento = item.cantidadInterna ?? item.cantidad
      const planConsumo = await calcularConsumoFIFO(item.productoId, session.user.id, cantidadDescuento)
      for (const consumo of planConsumo) {
        const resultadoStock = await registrarMovimientoStock({
          productoId: item.productoId, userId: session.user.id, tipo: "venta",
          cantidad: -consumo.cantidad, fechaVencimiento: consumo.fechaVencimiento,
          exigirStockSuficiente: true,
        })
        if (resultadoStock?.movimiento) movsStockItem.push(resultadoStock.movimiento)
      }
    }

    const movVenta = await db.movimiento.create({
      data: {
        tipo: "VENTA",
        monto: montoItem,
        fecha: new Date(fecha),
        // Si no hay nota, no repetir el nombre del producto acá: ya se ve en
        // el chip del producto en Historial, duplicarlo ahí abajo solo
        // ensucia la fila. Solo se rellena con item.nombre cuando no hay
        // producto (venta de monto libre) — ahí es el único lugar donde se
        // puede saber qué fue.
        descripcion: notas?.trim() || (item.productoId ? null : item.nombre),
        productoId: item.productoId || null,
        clienteId: clienteId || origen.clienteId || null,
        costoUnitario: costoUnitarioSnap,
        utilidad: utilidadSnap,
        margen: margenSnap,
        metodoPago: metodoPago || null,
        cantidad: cantidadParaMovimiento,
        userId: session.user.id,
        realizadoPorNombre: session.user.esEmpleado ? session.user.name : null,
        realizadoPorEmpleadoId: operadorIdCambio,
        cierreCajaId: cierreCajaIdCambio,
        movimientoVinculadoId: primeraVentaId === null ? devolucion.id : null,
      },
    })
    if (primeraVentaId === null) primeraVentaId = movVenta.id
    if (movsStockItem.length > 0) {
      await db.movimientoStock.updateMany({ where: { id: { in: movsStockItem.map(m => m.id) } }, data: { movimientoId: movVenta.id } })
    }
  }

  revalidatePath("/dashboard/movimientos")
  revalidatePath("/dashboard/resumen")
  revalidatePath("/dashboard/productos")
  revalidatePath("/dashboard/alertas")
  revalidatePath("/dashboard/reportes")
  if (clienteId || origen.clienteId) revalidatePath("/dashboard/clientes")
}

// Next.js censura en producción el mensaje de CUALQUIER error lanzado
// (throw) desde una Server Action — al navegador solo le llega el genérico
// "An error occurred in the Server Components render...", nunca el texto
// real (confirmado en vivo: tanto un error de negocio propio, ej. "Juan no
// tiene habilitado Permite crédito", como un error interno inesperado,
// quedaban reducidos a ese mismo mensaje sin sentido para quien vende).
// Por eso acá no se relanza nada — se devuelve siempre un resultado como
// dato ({ok:true} o {ok:false, error}), que SÍ cruza intacto al cliente.
// Mismo patrón recomendado por Next.js para "errores esperados". Acotado a
// este flujo (Venta) por ahora — el resto de las Server Actions del
// proyecto sigue con throw/catch como antes.
//
// El tipo vive en lib/tipos-venta.ts, no acá — un archivo "use server" solo
// debe exportar funciones async (ver pagos-acciones.ts).

export async function registrarVenta(items: Array<{
  productoId?: string | null
  nombre: string
  precio: number
  cantidad: number
  cantidadInterna?: number | null
}>, fecha: string, descripcion?: string, clienteId?: string | null, descuento?: number, tipoPago?: string, fechaVence?: string, metodoPago?: string): Promise<ResultadoVenta> {
  try {
    await registrarVentaInterno(items, fecha, descripcion, clienteId, descuento, tipoPago, fechaVence, metodoPago)
    return { ok: true }
  } catch (err: any) {
    // verificarCuentaActivaOExpulsar (dentro de getSessionEscritura) expulsa
    // a una cuenta recién desactivada con un redirect() — que Next.js
    // implementa internamente como un throw con mensaje "NEXT_REDIRECT". Sin
    // este rethrow, el catch de abajo lo trataba como un error de negocio
    // cualquiera y mostraba ESE texto crudo como si fuera el motivo del
    // rechazo, en vez de dejarlo seguir su curso y mandar a la persona a la
    // pantalla real de "Tu sesión fue cerrada" (ver forzar-salida/page.tsx).
    unstable_rethrow(err)
    // Sin .code: fue un throw a propósito (ej. "Stock insuficiente",
    // "Juan no tiene habilitado Permite crédito") — su mensaje ya es
    // específico y seguro de mostrar tal cual.
    if (!err?.code) return { ok: false, error: err instanceof Error ? err.message : "No se pudo registrar la venta." }
    console.error("Error en registrarVenta:", err)
    Sentry.captureException(err)
    return { ok: false, error: "No se pudo registrar la venta. Intenta de nuevo — si el problema persiste, contáctanos." }
  }
}

async function registrarVentaInterno(items: Array<{
  productoId?: string | null
  nombre: string
  precio: number
  cantidad: number
  cantidadInterna?: number | null
}>, fecha: string, descripcion?: string, clienteId?: string | null, descuento?: number, tipoPago?: string, fechaVence?: string, metodoPago?: string) {
  const session = await getSessionEscritura("venta")
  if (!items || items.length === 0) throw new Error("Agrega al menos un producto")

  // Un cliente de OTRA cuenta nunca debe poder quedar asociado a esta
  // venta — sin esto, cualquier cuenta podía pasar el id (adivinado o
  // filtrado) del cliente de otro negocio y su nombre/empresa/contacto
  // terminaban mostrándose dentro del propio panel de Movimientos/CxC.
  if (clienteId) {
    const clientePropio = await db.cliente.findFirst({ where: { id: clienteId, userId: session.user.id }, select: { id: true } })
    if (!clientePropio) throw new Error("Cliente no encontrado")
  }

  // Cantidad total pedida por producto, sumando TODAS las líneas del
  // carrito que apunten al mismo productoId — dos líneas del mismo
  // producto (ej. agregado dos veces por error) antes se validaban cada
  // una por separado contra el mismo prod.stock sin restarse entre sí: 4+4
  // con solo 5 de stock pasaba la validación igual, porque ninguna de las
  // dos por sí sola superaba el disponible.
  const cantidadTotalPorProducto = new Map<string, number>()
  for (const item of items) {
    if (!item.productoId) continue
    const cantidadDescuento = item.cantidadInterna ?? item.cantidad
    cantidadTotalPorProducto.set(item.productoId, (cantidadTotalPorProducto.get(item.productoId) ?? 0) + cantidadDescuento)
  }

  // Validar stock (sobre el total agregado) y venta mínima (sobre cada
  // línea individual — el mínimo aplica por línea, no al total del
  // carrito), usando la cantidad interna en gramos/ml cuando el producto
  // es por peso/volumen — y de paso, que cada producto sea realmente de
  // esta cuenta: antes, si el id no calzaba con userId, `prod` quedaba
  // null y el chequeo se saltaba en silencio, dejando crear la venta igual
  // con ese id ajeno.
  for (const item of items) {
    if (item.productoId) {
      const prod = await db.producto.findFirst({ where: { id: item.productoId, userId: session.user.id } })
      if (!prod) throw new Error("Producto no encontrado")
      const cantidadDescuento = item.cantidadInterna ?? item.cantidad
      const cantidadTotal = cantidadTotalPorProducto.get(item.productoId) ?? cantidadDescuento
      if (prod.stock !== null && prod.stock < cantidadTotal) {
        throw new Error(`Stock insuficiente para "${prod.nombre}". Disponible: ${formatearStock(prod.stock, prod.formaVenta, prod.unidadMedida, prod.unidadPersonalizada)}`)
      }
      if (prod.ventaMinima != null && cantidadDescuento < prod.ventaMinima) {
        throw new Error(`La venta mínima de "${prod.nombre}" es ${formatearStock(prod.ventaMinima, prod.formaVenta, prod.unidadMedida, prod.unidadPersonalizada)}`)
      }
    }
  }

  // Calcular subtotal y aplicar descuento proporcionalmente
  const subtotal = items.reduce((a, i) => a + i.precio * i.cantidad, 0)
  const descuentoTotal = Math.min(descuento ?? 0, subtotal)
  const factorDescuento = subtotal > 0 ? (subtotal - descuentoTotal) / subtotal : 1
  const descuentoSuffix = descuentoTotal > 0 ? ` [Desc: $${Math.round(descuentoTotal).toLocaleString("es-CL")} de $${Math.round(subtotal).toLocaleString("es-CL")}]` : ""

  // Verificado ANTES de tocar stock — si se hiciera después del loop que
  // descuenta inventario, un rechazo por límite de crédito dejaría el
  // stock ya descontado sin ninguna venta ni cuenta que lo respalde.
  if (tipoPago === "credito" && clienteId) {
    await verificarLimiteCredito(clienteId, session.user.id, subtotal - descuentoTotal)
  }

  let costoTotalCarrito = 0

  // Se resuelve una sola vez antes del loop (no cambia entre items de una
  // misma venta) — ver resolverCajaParaMovimiento en caja-acciones.ts.
  const operadorIdVenta = session.user.esEmpleado ? (session.user.empleadoId ?? null) : null
  const cierreCajaIdVenta = await resolverCajaParaMovimiento(db, session.user.id, operadorIdVenta)

  // Crear un movimiento por cada producto y descontar stock
  for (const item of items) {
    const montoItem = Math.round(item.precio * item.cantidad * factorDescuento)
    // En unidad interna (gramos/ml/conteo) — se guarda tal cual en el
    // Movimiento (campo "cantidad") para que "Vendidos (total)" en
    // Productos pueda sumar unidades reales en vez de contar filas.
    const cantidadParaMovimiento = item.productoId ? (item.cantidadInterna ?? item.cantidad) : null

    // Snapshot financiero: costo del producto AL MOMENTO de la venta.
    // Se convierte la cantidad interna (siempre en gramos/ml/conteo) de
    // vuelta a la unidad en que está denominado producto.costo, para que
    // el cálculo sea correcto en venta directa por peso/volumen. Cuando el
    // producto se vende en presentación fija (bolsas, botellas...), el
    // costo guardado es "por presentación" — ahí hay que dividir por el
    // tamaño de esa presentación para saber cuántas se vendieron, en vez
    // de convertir por unidadMedida (que es la unidad de COMPRA, sin
    // relación con el precio/costo por bolsa).
    let costoUnitarioSnap: number | null = null
    let utilidadSnap: number | null = null
    let margenSnap: number | null = null
    if (item.productoId) {
      const prodCosto = await db.producto.findFirst({ where: { id: item.productoId, userId: session.user.id }, select: { costo: true, unidadMedida: true, unidadVentaCantidad: true, nombre: true } })
      if (prodCosto?.costo != null) {
        costoUnitarioSnap = Number(prodCosto.costo)
        const cantidadDescuento = item.cantidadInterna ?? item.cantidad
        const cantidadEnUnidadCosto = prodCosto.unidadVentaCantidad
          ? cantidadDescuento / prodCosto.unidadVentaCantidad
          : deInterno(cantidadDescuento, prodCosto.unidadMedida)
        const { utilidad, margen } = calcularUtilidadVenta(montoItem, costoUnitarioSnap, cantidadEnUnidadCosto)
        utilidadSnap = utilidad
        margenSnap = margen
        costoTotalCarrito += costoUnitarioSnap * cantidadEnUnidadCosto
        if (margen !== null && margen < 0) {
          await notificar({
            userId: session.user.id, categoria: "alertasGenerales", prioridad: "alta",
            titulo: `Venta con margen negativo: ${prodCosto.nombre}`,
            mensaje: `Se vendió bajo costo — utilidad: ${Math.round(utilidad).toLocaleString("es-CL")}`,
            accionUrl: "/dashboard/movimientos",
            claveUnica: `margen-neg:${item.productoId}:${Date.now()}`,
          })
        }
      }
    }

    // Descontar stock ANTES de crear el Movimiento (el dinero de la venta),
    // no después: exigirStockSuficiente hace que esto rechace la operación
    // completa si el stock real (bajo lock, en el momento exacto de
    // aplicarlo) ya no alcanza — típicamente porque otra venta del mismo
    // producto se adelantó por una fracción de segundo. Con el orden
    // anterior (Movimiento primero, stock después), ese rechazo llegaba
    // tarde: el Movimiento con el monto completo de la venta ya estaba
    // creado, así que la venta "se cobraba" igual aunque el producto ya no
    // estuviera disponible.
    const movsStockItem: { id: string }[] = []
    if (item.productoId) {
      const cantidadDescuento = item.cantidadInterna ?? item.cantidad
      // FIFO automático: si el producto tiene lotes con vencimiento, la
      // salida se reparte sola entre los que vencen primero — nadie elige
      // nada en Venta. Si la cantidad vendida supera lo que hay en el
      // primer lote, el resto se descuenta del/los siguiente(s), en vez de
      // amarrar la venta completa a un solo lote. Si no tiene ningún lote,
      // sigue funcionando igual que siempre (una sola salida sin lote).
      const planConsumo = await calcularConsumoFIFO(item.productoId, session.user.id, cantidadDescuento)
      for (const consumo of planConsumo) {
        const resultadoStock = await registrarMovimientoStock({
          productoId: item.productoId, userId: session.user.id, tipo: "venta",
          cantidad: -consumo.cantidad, fechaVencimiento: consumo.fechaVencimiento,
          exigirStockSuficiente: true,
        })
        if (resultadoStock?.movimiento) movsStockItem.push(resultadoStock.movimiento)
      }
    }

    // Only create movimiento for cash sales - credit sales only create CuentaPorCobrar
    if (tipoPago !== "credito") {
      const movItem = await db.movimiento.create({
        data: {
          tipo: "VENTA",
          monto: montoItem,
          fecha: new Date(fecha),
          // Mismo criterio que registrarCambioProductoInterno: sin nota, no
          // repetir el nombre del producto (ya se ve en su propio chip) —
          // solo se usa como descripción de respaldo en ventas de monto
          // libre, que no tienen chip de producto que lo muestre.
          descripcion: descripcion?.trim() || (item.productoId ? null : item.nombre),
          productoId: item.productoId || null,
          clienteId: clienteId || null,
          costoUnitario: costoUnitarioSnap,
          utilidad: utilidadSnap,
          margen: margenSnap,
          metodoPago: metodoPago || null,
          cantidad: cantidadParaMovimiento,
          userId: session.user.id,
          realizadoPorNombre: session.user.esEmpleado ? session.user.name : null,
          realizadoPorEmpleadoId: operadorIdVenta,
          cierreCajaId: cierreCajaIdVenta,
        }
      })
      // Conecta el Kardex (creado arriba — puede ser más de una fila si la
      // venta se repartió entre varios lotes) con este Movimiento — antes se
      // pasaba movimientoId en el mismo llamado porque el Movimiento se
      // creaba primero; el orden se invirtió a propósito (ver comentario arriba).
      if (movsStockItem.length > 0) {
        await db.movimientoStock.updateMany({ where: { id: { in: movsStockItem.map(m => m.id) } }, data: { movimientoId: movItem.id } })
      }
    }
  }

  // Auto-create CuentaPorCobrar if venta a crédito con cliente
  // (límite de crédito ya verificado arriba, antes de tocar stock)
  if (tipoPago === "credito" && clienteId) {
    const totalBruto = items.reduce((a, i) => a + i.precio * i.cantidad, 0)
    const descuentoVal = Math.min(descuento ?? 0, totalBruto)
    const totalNeto = totalBruto - descuentoVal
    await crearCuentaPorCobrarConNumero(session.user.id, {
      clienteId,
      montoOriginal: totalNeto,
      saldoPendiente: totalNeto,
      fechaVenta: new Date(fecha),
      fechaVence: fechaVence ? new Date(fechaVence) : null,
      estado: "pendiente",
      costoAsociado: costoTotalCarrito > 0 ? costoTotalCarrito : null,
    })
    revalidatePath("/dashboard/cuentas-cobrar")
  }

  revalidatePath("/dashboard/movimientos")
  revalidatePath("/dashboard/resumen")
  revalidatePath("/dashboard/productos")
  revalidatePath("/dashboard/alertas")
  revalidatePath("/dashboard/reportes")
  // Esta es la función que registra cada venta real desde la pantalla de
  // Venta (al contado y a crédito) — sin esto, el "Total comprado",
  // "Compras" y el segmento automático de la ficha del cliente quedaban
  // desactualizados después de CUALQUIER venta, el camino más frecuente
  // de toda la app.
  if (clienteId) revalidatePath("/dashboard/clientes")
}

// ── CATEGORÍAS PERSONALIZADAS ──────────────────────────────
export async function crearCategoriaPersonalizada(tipo: string, nombre: string) {
  const session = await getSession()
  const nombreLimpio = nombre.trim()
  if (!nombreLimpio) throw new Error("Nombre requerido")
  try {
    await db.categoriaPersonalizada.create({
      data: { nombre: nombreLimpio, tipo, userId: session.user.id }
    })
  } catch {
    // Ignorar si ya existe
  }
  revalidatePath("/dashboard/productos")
  revalidatePath("/dashboard/movimientos")
  revalidatePath("/dashboard/movimientos/nuevo")
  revalidatePath("/dashboard/costos-fijos")
  revalidatePath("/dashboard/proveedores")
  revalidatePath("/dashboard/configuracion")
  return nombreLimpio
}

export async function obtenerCategorias(tipo: string) {
  const session = await getSession()
  const cats = await db.categoriaPersonalizada.findMany({
    where: { userId: session.user.id, tipo },
    orderBy: { nombre: "asc" },
  })
  return cats.map(c => c.nombre)
}

// Las mismas 12 que antes vivían hardcodeadas en proveedores-client.tsx —
// se siembran una sola vez por cuenta (la primera vez que no tiene ninguna
// categoría de tipo PROVEEDOR) para no perder esa comodidad al pasar a
// categorías dinámicas editables desde Configuración, igual que ya pasa
// con Producto/Gasto/Costo Fijo.
const CATEGORIAS_PROVEEDOR_DEFECTO = ["Mercadería","Carnes","Frutas y verduras","Abarrotes","Bebidas","Lácteos","Insumos","Packaging","Servicios","Tecnología","Transporte","Otros"]

// Se llama desde el render de la página de Proveedores (una lectura), no
// desde una Server Action disparada por un botón — por eso no usa
// getSessionEscritura (que lanza error y rompería la carga de la página
// para un empleado en modo solo lectura). El sembrado solo escribe si la
// sesión tiene permiso de ESCRITURA real en "proveedores"; para cualquier
// otro caso (solo lectura, o sin acceso) simplemente no siembra nada y
// devuelve lo que ya exista — nunca hace fallar la página por esto.
export async function obtenerCategoriasProveedor() {
  const session = await getSession()
  const puedeSembrar = tieneAcceso(session.user.modulosPermitidos, "proveedores") && !esSoloLectura(session.user.modulosPermitidos, "proveedores")
  if (puedeSembrar) {
    const existentes = await db.categoriaPersonalizada.count({ where: { userId: session.user.id, tipo: "PROVEEDOR" } })
    if (existentes === 0) {
      await db.categoriaPersonalizada.createMany({
        data: CATEGORIAS_PROVEEDOR_DEFECTO.map(nombre => ({ nombre, tipo: "PROVEEDOR", userId: session.user.id })),
        skipDuplicates: true,
      }).catch(() => {})
    }
  }
  const cats = await db.categoriaPersonalizada.findMany({
    where: { userId: session.user.id, tipo: "PROVEEDOR" },
    orderBy: { nombre: "asc" },
  })
  return cats.map(c => c.nombre)
}

/** Guarda una categoría como sugerencia reutilizable la primera vez que se
 * usa al crear un producto — así, si todavía no existe ninguna categoría
 * guardada, con solo escribir el nombre de un producto (que la sugiere
 * localmente por palabras clave) queda disponible para el siguiente
 * producto y aparece en Configuración, sin que el usuario tenga que ir a
 * crearla a mano aparte. No lanza error si ya existe (mismo patrón que
 * crearCategoriaPersonalizada) ni si la creación falla por cualquier otro
 * motivo — es un efecto secundario, nunca debe hacer fallar la creación
 * del producto en sí. */
async function asegurarCategoriaPersonalizada(userId: string, nombre: string) {
  await db.categoriaPersonalizada.create({
    data: { nombre, tipo: "PRODUCTO", userId },
  }).catch(() => {})
}

/** Todas las categorías personalizadas del usuario, agrupadas por tipo —
 * para mostrarlas juntas en Configuración con opción de eliminar. Excluye
 * "UNIDAD_MEDIDA": comparte la misma tabla (sugerencias reutilizables de
 * texto libre) pero son unidades de medida personalizadas de Productos
 * (ej. "paquete", "caja"), no categorías — mezclarlas acá confundiría más
 * de lo que ayuda. */
export async function obtenerTodasCategoriasPersonalizadas() {
  const session = await getSession()
  const cats = await db.categoriaPersonalizada.findMany({
    where: { userId: session.user.id, tipo: { not: "UNIDAD_MEDIDA" } },
    orderBy: { nombre: "asc" },
  })
  return cats.map(c => ({ id: c.id, nombre: c.nombre, tipo: c.tipo }))
}

/** Elimina una categoría de la lista de sugerencias — no afecta a ningún
 * producto/movimiento que ya la tenga asignada (el campo es texto libre,
 * así que sigue mostrándose igual ahí), solo deja de aparecer como opción
 * rápida al crear algo nuevo. Solo se usa desde Configuración (a diferencia
 * de crearCategoriaPersonalizada, que también se llama desde Productos/
 * Movimientos/Costos Fijos), así que exige escritura en ese módulo. */
export async function eliminarCategoriaPersonalizada(id: string) {
  const session = await getSessionEscritura("configuracion")
  const cat = await db.categoriaPersonalizada.findFirst({ where: { id, userId: session.user.id } })
  if (!cat) throw new Error("Categoría no encontrada")
  await db.categoriaPersonalizada.delete({ where: { id } })
  revalidatePath("/dashboard/productos")
  revalidatePath("/dashboard/movimientos")
  revalidatePath("/dashboard/movimientos/nuevo")
  revalidatePath("/dashboard/costos-fijos")
  revalidatePath("/dashboard/proveedores")
  revalidatePath("/dashboard/configuracion")
}

/** Renombra una categoría de la lista de sugerencias — igual que eliminar,
 * no toca a ningún producto/movimiento que ya tenga asignado el nombre
 * anterior (el campo es texto libre), solo cambia cómo aparece de ahí en
 * adelante como opción rápida al crear algo nuevo. Solo se usa desde
 * Configuración, así que exige escritura en ese módulo (ver
 * eliminarCategoriaPersonalizada). */
export async function renombrarCategoriaPersonalizada(id: string, nuevoNombre: string) {
  const session = await getSessionEscritura("configuracion")
  const nombreLimpio = nuevoNombre.trim()
  if (!nombreLimpio) throw new Error("El nombre no puede quedar vacío")
  const cat = await db.categoriaPersonalizada.findFirst({ where: { id, userId: session.user.id } })
  if (!cat) throw new Error("Categoría no encontrada")
  try {
    await db.categoriaPersonalizada.update({ where: { id }, data: { nombre: nombreLimpio } })
  } catch (err: any) {
    if (err?.code === "P2002") throw new Error(`Ya tienes una categoría llamada "${nombreLimpio}"`)
    throw err
  }
  revalidatePath("/dashboard/productos")
  revalidatePath("/dashboard/movimientos")
  revalidatePath("/dashboard/movimientos/nuevo")
  revalidatePath("/dashboard/costos-fijos")
  revalidatePath("/dashboard/proveedores")
  revalidatePath("/dashboard/configuracion")
  return nombreLimpio
}

// ── PRODUCTOS ──────────────────────────────────────────────
// Devuelve {ok,error} en vez de lanzar — ver el comentario de
// crearEventoCalendario sobre el enmascarado de errores de Next.js en producción.
export async function crearProducto(formData: FormData): Promise<{ ok: boolean; error?: string }> {
 try {
  const session = await getSessionEscritura("productos")
  const nombre = (formData.get("nombre") as string)?.trim()
  if (!nombre) throw new Error("Nombre requerido")

  // Mismo patrón que crearProyectoTarea: nombre único por negocio
  // (insensible a mayúsculas), solo contra productos activos — así se
  // puede volver a usar el nombre de uno que ya se descontinuó, pero no se
  // puede crear sin querer un duplicado exacto del que sigue vigente (como
  // pasó con "Mani": se creó dos veces sin ningún aviso).
  const duplicado = await db.producto.findFirst({ where: { userId: session.user.id, activo: true, nombre: { equals: nombre, mode: "insensitive" } } })
  if (duplicado) throw new Error(`Ya tienes un producto llamado "${duplicado.nombre}" — si quieres sumar stock o cambiarle algo, edítalo en vez de crear uno nuevo.`)

  const precio = formData.get("precio") ? parseFloat(formData.get("precio") as string) : null
  const costo = formData.get("costo") ? parseFloat(formData.get("costo") as string) : null

  const controlaInventarioVal = formData.get("controlaInventario")
  const controlaInventario = controlaInventarioVal === null ? true : controlaInventarioVal === "on" || controlaInventarioVal === "true"

  const formaVenta = ((formData.get("formaVenta") as string) || "unidad") as FormaVenta
  const unidadMedida = (formData.get("unidadMedida") as string) || "unidad"
  const unidadPersonalizada = unidadMedida === "personalizada" ? ((formData.get("unidadPersonalizada") as string)?.trim() || null) : null

  const unidadVentaCantidadVal = formData.get("unidadVentaCantidad")
  const unidadVentaCantidad = unidadVentaCantidadVal && unidadVentaCantidadVal !== "" ? parseFloat(unidadVentaCantidadVal as string) : null
  const unidadVentaTipo = (formData.get("unidadVentaTipo") as string)?.trim() || null

  const imagenBase64 = (formData.get("imagenBase64") as string) || null

  let stock: number | null = null
  let stockMinimo: number | null = null
  if (controlaInventario) {
    const stockVal = formData.get("stock")
    stock = stockVal !== null && stockVal !== "" ? aInterno(parseFloat(stockVal as string), unidadMedida) : null
    const stockMinimoVal = formData.get("stockMinimo")
    stockMinimo = stockMinimoVal !== null && stockMinimoVal !== "" ? aInterno(parseFloat(stockMinimoVal as string), unidadMedida) : null
  }

  if (unidadMedida === "personalizada" && unidadPersonalizada) {
    await db.categoriaPersonalizada.create({
      data: { nombre: unidadPersonalizada, tipo: "UNIDAD_MEDIDA", userId: session.user.id },
    }).catch(() => {})
  }

  validarNumerosProducto({ precio, costo, stock, stockMinimo, unidadVentaCantidad })

  // Respaldo del lado del servidor para cuando no llegó categoría desde el
  // formulario (ej. el asistente no alcanzó a terminar su propia sugerencia
  // por IA antes de que el usuario confirmara, o algún otro llamador de esta
  // acción) — mismo motivo que en importarProductosMasivo.
  let categoriaFinal = (formData.get("categoria") as string)?.trim() || null
  let emojiSugeridoPorIA: string | null = null
  if (!categoriaFinal) {
    const sugerido = await sugerirClasificacionIA(nombre).catch(() => null)
    if (sugerido) { categoriaFinal = sugerido.categoria; emojiSugeridoPorIA = sugerido.emoji }
  }

  // El emoji normalmente ya viene elegido desde el cliente (wizard o
  // escaneo), precargado con la misma sugerencia por palabra clave/IA que ve
  // el usuario ahí, pero editable por si quiere poner uno distinto. Si no
  // llega nada desde el cliente (otros llamadores, tests), se calcula acá
  // del mismo modo, para que el producto nunca quede sin emoji guardado.
  const emojiEnviado = (formData.get("emoji") as string)?.trim() || null
  const emojiFinal = emojiEnviado || emojiSugeridoPorIA || getEmojiProducto(nombre, categoriaFinal)

  let producto
  try {
    producto = await db.producto.create({
      data: {
        nombre,
        precio,
        costo,
        descripcion: (formData.get("descripcion") as string)?.trim() || null,
        categoria: categoriaFinal,
        emoji: emojiFinal,
        sku: (formData.get("sku") as string)?.trim() || null,
        codigoBarras: (formData.get("codigoBarras") as string)?.trim() || null,
        // El stock real se establece después, vía Kardex (tipo "inventario_inicial"),
        // para que quede trazado como un lote propio — con su fecha de
        // vencimiento si se informó — en vez de aparecer "de la nada".
        stock: controlaInventario && stock !== null ? 0 : stock,
        stockMinimo,
        unidadMedida,
        unidadPersonalizada,
        formaVenta,
        controlaInventario,
        imagenBase64,
        unidadVentaCantidad,
        unidadVentaTipo,
        userId: session.user.id,
      },
    })
  } catch (err: any) {
    if (err?.code === "P2002") {
      const campo = (err?.meta?.target as string[] | undefined)?.includes("codigoBarras") ? "código de barras" : "SKU"
      throw new Error(`Ya tienes otro producto con ese mismo ${campo}`)
    }
    throw err
  }
  if (producto.categoria) await asegurarCategoriaPersonalizada(session.user.id, producto.categoria)
  registrarSiProductoQuedaSinEmoji(producto.nombre, producto.categoria)
  await registrarProductoGlobal(producto.codigoBarras, producto.nombre, producto.categoria)

  if (controlaInventario && stock !== null && stock > 0) {
    const fechaVencVal = formData.get("fechaVencimiento") as string | null
    try {
      await registrarMovimientoStock({
        productoId: producto.id, userId: session.user.id, tipo: "inventario_inicial",
        cantidad: stock,
        costoUnitario: costo ?? null,
        fechaVencimiento: fechaVencVal ? new Date(fechaVencVal) : null,
      })
    } catch {
      // El producto ya se creó bien — si el registro de Kardex del stock
      // inicial falla por cualquier motivo, no hacemos que toda la
      // creación parezca fallida. Se corrige después con "Ajustar stock".
      await db.producto.update({ where: { id: producto.id }, data: { stock } }).catch(() => {})
    }
  }

  revalidatePath("/dashboard/productos")
  revalidatePath("/dashboard/resumen")
  return { ok: true }
 } catch (err) {
  unstable_rethrow(err) // re-lanza redirect()/notFound() de Next sin tocar — ver el comentario de registrarVenta en acciones.ts
  return { ok: false, error: err instanceof Error ? err.message : "No se pudo crear el producto." }
 }
}

/**
 * Crea varios productos de una sola vez desde una importación de Excel —
 * reutiliza exactamente la misma conversión de stock (aInterno) que usa el
 * wizard normal, así que el resultado es idéntico a haberlos creado uno por
 * uno a mano. Si una fila falla, se sigue con el resto y se informa cuál
 * falló y por qué, en vez de perder toda la importación.
 */
export async function importarProductosMasivo(productos: {
  nombre: string
  categoria: string | null
  sku: string | null
  codigoBarras: string | null
  precio: number | null
  costo: number | null
  formaVenta: "unidad" | "peso"
  stock: number
  stockMinimo: number
  descripcion: string | null
  fechaVencimiento?: string | null
  emoji?: string | null
}[]): Promise<{ ok: boolean; error?: string; exitosos: number; total: number; errores: string[] }> {
 try {
  const session = await getSessionEscritura("productos")
  if (!productos || productos.length === 0) throw new Error("No hay productos para importar")
  // Tope defensivo — un catálogo real cabe muy por debajo de esto. Sin
  // límite, esta Server Action se puede llamar directo (sin pasar por la
  // UI ni por el Excel) con un arreglo enorme, forzando miles de creates
  // secuenciales en un solo request.
  if (productos.length > 2000) throw new Error("Máximo 2000 productos por importación — divide tu archivo en partes más chicas")

  const errores: string[] = []
  let exitosos = 0
  // Tope de llamadas a la IA por importación — igual que el tope de avisos
  // a Sentry más abajo, para no sumarle de golpe 100-200+ llamadas de red
  // secuenciales a una importación grande (esta Server Action corre con
  // maxDuration=100s). Con 15 alcanza para cubrir casos sueltos sin
  // arriesgar que una importación con muchos productos sin categoría se
  // quede sin tiempo — el resto simplemente sigue sin categoría (como
  // antes) y queda en el aviso de Sentry para agregarlo al diccionario.
  const MAX_INTENTOS_IA_IMPORTACION = 15
  let intentosIA = 0

  // Mismo criterio de nombre duplicado que crearProducto, pero resuelto en
  // un solo query antes del loop (no uno por fila — con hasta 2000 filas
  // sería demasiado) y actualizado a medida que se importa, para agarrar
  // también dos filas con el mismo nombre dentro del propio archivo.
  const existentes = await db.producto.findMany({ where: { userId: session.user.id, activo: true }, select: { nombre: true } })
  const nombresUsados = new Set(existentes.map(p => p.nombre.trim().toLowerCase()))

  for (const p of productos) {
    try {
      const nombreNormalizado = p.nombre.trim().toLowerCase()
      if (nombresUsados.has(nombreNormalizado)) throw new Error("Ya existe un producto activo con este nombre")

      // Si ni el Excel ni las palabras clave locales (ver
      // lib/importacion-productos.ts) trajeron una categoría, se intenta
      // con IA antes de crear el producto — así la categoría (que sí queda
      // guardada, a diferencia del emoji) sirve para elegir un buen emoji
      // genérico cada vez que se muestre este producto, para siempre.
      let categoriaFinal = p.categoria
      if (!categoriaFinal && intentosIA < MAX_INTENTOS_IA_IMPORTACION) {
        intentosIA++
        const sugerido = await sugerirClasificacionIA(p.nombre).catch(() => null)
        if (sugerido) categoriaFinal = sugerido.categoria
      }

      const unidadMedida = p.formaVenta === "peso" ? "kg" : "unidad"
      const stockInterno = aInterno(p.stock, unidadMedida)
      const emojiFinal = p.emoji?.trim() || getEmojiProducto(p.nombre, categoriaFinal)
      const producto = await db.producto.create({
        data: {
          nombre: p.nombre,
          precio: p.precio,
          costo: p.costo,
          descripcion: p.descripcion,
          categoria: categoriaFinal,
          emoji: emojiFinal,
          sku: p.sku,
          codigoBarras: p.codigoBarras,
          stock: 0, // se establece después vía Kardex, igual que en la creación manual
          stockMinimo: aInterno(p.stockMinimo, unidadMedida),
          unidadMedida,
          formaVenta: p.formaVenta,
          controlaInventario: true,
          userId: session.user.id,
        },
      })
      if (stockInterno > 0) {
        await registrarMovimientoStock({
          productoId: producto.id, userId: session.user.id, tipo: "inventario_inicial",
          cantidad: stockInterno,
          costoUnitario: p.costo ?? null,
          fechaVencimiento: p.fechaVencimiento ? new Date(p.fechaVencimiento) : null,
        })
      }
      nombresUsados.add(nombreNormalizado)
      exitosos++
      // Tope para no gastar de golpe la cuota de eventos de Sentry si se
      // importa un catálogo grande con muchos productos sin clasificar —
      // con 20 por archivo ya alcanza para notar el patrón.
      if (exitosos <= 20) registrarSiProductoQuedaSinEmoji(producto.nombre, producto.categoria)
      await registrarProductoGlobal(producto.codigoBarras, producto.nombre, producto.categoria)
    } catch (err: any) {
      const motivo = err?.code === "P2002" ? "SKU o código de barras duplicado" : (err?.message ?? "error desconocido")
      errores.push(`Fila "${p.nombre}": ${motivo}`)
    }
  }

  // Una vez por categoría distinta usada en el archivo, no una vez por
  // fila — con 2000 productos y pocas categorías repetidas, evita cientos
  // de escrituras redundantes que de todas formas terminarían ignoradas
  // por el constraint único.
  const categoriasUsadas = new Set(productos.map(p => p.categoria).filter((c): c is string => !!c))
  for (const categoria of categoriasUsadas) await asegurarCategoriaPersonalizada(session.user.id, categoria)

  revalidatePath("/dashboard/productos")
  revalidatePath("/dashboard/resumen")
  return { ok: true, exitosos, total: productos.length, errores }
 } catch (err) {
  unstable_rethrow(err) // re-lanza redirect()/notFound() de Next sin tocar — ver el comentario de registrarVenta en acciones.ts
  return { ok: false, error: err instanceof Error ? err.message : "No se pudo importar.", exitosos: 0, total: productos?.length ?? 0, errores: [] }
 }
}

export async function actualizarProducto(id: string, formData: FormData): Promise<{ ok: boolean; error?: string }> {
 try {
  const session = await getSessionEscritura("productos")
  const prod = await db.producto.findFirst({ where: { id, userId: session.user.id } })
  if (!prod) throw new Error("Producto no encontrado")

  const nombre = (formData.get("nombre") as string)?.trim()
  if (!nombre) throw new Error("Nombre requerido")

  // Mismo chequeo que al crear — evita que editar el nombre de un producto
  // lo deje con el mismo nombre que otro que ya tienes activo.
  const duplicado = await db.producto.findFirst({ where: { userId: session.user.id, activo: true, id: { not: id }, nombre: { equals: nombre, mode: "insensitive" } } })
  if (duplicado) throw new Error(`Ya tienes un producto llamado "${duplicado.nombre}" — no puedes dejar dos con el mismo nombre.`)

  const precio = formData.get("precio") ? parseFloat(formData.get("precio") as string) : null
  const costo = formData.get("costo") ? parseFloat(formData.get("costo") as string) : null

  // El formulario de editar solo muestra la sección de inventario (unidad
  // de medida, presentación, stock, SKU, código de barras) cuando el
  // producto controla inventario — en "modo simple" esos campos ni
  // siquiera existen en el formulario. Sin esta bandera (mandada como
  // input oculto desde el cliente), guardar cualquier cambio — hasta solo
  // el nombre — en un producto de modo simple borraba en silencio su SKU,
  // código de barras, forma de venta, unidad de medida y presentación,
  // porque FormData nunca los traía y se interpretaba como "vacío" en vez
  // de "no corresponde tocarlos". Un producto de modo simple SÍ puede
  // tener forma de venta "peso", SKU o código de barras (se definen en el
  // wizard de creación sin depender de si controla inventario), así que
  // sin esto se perdían de verdad.
  const seccionInventarioEnviada = formData.get("inventarioActivo") === "1"

  const formaVenta = seccionInventarioEnviada ? ((formData.get("formaVenta") as string) || "unidad") as FormaVenta : (prod.formaVenta as FormaVenta)
  const unidadMedida = seccionInventarioEnviada ? ((formData.get("unidadMedida") as string) || "unidad") : prod.unidadMedida
  const unidadPersonalizada = seccionInventarioEnviada
    ? (unidadMedida === "personalizada" ? ((formData.get("unidadPersonalizada") as string)?.trim() || null) : null)
    : prod.unidadPersonalizada

  // El stock real NO se edita acá a propósito — ver el comentario en
  // FormProducto (productos-client.tsx). Escribirlo directo acá se saltaba
  // registrarMovimientoStock (lib/stock.ts), el único punto que deja rastro
  // en el Kardex; esta Server Action ya no lee ni toca ese campo, ni
  // siquiera si alguien arma el FormData a mano.
  const stockMinimoVal = formData.get("stockMinimo")
  const stockMinimo = stockMinimoVal !== null && stockMinimoVal !== "" ? aInterno(parseFloat(stockMinimoVal as string), unidadMedida) : null

  const ventaMinimaVal = formData.get("ventaMinima")
  const ventaMinima = ventaMinimaVal !== null && ventaMinimaVal !== "" ? aInterno(parseFloat(ventaMinimaVal as string), unidadMedida) : null

  // Presentación fija (bolsas, botellas...) — antes solo el wizard de
  // creación podía definir esto; ahora el formulario de editar también,
  // pero solo cuando su sección (gated por inventarioActivo) se envió: así
  // se puede corregir un peso mal tipeado, ajustarlo si cambia el formato
  // de compra, o convertir el producto de vuelta a venta directa por
  // peso, sin tener que borrarlo y recrearlo — y sin arriesgar el caso de
  // modo simple de arriba.
  const unidadVentaCantidadVal = formData.get("unidadVentaCantidad")
  const unidadVentaCantidad = seccionInventarioEnviada
    ? (unidadVentaCantidadVal && unidadVentaCantidadVal !== "" ? parseFloat(unidadVentaCantidadVal as string) : null)
    : prod.unidadVentaCantidad
  const unidadVentaTipo = seccionInventarioEnviada ? ((formData.get("unidadVentaTipo") as string)?.trim() || null) : prod.unidadVentaTipo

  const sku = seccionInventarioEnviada ? ((formData.get("sku") as string)?.trim() || null) : prod.sku
  const codigoBarras = seccionInventarioEnviada ? ((formData.get("codigoBarras") as string)?.trim() || null) : prod.codigoBarras

  if (unidadMedida === "personalizada" && unidadPersonalizada) {
    await db.categoriaPersonalizada.create({
      data: { nombre: unidadPersonalizada, tipo: "UNIDAD_MEDIDA", userId: session.user.id },
    }).catch(() => {})
  }

  validarNumerosProducto({ precio, costo, stock: null, stockMinimo, ventaMinima, unidadVentaCantidad })

  const categoriaEditada = (formData.get("categoria") as string)?.trim() || null
  // Igual que en crearProducto: si el formulario de editar no manda un
  // emoji explícito (el campo viene precargado y editable, así que en
  // condiciones normales siempre llega algo), se recalcula acá para no
  // dejar el producto sin ninguno.
  const emojiEnviado = (formData.get("emoji") as string)?.trim() || null
  const emoji = emojiEnviado || getEmojiProducto(nombre, categoriaEditada)

  try {
    await db.producto.update({
      where: { id },
      data: {
        nombre,
        precio,
        costo,
        descripcion: (formData.get("descripcion") as string)?.trim() || null,
        categoria: categoriaEditada,
        emoji,
        sku,
        codigoBarras,
        stockMinimo,
        ventaMinima,
        unidadMedida,
        unidadPersonalizada,
        formaVenta,
        unidadVentaCantidad,
        unidadVentaTipo,
      },
    })
  } catch (err: any) {
    if (err?.code === "P2002") {
      const campo = (err?.meta?.target as string[] | undefined)?.includes("codigoBarras") ? "código de barras" : "SKU"
      throw new Error(`Ya tienes otro producto con ese mismo ${campo}`)
    }
    throw err
  }
  if (categoriaEditada) await asegurarCategoriaPersonalizada(session.user.id, categoriaEditada)
  await registrarProductoGlobal(codigoBarras, nombre, categoriaEditada)
  revalidatePath("/dashboard/productos")
  revalidatePath("/dashboard/resumen")
  return { ok: true }
 } catch (err) {
  unstable_rethrow(err) // re-lanza redirect()/notFound() de Next sin tocar — ver el comentario de registrarVenta en acciones.ts
  return { ok: false, error: err instanceof Error ? err.message : "No se pudo actualizar el producto." }
 }
}

// Devuelve {ok,error} en vez de lanzar — mismo motivo que crearEventoCalendario
// más arriba: un throw crudo fuera de una Server Action se enmascara en
// producción. avisoCosto/gastoRegistrado van siempre presentes (null si no
// aplica o si falló) para que el cliente no tenga que angostar el tipo antes
// de leerlos.
export async function ajustarStock(
  id: string,
  cantidadUnidadDisplay: number,
  tipo: "agregar" | "reducir",
  motivo: TipoMovimientoStock = "ajuste_manual",
  opciones?: { observacion?: string; costoUnitario?: number; proveedorId?: string; fechaVencimiento?: string }
): Promise<{
  ok: boolean; error?: string; gastoRegistrado: number | null
  avisoCosto: { productoId: string; productoNombre: string; costoAnterior: number; costoNuevo: number; precioActual: number | null; precioSugerido: number | null; margenActual: number | null } | null
}> {
 try {
  const session = await getSessionEscritura("productos")
  const prod = await db.producto.findFirst({ where: { id, userId: session.user.id } })
  if (!prod) throw new Error("Producto no encontrado")
  if (!cantidadUnidadDisplay || cantidadUnidadDisplay <= 0) throw new Error("La cantidad debe ser mayor a 0")
  const direccion = DIRECCION_MOTIVO_AJUSTE[motivo]
  if (direccion && !direccion[tipo]) {
    throw new Error(`"${TIPO_MOVIMIENTO_LABEL[motivo]}" no admite ${tipo === "agregar" ? "agregar" : "reducir"} stock`)
  }

  const cantidad = aInterno(cantidadUnidadDisplay, prod.unidadMedida)
  let resultado: Awaited<ReturnType<typeof registrarMovimientoStock>> = null
  // Se acumulan TODOS los MovimientoStock creados (puede ser más de uno si
  // el FIFO reparte la salida entre varios lotes) y la cantidad interna
  // real aplicada (puede ser menor a la pedida si el stock se clampeó) —
  // para registrar un único Gasto por el total real más abajo, en vez de
  // uno por lote.
  const movsStockCreados: { id: string }[] = []
  let cantidadRealTotal = 0
  if (tipo === "reducir" && !opciones?.fechaVencimiento) {
    // Igual que en una venta: si el producto tiene lotes con vencimiento,
    // la salida (merma, producto dañado, consumo interno, etc.) se reparte
    // sola entre los que vencen primero, agotando cada uno antes de pasar
    // al siguiente. Antes esta salida siempre quedaba "sin lote" (fecha
    // null) aunque el producto sí tuviera lotes — la suma de "Lotes con
    // vencimiento" dejaba de coincidir con el stock real apenas se
    // registraba una merma o un daño sobre un producto con vencimiento.
    const planConsumo = await calcularConsumoFIFO(id, session.user.id, cantidad)
    for (const consumo of planConsumo) {
      resultado = await registrarMovimientoStock({
        productoId: id, userId: session.user.id, tipo: motivo,
        cantidad: -consumo.cantidad,
        observacion: opciones?.observacion?.trim() || null,
        proveedorId: opciones?.proveedorId || null,
        fechaVencimiento: consumo.fechaVencimiento,
      })
      if (resultado?.movimiento) { movsStockCreados.push(resultado.movimiento); cantidadRealTotal += Math.abs(resultado.movimiento.cantidad) }
    }
  } else {
    resultado = await registrarMovimientoStock({
      productoId: id, userId: session.user.id, tipo: motivo,
      cantidad: tipo === "agregar" ? cantidad : -cantidad,
      observacion: opciones?.observacion?.trim() || null,
      proveedorId: opciones?.proveedorId || null,
      costoUnitario: opciones?.costoUnitario ?? null,
      fechaVencimiento: opciones?.fechaVencimiento ? new Date(opciones.fechaVencimiento) : null,
    })
    if (resultado?.movimiento) { movsStockCreados.push(resultado.movimiento); cantidadRealTotal += Math.abs(resultado.movimiento.cantidad) }
  }
  revalidatePath("/dashboard/productos")
  revalidatePath("/dashboard/resumen")
  revalidatePath("/dashboard/movimientos")
  revalidatePath("/dashboard/alertas")
  revalidatePath("/dashboard/reportes")
  // Esta es la función que registra cada reposición de stock (incluida la
  // masiva desde "Actualizar inventario", que es donde se asigna el
  // proveedor) — sin esto, el "Total comprado" y "Compras" de la ficha del
  // proveedor quedaban desactualizados después de reponer inventario con
  // un proveedor asignado, aunque crearDeuda/editarDeuda sí revalidaban
  // esta misma ruta por el lado de las deudas.
  revalidatePath("/dashboard/proveedores")

  // Pérdida real de inventario (Merma, Producto dañado, Regalo, Consumo
  // interno): el stock ya se dio de baja arriba, pero eso solo mueve el
  // Kardex — sin esto, un activo (inventario) desaparecía sin que ningún
  // gasto lo reflejara, y Utilidad neta/Disponible quedaban artificialmente
  // altos. Se registra UN Gasto por el costo real de lo perdido (nunca al
  // precio de venta — acá no hay ingreso, solo se perdió lo que costó), con
  // el mismo criterio de conversión de unidades que el snapshot de costo de
  // cada Venta (ver registrarVentaInterno), para que una presentación fija
  // (bolsas, botellas...) no quede mal convertida. Si el producto no tiene
  // costo cargado, no hay nada que registrar — se omite en silencio en vez
  // de inventar un monto.
  let gastoRegistrado: number | null = null
  if (tipo === "reducir" && MOTIVOS_PERDIDA_RECONOCIDA.includes(motivo) && cantidadRealTotal > 0 && prod.costo != null && Number(prod.costo) > 0) {
    const cantidadEnUnidadCosto = prod.unidadVentaCantidad
      ? cantidadRealTotal / prod.unidadVentaCantidad
      : deInterno(cantidadRealTotal, prod.unidadMedida)
    const montoGasto = Math.round(Number(prod.costo) * cantidadEnUnidadCosto)
    if (montoGasto > 0) {
      const operadorIdMerma = session.user.esEmpleado ? (session.user.empleadoId ?? null) : null
      const movGasto = await db.movimiento.create({
        data: {
          tipo: "GASTO", monto: montoGasto, fecha: new Date(),
          descripcion: `${TIPO_MOVIMIENTO_LABEL[motivo]}: ${prod.nombre}${opciones?.observacion?.trim() ? ` — ${opciones.observacion.trim()}` : ""}`,
          categoria: TIPO_MOVIMIENTO_LABEL[motivo],
          productoId: id, costoUnitario: Number(prod.costo),
          userId: session.user.id,
          realizadoPorNombre: session.user.esEmpleado ? session.user.name : null,
          realizadoPorEmpleadoId: operadorIdMerma,
          cierreCajaId: await resolverCajaParaMovimiento(db, session.user.id, operadorIdMerma),
        },
      })
      await db.movimientoStock.updateMany({ where: { id: { in: movsStockCreados.map(m => m.id) } }, data: { movimientoId: movGasto.id } })
      gastoRegistrado = montoGasto
    }
  }

  if (resultado?.cambioCosto) {
    const { costoAnterior, costoNuevo, precioActual } = resultado.cambioCosto
    // Precio sugerido: el que mantiene el MISMO margen % que ya tenías,
    // aplicado al nuevo costo — no un número inventado.
    if (precioActual != null && precioActual > 0 && costoAnterior > 0) {
      const margenActual = (precioActual - costoAnterior) / precioActual
      if (margenActual < 1) {
        const precioSugerido = Math.round(costoNuevo / (1 - margenActual))
        if (precioSugerido !== precioActual) {
          return {
            ok: true,
            avisoCosto: {
              productoId: id, productoNombre: prod.nombre,
              costoAnterior: Math.round(costoAnterior), costoNuevo: Math.round(costoNuevo),
              precioActual, precioSugerido, margenActual: Math.round(margenActual * 100),
            },
            gastoRegistrado,
          }
        }
      }
    }
    // No hay precio de referencia (o el margen no da para calcular) — igual
    // dejamos un aviso simple, sin precio sugerido, para que el dueño lo note.
    return { ok: true, avisoCosto: { productoId: id, productoNombre: prod.nombre, costoAnterior: Math.round(costoAnterior), costoNuevo: Math.round(costoNuevo), precioActual: null, precioSugerido: null, margenActual: null }, gastoRegistrado }
  }
  return { ok: true, avisoCosto: null, gastoRegistrado }
 } catch (err) {
  unstable_rethrow(err) // re-lanza redirect()/notFound() de Next sin tocar — ver el comentario de registrarVenta en acciones.ts
  return { ok: false, error: err instanceof Error ? err.message : "No se pudo ajustar el stock.", avisoCosto: null, gastoRegistrado: null }
 }
}

export async function toggleProducto(id: string, activo: boolean): Promise<{ ok: boolean; error?: string }> {
 try {
  const session = await getSessionEscritura("productos")
  await db.producto.updateMany({ where: { id, userId: session.user.id }, data: { activo } })
  revalidatePath("/dashboard/productos")
  return { ok: true }
 } catch (err) {
  unstable_rethrow(err) // re-lanza redirect()/notFound() de Next sin tocar — ver el comentario de registrarVenta en acciones.ts
  return { ok: false, error: err instanceof Error ? err.message : "No se pudo cambiar el estado del producto." }
 }
}

export async function eliminarProducto(id: string): Promise<{ ok: boolean; error?: string }> {
 try {
  const session = await getSessionEscritura("productos")
  const prod = await db.producto.findFirst({ where: { id, userId: session.user.id } })
  if (!prod) throw new Error("No encontrado")
  // Desvincular movimientos
  await db.movimiento.updateMany({ where: { productoId: id, userId: session.user.id }, data: { productoId: null } })
  await db.producto.delete({ where: { id } })
  revalidatePath("/dashboard/productos")
  revalidatePath("/dashboard/resumen")
  revalidatePath("/dashboard/movimientos")
  revalidatePath("/dashboard/venta")
  return { ok: true }
 } catch (err) {
  unstable_rethrow(err) // re-lanza redirect()/notFound() de Next sin tocar — ver el comentario de registrarVenta en acciones.ts
  return { ok: false, error: err instanceof Error ? err.message : "No se pudo eliminar el producto." }
 }
}

// ── DEUDAS ─────────────────────────────────────────────────
// Devuelve {ok,error} en vez de lanzar — ver el comentario de
// crearEventoCalendario sobre el enmascarado de errores de Next.js en producción.
export async function crearDeuda(formData: FormData): Promise<{ ok: boolean; error?: string }> {
 try {
  const session = await getSessionEscritura("deudas")
  const acreedor = (formData.get("acreedor") as string)?.trim()
  if (!acreedor) throw new Error("El acreedor es requerido")

  const tipo = (formData.get("tipo") as string) || "Otros"
  const montoForm = parseFloat(formData.get("monto") as string) || 0
  const interes = formData.get("interes") ? parseFloat(formData.get("interes") as string) : null
  const cuotas = formData.get("cuotas") ? parseInt(formData.get("cuotas") as string) : null
  const valorCuotaCalc = cuotas && interes ? calcularValorCuota(montoForm, interes, cuotas) : null

  const fechaPrimerPagoStr = formData.get("fechaPrimerPago") as string
  const fechaPrimerPago = fechaPrimerPagoStr ? new Date(fechaPrimerPagoStr) : null

  const cuotaManualStr = formData.get("cuotaManual") as string
  const cuotaManual = cuotaManualStr ? parseFloat(cuotaManualStr) : null
  const tipoTasa = (formData.get("tipoTasa") as string) || "mensual"
  const montoTotalStr = formData.get("montoTotal") as string
  const montoTotal = montoTotalStr ? parseFloat(montoTotalStr) : null
  const valorCuota = cuotaManual ?? valorCuotaCalc

  // El formulario deja "Monto original" sin obligar a llenarlo — pide la
  // cuota mensual como dato principal (es lo que el banco siempre informa)
  // y la deja a $0 si el usuario no sabe/no escribe el capital. Sin este
  // respaldo, esa deuda quedaba con monto=0: la tarjeta "Deuda total" la
  // mostraba en $0 pese a tener cuotas reales pendientes, y registrarPago
  // la marcaba "pagada" completa apenas se registraba el primer abono
  // (0 - cualquier pago siempre da <= 0). Mismo estimado que ya se le
  // muestra al usuario como "Total a pagar" en el formulario.
  const monto = montoForm > 0 ? montoForm : (valorCuota && cuotas ? valorCuota * cuotas : montoForm)
  if (monto <= 0) throw new Error("Ingresa el monto original o la cuota mensual")

  // Se valida que el proveedor exista y sea del mismo dueño — sin esto, un
  // proveedorId manipulado en el formData podría vincular la deuda al
  // proveedor de OTRO usuario.
  const proveedorIdForm = (formData.get("proveedorId") as string) || null
  const proveedorId = proveedorIdForm
    ? (await db.proveedor.findFirst({ where: { id: proveedorIdForm, userId: session.user.id }, select: { id: true } }))?.id ?? null
    : null

  await db.deuda.create({
    data: {
      acreedor,
      tipo,
      entidad: (formData.get("entidad") as string) || null,
      monto,
      descripcion: (formData.get("descripcion") as string) || null,
      fechaDeuda: new Date(formData.get("fechaDeuda") as string),
      fechaVence: formData.get("fechaVence") ? new Date(formData.get("fechaVence") as string) : null,
      fechaPrimerPago,
      interes,
      cuotas,
      valorCuota,
      cuotaManual,
      tipoTasa,
      montoTotal,
      proveedorId,
      userId: session.user.id,
    },
  })
  revalidatePath("/dashboard/deudas")
  revalidatePath("/dashboard/resumen")
  revalidatePath("/dashboard/proveedores")
  // Una deuda recién creada puede nacer ya "Vencida"/"Próxima a vencer"
  // (fechaVence en el pasado o dentro de 7 días) — sin esto, Alertas podía
  // quedar mostrando una versión vieja de la página hasta la próxima
  // revalidación natural.
  revalidatePath("/dashboard/alertas")
  return { ok: true }
 } catch (err) {
  unstable_rethrow(err) // re-lanza redirect()/notFound() de Next sin tocar — ver el comentario de registrarVenta en acciones.ts
  return { ok: false, error: err instanceof Error ? err.message : "No se pudo crear la deuda." }
 }
}

function calcularValorCuota(monto: number, interesMensual: number, cuotas: number): number {
  const r = interesMensual / 100
  if (r === 0) return monto / cuotas
  return (monto * r * Math.pow(1 + r, cuotas)) / (Math.pow(1 + r, cuotas) - 1)
}

export async function registrarPago(deudaId: string, formData: FormData): Promise<{ ok: boolean; error?: string }> {
 try {
  const session = await getSessionEscritura("deudas")
  const montoPago = parseFloat(formData.get("monto") as string)
  const fecha = new Date(formData.get("fecha") as string)
  const descripcion = (formData.get("descripcion") as string) || null
  // Igual que en ingresarMovimiento: sin esto, un pago de deuda en efectivo
  // quedaba indistinguible de uno por transferencia, y el cierre de caja
  // (lib/caja.ts) nunca podía contarlo como plata que salió de la caja física.
  const metodoPago = (formData.get("metodoPago") as string) || "Efectivo"
  if (isNaN(montoPago) || montoPago <= 0) throw new Error("Monto inválido")

  // Desglose capital/interés — el formulario manda su propia estimación
  // (editable, calculada con calcularDesglosePago) para que el usuario
  // pueda ajustarla al número exacto de su banco; si no viene (otro
  // llamador, o el campo quedó vacío), se recalcula acá mismo más abajo,
  // ya con la deuda real en mano. Solo se usa lo que venga del form si
  // de verdad suma el monto pagado — nunca un desglose que no cuadra.
  const montoCapitalForm = formData.get("montoCapital") != null ? parseFloat(formData.get("montoCapital") as string) : null
  const montoInteresForm = formData.get("montoInteres") != null ? parseFloat(formData.get("montoInteres") as string) : null
  const desgloseValido = montoCapitalForm != null && montoInteresForm != null
    && !isNaN(montoCapitalForm) && !isNaN(montoInteresForm)
    && montoCapitalForm >= 0 && montoInteresForm >= 0
    && Math.round(montoCapitalForm) + Math.round(montoInteresForm) === Math.round(montoPago)

  let pagadaCompleta = false
  try {
    pagadaCompleta = await conTransaccionSerializable(async (tx) => {
      // Se relee DENTRO de la transacción — si dos pagos a la misma deuda
      // llegan casi al mismo tiempo (ej. dos pestañas), Serializable hace
      // que uno de los dos se reintente sobre el saldo ya actualizado, en
      // vez de que ambos calculen montoPagado a partir del mismo valor
      // viejo y uno termine pisando (perdiendo) el pago del otro.
      const deuda = await tx.deuda.findFirst({ where: { id: deudaId, userId: session.user.id } })
      if (!deuda) throw new Error("Deuda no encontrada")
      // El total real a cubrir es el que el usuario cargó desde su banco
      // (montoTotal) si existe — comparar solo contra el capital original
      // marcaría la deuda "pagada" antes de tiempo, mientras todavía se debe
      // el interés/seguros reales.
      const totalReal = Number(deuda.montoTotal ?? deuda.monto)
      const saldoActual = totalReal - Number(deuda.montoPagado)
      // Mismo tope que ya tiene registrarPagoCuenta para Cuentas por
      // Cobrar — acá faltaba del todo, así que un pago más grande que lo
      // realmente pendiente se aceptaba igual (el único freno era un
      // chequeo en el cliente que comparaba contra el monto ORIGINAL, no
      // contra el saldo real).
      if (montoPago > saldoActual) throw new Error(`El pago supera el saldo pendiente ($${Math.round(saldoActual).toLocaleString("es-CL")})`)
      const { capital, interes } = desgloseValido
        ? { capital: Math.round(montoCapitalForm!), interes: Math.round(montoInteresForm!) }
        : calcularDesglosePago(deuda, montoPago)
      const nuevoMontoPagado = Number(deuda.montoPagado) + montoPago
      const completa = totalReal - nuevoMontoPagado <= 0
      await tx.pagoDeuda.create({ data: { deudaId, monto: montoPago, montoCapital: capital, montoInteres: interes, fecha, descripcion } })
      await tx.deuda.update({ where: { id: deudaId }, data: { montoPagado: nuevoMontoPagado, pagada: completa, cuotasPagadas: { increment: 1 } } })
      const operadorIdPago = session.user.esEmpleado ? (session.user.empleadoId ?? null) : null
      await tx.movimiento.create({
        data: {
          tipo: "GASTO",
          monto: montoPago,
          // El capital devuelve algo que ya era tuyo — no es un gasto del
          // negocio, aunque sí sea plata real que salió de la caja (ver
          // comentario del campo en el schema).
          montoNoOperativo: capital,
          fecha,
          descripcion: `Pago deuda: ${deuda.acreedor}${descripcion ? ` - ${descripcion}` : ""}`,
          categoria: "Otros",
          metodoPago,
          userId: session.user.id,
          realizadoPorNombre: session.user.esEmpleado ? session.user.name : null,
          realizadoPorEmpleadoId: operadorIdPago,
          cierreCajaId: await resolverCajaParaMovimiento(tx, session.user.id, operadorIdPago),
        }
      })
      return completa
    })
  } catch (err: any) {
    if (!err?.code) throw err
    console.error("Error en registrarPago:", err)
    Sentry.captureException(err)
    throw new Error("No se pudo registrar el pago. Intenta de nuevo — si el problema persiste, contáctanos.")
  }

  revalidatePath("/dashboard/deudas")
  revalidatePath("/dashboard/resumen")
  // Esta deuda puede estar vinculada a un proveedor (crearDeuda/editarDeuda
  // sí revalidan esta ruta, pero este pago — la acción más común sobre una
  // deuda — se quedaba corta) — sin esto, la "Deuda pendiente" que muestra
  // la ficha del proveedor quedaba desactualizada hasta la próxima
  // navegación que sí disparara una revalidación.
  revalidatePath("/dashboard/proveedores")
  // Mismo motivo — un pago puede cambiar el estado que ve Alertas (parcial
  // → al día, o completar la deuda y que desaparezca de ahí).
  revalidatePath("/dashboard/alertas")
  if (pagadaCompleta) await cancelarNotificacionesPorPrefijo(`deuda:${deudaId}:`)
  return { ok: true }
 } catch (err) {
  unstable_rethrow(err) // re-lanza redirect()/notFound() de Next sin tocar — ver el comentario de registrarVenta en acciones.ts
  return { ok: false, error: err instanceof Error ? err.message : "No se pudo registrar el pago." }
 }
}

export async function editarDeuda(id: string, formData: FormData): Promise<{ ok: boolean; error?: string }> {
 try {
  const session = await getSessionEscritura("deudas")
  const deuda = await db.deuda.findFirst({ where: { id, userId: session.user.id } })
  if (!deuda) throw new Error("Deuda no encontrada")

  const acreedor = (formData.get("acreedor") as string)?.trim()
  if (!acreedor) throw new Error("El acreedor es requerido")

  const montoForm = parseFloat(formData.get("monto") as string) || 0
  const interesStr = (formData.get("interes") as string)?.replace(",", ".")
  const interes = interesStr ? parseFloat(interesStr) : null
  const cuotas = formData.get("cuotas") ? parseInt(formData.get("cuotas") as string) : null
  const valorCuotaCalc = cuotas && interes ? calcularValorCuota(montoForm, interes, cuotas) : null
  // El formulario actual no pide una tasa de interés — manda la cuota
  // mensual directa como "cuotaManual", igual que crearDeuda. Sin esto,
  // valorCuota quedaba siempre null al editar (porque interes siempre es
  // null), borrando la cuota mensual de la deuda en cada edición.
  const cuotaManualStr = formData.get("cuotaManual") as string
  const cuotaManual = cuotaManualStr ? parseFloat(cuotaManualStr) : null
  const fechaPrimerPagoStr = formData.get("fechaPrimerPago") as string
  const montoTotalStr = formData.get("montoTotal") as string
  const montoTotal = montoTotalStr ? parseFloat(montoTotalStr) : null
  const valorCuota = cuotaManual ?? valorCuotaCalc

  // Mismo respaldo que crearDeuda — "Monto original" puede quedar vacío,
  // y sin esto la deuda terminaba con monto=0 (y por lo tanto marcada
  // "pagada" en registrarPago apenas con el primer abono).
  const monto = montoForm > 0 ? montoForm : (valorCuota && cuotas ? valorCuota * cuotas : montoForm)
  if (monto <= 0) throw new Error("Ingresa el monto original o la cuota mensual")

  // Editar no toca montoPagado (los pagos ya registrados no se tocan) —
  // pero bajar el total por debajo de lo ya pagado dejaría un saldo
  // negativo invisible: la deuda seguiría mostrándose "Al día"/"Parcialmente
  // pagada" con una barra de progreso rota (>100%). Se recalcula "pagada"
  // con el nuevo total por la misma razón: si el total sube por encima de
  // lo ya pagado, una deuda que estaba completa deja de estarlo de verdad.
  const totalRealNuevo = montoTotal ?? monto
  const montoPagadoActual = Number(deuda.montoPagado)
  if (totalRealNuevo < montoPagadoActual) {
    throw new Error(`El total no puede quedar por debajo de lo ya pagado ($${Math.round(montoPagadoActual).toLocaleString("es-CL")})`)
  }

  const proveedorIdForm = (formData.get("proveedorId") as string) || null
  const proveedorId = proveedorIdForm
    ? (await db.proveedor.findFirst({ where: { id: proveedorIdForm, userId: session.user.id }, select: { id: true } }))?.id ?? null
    : null

  await db.deuda.update({
    where: { id },
    data: {
      acreedor,
      tipo: (formData.get("tipo") as string) || "Otros",
      entidad: (formData.get("entidad") as string) || null,
      monto,
      descripcion: (formData.get("descripcion") as string) || null,
      fechaDeuda: new Date(formData.get("fechaDeuda") as string),
      fechaVence: formData.get("fechaVence") ? new Date(formData.get("fechaVence") as string) : null,
      fechaPrimerPago: fechaPrimerPagoStr ? new Date(fechaPrimerPagoStr) : null,
      interes,
      cuotas,
      valorCuota,
      cuotaManual,
      montoTotal,
      proveedorId,
      pagada: montoPagadoActual >= totalRealNuevo,
    }
  })
  revalidatePath("/dashboard/deudas")
  revalidatePath("/dashboard/resumen")
  revalidatePath("/dashboard/alertas")
  revalidatePath("/dashboard/proveedores")
  return { ok: true }
 } catch (err) {
  unstable_rethrow(err) // re-lanza redirect()/notFound() de Next sin tocar — ver el comentario de registrarVenta en acciones.ts
  return { ok: false, error: err instanceof Error ? err.message : "No se pudo actualizar la deuda." }
 }
}

export async function eliminarDeuda(id: string): Promise<{ ok: boolean; error?: string }> {
 try {
  const session = await getSessionEscritura("deudas")
  await db.deuda.deleteMany({ where: { id, userId: session.user.id } })
  await cancelarNotificacionesPorPrefijo(`deuda:${id}:`)
  revalidatePath("/dashboard/deudas")
  revalidatePath("/dashboard/resumen")
  // Misma razón que en registrarPago — esta deuda puede estar vinculada a
  // un proveedor, y su ficha también muestra deudas pendientes.
  revalidatePath("/dashboard/proveedores")
  revalidatePath("/dashboard/alertas")
  return { ok: true }
 } catch (err) {
  unstable_rethrow(err) // re-lanza redirect()/notFound() de Next sin tocar — ver el comentario de registrarVenta en acciones.ts
  return { ok: false, error: err instanceof Error ? err.message : "No se pudo eliminar la deuda." }
 }
}


// ── COSTOS FIJOS RECURRENTES ───────────────────────────────
// Devuelve {ok,error} en vez de lanzar — ver el comentario de
// crearEventoCalendario sobre el enmascarado de errores de Next.js en producción.
export async function crearCostoUnico(formData: FormData): Promise<{ ok: boolean; error?: string }> {
 try {
  const session = await getSessionEscritura("costos-fijos")
  const nombre = (formData.get("nombre") as string)?.trim()
  if (!nombre) throw new Error("Nombre requerido")
  const monto = parseFloat(formData.get("monto") as string)
  if (!monto || monto <= 0) throw new Error("Monto inválido")
  const fecha = new Date(formData.get("fecha") as string)
  const categoria = (formData.get("categoria") as string)?.trim() || "Costos fijos"
  // Mismo criterio que ingresarMovimiento/registrarPago: sin esto, un costo
  // único pagado en efectivo quedaba indistinguible de uno por transferencia
  // y el cierre de caja (lib/caja.ts) nunca podía contarlo.
  const metodoPago = (formData.get("metodoPago") as string) || "Efectivo"

  const operadorIdCostoUnico = session.user.esEmpleado ? (session.user.empleadoId ?? null) : null
  await db.movimiento.create({
    data: {
      tipo: "COSTO_FIJO",
      monto,
      fecha,
      descripcion: nombre,
      categoria,
      metodoPago,
      userId: session.user.id,
      realizadoPorNombre: session.user.esEmpleado ? session.user.name : null,
      realizadoPorEmpleadoId: operadorIdCostoUnico,
      cierreCajaId: await resolverCajaParaMovimiento(db, session.user.id, operadorIdCostoUnico),
    }
  })
  revalidatePath("/dashboard/costos-fijos")
  revalidatePath("/dashboard/resumen")
  revalidatePath("/dashboard/movimientos")
  return { ok: true }
 } catch (err) {
  unstable_rethrow(err) // re-lanza redirect()/notFound() de Next sin tocar — ver el comentario de registrarVenta en acciones.ts
  return { ok: false, error: err instanceof Error ? err.message : "No se pudo crear el costo." }
 }
}

const FRECUENCIAS_VALIDAS: FrecuenciaCosto[] = ["mensual", "trimestral", "anual"]

function leerFrecuencia(formData: FormData): FrecuenciaCosto {
  const raw = (formData.get("frecuencia") as string)?.trim()
  if (raw && (FRECUENCIAS_VALIDAS as string[]).includes(raw)) return raw as FrecuenciaCosto
  return "mensual"
}

export async function crearCostoRecurrente(formData: FormData): Promise<{ ok: boolean; error?: string }> {
 try {
  const session = await getSessionEscritura("costos-fijos")
  const nombre = (formData.get("nombre") as string)?.trim()
  if (!nombre) throw new Error("Nombre requerido")
  const monto = parseFloat(formData.get("monto") as string)
  if (!monto || monto <= 0) throw new Error("Monto inválido")
  const fechaInicioStr = formData.get("fechaInicio") as string
  if (!fechaInicioStr) throw new Error("La fecha de inicio es obligatoria")
  const fechaTerminoStr = formData.get("fechaTermino") as string
  const fechaInicio = new Date(fechaInicioStr)
  const fechaTermino = fechaTerminoStr ? new Date(fechaTerminoStr) : null
  if (fechaTermino && fechaTermino < fechaInicio) throw new Error("La fecha de término no puede ser antes de la fecha de inicio")
  const frecuencia = leerFrecuencia(formData)

  await db.costoFijoRecurrente.create({
    data: {
      nombre,
      monto,
      categoria: (formData.get("categoria") as string)?.trim() || null,
      descripcion: (formData.get("descripcion") as string)?.trim() || null,
      fechaInicio,
      fechaTermino,
      frecuencia,
      estado: "activo",
      userId: session.user.id,
    }
  })
  revalidatePath("/dashboard/costos-fijos")
  revalidatePath("/dashboard/resumen")
  return { ok: true }
 } catch (err) {
  unstable_rethrow(err) // re-lanza redirect()/notFound() de Next sin tocar — ver el comentario de registrarVenta en acciones.ts
  return { ok: false, error: err instanceof Error ? err.message : "No se pudo crear el costo recurrente." }
 }
}

export async function editarCostoRecurrente(id: string, formData: FormData): Promise<{ ok: boolean; error?: string }> {
 try {
  const session = await getSessionEscritura("costos-fijos")
  const nombre = (formData.get("nombre") as string)?.trim()
  if (!nombre) throw new Error("Nombre requerido")
  const monto = parseFloat(formData.get("monto") as string)
  if (!monto || monto <= 0) throw new Error("Monto inválido")
  const fechaInicioStr = formData.get("fechaInicio") as string
  if (!fechaInicioStr) throw new Error("La fecha de inicio es obligatoria")
  const fechaTerminoStr = formData.get("fechaTermino") as string
  const fechaInicio = new Date(fechaInicioStr)
  const fechaTermino = fechaTerminoStr ? new Date(fechaTerminoStr) : null
  if (fechaTermino && fechaTermino < fechaInicio) throw new Error("La fecha de término no puede ser antes de la fecha de inicio")
  const frecuencia = leerFrecuencia(formData)

  // No toca generaciones ni movimientos ya creados — si cambia el día del
  // mes (vía fechaInicio), la frecuencia o el monto, eso solo afecta a los
  // meses que todavía no se generan. Lo ya generado/pagado este mes u otros
  // meses pasados queda tal cual quedó registrado en su momento.
  const { count } = await db.costoFijoRecurrente.updateMany({
    where: { id, userId: session.user.id },
    data: {
      nombre,
      monto,
      categoria: (formData.get("categoria") as string)?.trim() || null,
      descripcion: (formData.get("descripcion") as string)?.trim() || null,
      fechaInicio,
      fechaTermino,
      frecuencia,
    }
  })
  if (count === 0) throw new Error("Costo fijo no encontrado")
  revalidatePath("/dashboard/costos-fijos")
  revalidatePath("/dashboard/resumen")
  return { ok: true }
 } catch (err) {
  unstable_rethrow(err) // re-lanza redirect()/notFound() de Next sin tocar — ver el comentario de registrarVenta en acciones.ts
  return { ok: false, error: err instanceof Error ? err.message : "No se pudo actualizar el costo recurrente." }
 }
}

export async function actualizarEstadoCosto(id: string, estado: "activo" | "pausado" | "finalizado"): Promise<{ ok: boolean; error?: string }> {
 try {
  const session = await getSessionEscritura("costos-fijos")
  await db.costoFijoRecurrente.updateMany({
    where: { id, userId: session.user.id },
    data: { estado }
  })
  revalidatePath("/dashboard/costos-fijos")
  revalidatePath("/dashboard/resumen")
  return { ok: true }
 } catch (err) {
  unstable_rethrow(err) // re-lanza redirect()/notFound() de Next sin tocar — ver el comentario de registrarVenta en acciones.ts
  return { ok: false, error: err instanceof Error ? err.message : "No se pudo actualizar el estado." }
 }
}

export async function eliminarCostoRecurrente(id: string): Promise<{ ok: boolean; error?: string }> {
 try {
  const session = await getSessionEscritura("costos-fijos")
  await db.costoFijoRecurrente.deleteMany({ where: { id, userId: session.user.id } })
  revalidatePath("/dashboard/costos-fijos")
  revalidatePath("/dashboard/resumen")
  return { ok: true }
 } catch (err) {
  unstable_rethrow(err) // re-lanza redirect()/notFound() de Next sin tocar — ver el comentario de registrarVenta en acciones.ts
  return { ok: false, error: err instanceof Error ? err.message : "No se pudo eliminar el costo." }
 }
}

export async function generarCostosDelMes(userId: string, mes: number, anio: number): Promise<number> {
  // Aunque solo se llama desde el render de Resumen/Costos Fijos con el
  // propio userId de la sesión, sigue siendo una Server Action exportada —
  // cualquiera podría invocarla directo con el userId de otra cuenta. Se
  // verifica que coincida con la sesión real antes de tocar nada.
  const session = await getSession()
  if (userId !== session.user.id) throw new Error("No autorizado")
  // hoyEnChile(), no new Date() crudo — el servidor corre en UTC, y en la
  // noche chilena eso ya cree que es el día siguiente, generando (o
  // saltándose) un costo con horas de anticipación o atraso.
  const hoy = hoyEnChile()
  const diaActual = hoy.getDate()
  const esMesActualParaCosto = mes === hoy.getMonth() + 1 && anio === hoy.getFullYear()
  const esMesFuturo = anio > hoy.getFullYear() || (anio === hoy.getFullYear() && mes > hoy.getMonth() + 1)

  const costosActivos = await db.costoFijoRecurrente.findMany({
    where: { userId, estado: "activo" },
    include: { generaciones: { where: { mes, anio } } }
  })

  let generados = 0
  for (const costo of costosActivos) {
    // Si ya fue generado este mes, saltar
    if (costo.generaciones.length > 0) continue

    // Fuera de rango (antes del inicio, o después del término) — a nivel
    // de día, no solo de mes/año.
    if (!esAplicableEnMes(costo.fechaInicio, costo.fechaTermino, mes, anio, costo.frecuencia as FrecuenciaCosto)) continue

    // El día del mes en que se repite es siempre el mismo que fechaInicio —
    // ajustado si el mes es más corto (ej. inicio el 31, en febrero cae el 28).
    const diaDelMes = diaOcurrenciaEnMes(costo.fechaInicio, mes, anio)
    // Si es el mes actual, solo generar cuando el día ya llegó (no antes).
    // Si es un mes futuro, nunca generar todavía — este chequeo antes solo
    // miraba "es el mes actual", así que Resumen/Costos Fijos (cuyo
    // selector de período deja elegir cualquier mes hasta 2027) podían
    // generar de inmediato el registro de un costo fijo de un mes que ni
    // siquiera había empezado, con solo navegar el filtro de período hacia
    // adelante.
    if (esMesFuturo || (esMesActualParaCosto && diaDelMes > diaActual)) continue

    try {
      // Solo se crea el registro de "Generado". El Movimiento real
      // (impacto financiero definitivo) se crea al marcar como Pagado.
      await db.generacionCosto.create({
        data: { costoFijoId: costo.id, mes, anio, pagado: false }
      })
      generados++
    } catch {
      // Skip if already generated (unique constraint violation) - idempotent
    }
  }

  // Sin revalidatePath acá a propósito: esta función SOLO se llama desde el
  // render de una page.tsx (Resumen, Costos Fijos), nunca desde una Server
  // Action disparada por un click de usuario. Bajo Next.js 15,
  // revalidatePath() durante un render está prohibido y tira un error no
  // capturado que el navegador solo muestra como "Application error" — se
  // veía cada vez que se generaba un costo por primera vez para un mes
  // (ej. al entrar a Resumen el día que cae un costo fijo, o al navegar a
  // un mes futuro nunca visitado). No hace falta de todos modos: ambas
  // pages ya son dinámicas (dependen de auth()) y vuelven a consultar la
  // BD en cada visita, así que el registro recién creado ya aparece solo.
  return generados
}

export async function marcarCostoPagado(generacionId: string, formData: FormData): Promise<{ ok: boolean; error?: string }> {
 try {
  const session = await getSessionEscritura("costos-fijos")
  const generacion = await db.generacionCosto.findUnique({
    where: { id: generacionId },
    include: { costoFijo: true }
  })
  if (!generacion || generacion.costoFijo.userId !== session.user.id) throw new Error("No autorizado")
  if (generacion.pagado) throw new Error("Este costo ya fue marcado como pagado")

  const montoStr = formData.get("monto") as string
  const monto = montoStr ? parseFloat(montoStr) : Number(generacion.costoFijo.monto)
  if (!monto || monto <= 0) throw new Error("Monto inválido")
  const fechaStr = formData.get("fecha") as string
  const fecha = fechaStr ? new Date(fechaStr) : new Date()
  // Mismo criterio que crearCostoUnico: sin esto, el pago mensual de un
  // costo recurrente (la fuente más frecuente de movimientos COSTO_FIJO)
  // quedaba siempre invisible para el cierre de caja (lib/caja.ts), sin
  // importar si de verdad se pagó con el efectivo de la caja.
  const metodoPago = (formData.get("metodoPago") as string) || "Efectivo"

  try {
    await conTransaccionSerializable(async (tx) => {
      // Se vuelve a comprobar "pagado" DENTRO de la transacción: si dos
      // clics en "Marcar pagado" llegan casi al mismo tiempo, Serializable
      // hace que solo uno gane la carrera — el otro reintenta, ve
      // pagado=true ya escrito, y aborta en vez de crear un segundo
      // Movimiento duplicado para el mismo costo del mismo mes.
      const fresca = await tx.generacionCosto.findUnique({ where: { id: generacionId } })
      if (!fresca || fresca.pagado) throw new Error("Este costo ya fue marcado como pagado")

      const operadorIdCostoFijo = session.user.esEmpleado ? (session.user.empleadoId ?? null) : null
      const movimiento = await tx.movimiento.create({
        data: {
          tipo: "COSTO_FIJO",
          monto,
          fecha,
          descripcion: generacion.costoFijo.nombre,
          categoria: generacion.costoFijo.categoria || "Costos fijos",
          metodoPago,
          userId: session.user.id,
          realizadoPorNombre: session.user.esEmpleado ? session.user.name : null,
          realizadoPorEmpleadoId: operadorIdCostoFijo,
          cierreCajaId: await resolverCajaParaMovimiento(tx, session.user.id, operadorIdCostoFijo),
        }
      })
      await tx.generacionCosto.update({
        where: { id: generacionId },
        data: { pagado: true, fechaPagado: new Date(), movimientoId: movimiento.id }
      })
    })
  } catch (err: any) {
    if (!err?.code) return { ok: false, error: err instanceof Error ? err.message : "No se pudo registrar el pago." }
    console.error("Error en marcarCostoPagado:", err)
    Sentry.captureException(err)
    return { ok: false, error: "No se pudo registrar el pago. Intenta de nuevo — si el problema persiste, contáctanos." }
  }

  revalidatePath("/dashboard/costos-fijos")
  revalidatePath("/dashboard/resumen")
  revalidatePath("/dashboard/movimientos")
  revalidatePath("/dashboard/alertas")
  return { ok: true }
 } catch (err) {
  unstable_rethrow(err) // re-lanza redirect()/notFound() de Next sin tocar — ver el comentario de registrarVenta en acciones.ts
  return { ok: false, error: err instanceof Error ? err.message : "No se pudo registrar el pago." }
 }
}


// ── CLIENTES ──────────────────────────────────────────────
/** El select de Frecuente/VIP manda "auto"/"si"/"no" — null deja que decida
 * el segmento automático (ver lib/cliente-insights.ts), true/false lo fuerza
 * a mano para ese cliente puntual. */
function leerManualTriEstado(formData: FormData, name: string): boolean | null {
  const v = formData.get(name)
  if (v === "si") return true
  if (v === "no") return false
  return null
}

// Devuelve {ok,error} en vez de lanzar en las 6 funciones de este bloque —
// ver el comentario de crearEventoCalendario sobre el enmascarado de
// errores de Next.js en producción.
export async function crearCliente(formData: FormData): Promise<{ ok: boolean; error?: string }> {
 try {
  const session = await getSessionEscritura("clientes")
  const nombre = (formData.get("nombre") as string)?.trim()
  if (!nombre) throw new Error("El nombre es requerido")
  const apellido = (formData.get("apellido") as string)?.trim() || null

  // Mismo patrón que crearProducto: nombre (+ apellido) único por negocio,
  // insensible a mayúsculas, solo contra clientes activos — así se puede
  // reusar el nombre de uno que ya se desactivó, pero no crear sin querer
  // un duplicado exacto del que sigue vigente. Antes no había ningún
  // chequeo: se podía crear "Juan Pérez" dos veces sin ningún aviso, y la
  // lista no muestra teléfono/email cuando ninguno tiene cargado, así que
  // no había forma de distinguirlos al elegir uno en una venta.
  const duplicado = await db.cliente.findFirst({
    where: {
      userId: session.user.id, activo: true,
      nombre: { equals: nombre, mode: "insensitive" },
      apellido: apellido ? { equals: apellido, mode: "insensitive" } : null,
    },
  })
  if (duplicado) {
    const nombreCompleto = `${duplicado.nombre}${duplicado.apellido ? ` ${duplicado.apellido}` : ""}`
    throw new Error(`Ya tienes un cliente llamado "${nombreCompleto}" — si es la misma persona, edítalo en vez de crear uno nuevo.`)
  }

  await db.cliente.create({
    data: {
      nombre,
      apellido,
      empresa:          (formData.get("empresa") as string)?.trim() || null,
      telefono:         (formData.get("telefono") as string)?.trim() || null,
      email:            (formData.get("email") as string)?.trim() || null,
      direccion:        (formData.get("direccion") as string)?.trim() || null,
      ciudad:           (formData.get("ciudad") as string)?.trim() || null,
      tipoCliente:      (formData.get("tipoCliente") as string) || "Minorista",
      frecuenciaCompra: (formData.get("frecuenciaCompra") as string) || null,
      metodoPago:       (formData.get("metodoPago") as string) || "Efectivo",
      diasPago:         parseInt(formData.get("diasPago") as string) || 0,
      esFrecuente:      leerManualTriEstado(formData, "esFrecuente"),
      esVip:            leerManualTriEstado(formData, "esVip"),
      permiteCredito:   formData.get("permiteCredito") === "on",
      limiteCredito:    formData.get("limiteCredito") ? parseFloat(formData.get("limiteCredito") as string) : null,
      cumpleanos:       formData.get("cumpleanos") ? new Date(formData.get("cumpleanos") as string) : null,
      observaciones:    (formData.get("observaciones") as string)?.trim() || null,
      userId:           session.user.id,
    }
  })
  revalidatePath("/dashboard/clientes")
  return { ok: true }
 } catch (err) {
  unstable_rethrow(err) // re-lanza redirect()/notFound() de Next sin tocar — ver el comentario de registrarVenta en acciones.ts
  return { ok: false, error: err instanceof Error ? err.message : "No se pudo crear el cliente." }
 }
}

export async function actualizarCliente(id: string, formData: FormData): Promise<{ ok: boolean; error?: string }> {
 try {
  const session = await getSessionEscritura("clientes")
  const cl = await db.cliente.findFirst({ where: { id, userId: session.user.id } })
  if (!cl) throw new Error("Cliente no encontrado")

  const nombre = (formData.get("nombre") as string)?.trim() || cl.nombre
  const apellido = (formData.get("apellido") as string)?.trim() || null

  // Mismo chequeo que al crear — evita que editar el nombre de un cliente
  // lo deje con el mismo nombre (+ apellido) que otro que ya tienes activo.
  const duplicado = await db.cliente.findFirst({
    where: {
      userId: session.user.id, activo: true, id: { not: id },
      nombre: { equals: nombre, mode: "insensitive" },
      apellido: apellido ? { equals: apellido, mode: "insensitive" } : null,
    },
  })
  if (duplicado) {
    const nombreCompleto = `${duplicado.nombre}${duplicado.apellido ? ` ${duplicado.apellido}` : ""}`
    throw new Error(`Ya tienes un cliente llamado "${nombreCompleto}" — no puedes dejar dos con el mismo nombre.`)
  }

  await db.cliente.update({
    where: { id },
    data: {
      nombre,
      apellido,
      empresa:          (formData.get("empresa") as string)?.trim() || null,
      telefono:         (formData.get("telefono") as string)?.trim() || null,
      email:            (formData.get("email") as string)?.trim() || null,
      direccion:        (formData.get("direccion") as string)?.trim() || null,
      ciudad:           (formData.get("ciudad") as string)?.trim() || null,
      tipoCliente:      (formData.get("tipoCliente") as string) || "Minorista",
      // frecuenciaCompra, metodoPago y diasPago NO se tocan acá — mismo bug
      // y mismo fix que "activo" arriba: el formulario de editar nunca tuvo
      // esos campos (se reemplazaron por frecuenciaCompraAuto/metodoPagoAuto,
      // calculados solos desde el historial real de compras), así que
      // formData.get(...) siempre volvía null/vacío y cada edición los
      // reseteaba en silencio — metodoPago quedaba pegado en "Efectivo" para
      // siempre, y frecuenciaCompra/diasPago en null/0.
      esFrecuente:      leerManualTriEstado(formData, "esFrecuente"),
      esVip:            leerManualTriEstado(formData, "esVip"),
      permiteCredito:   formData.get("permiteCredito") === "on",
      limiteCredito:    formData.get("limiteCredito") ? parseFloat(formData.get("limiteCredito") as string) : null,
      cumpleanos:       formData.get("cumpleanos") ? new Date(formData.get("cumpleanos") as string) : null,
      // "activo" NO se toca acá — mismo bug y mismo fix que en
      // actualizarProveedor: el formulario de editar nunca tuvo ese
      // campo (el estado se maneja aparte con el botón
      // Desactivar/Reactivar, vía toggleActivoCliente), así que
      // formData.get("activo") siempre volvía null y esto reactivaba en
      // silencio cualquier cliente desactivado en cada edición.
      observaciones:    (formData.get("observaciones") as string)?.trim() || null,
    }
  })
  revalidatePath("/dashboard/clientes")
  return { ok: true }
 } catch (err) {
  unstable_rethrow(err) // re-lanza redirect()/notFound() de Next sin tocar — ver el comentario de registrarVenta en acciones.ts
  return { ok: false, error: err instanceof Error ? err.message : "No se pudo actualizar el cliente." }
 }
}

export async function eliminarCliente(id: string): Promise<{ ok: boolean; error?: string }> {
 try {
  const session = await getSessionEscritura("clientes")
  // No se permite eliminar si tiene una cuenta por cobrar todavía
  // pendiente — borrarlo ahí perdería de vista a quién cobrarle. Su
  // historial de ventas y cuentas ya pagadas sí se preserva siempre
  // (quedan sin cliente asociado, pero no se borran).
  const pendiente = await db.cuentaPorCobrar.findFirst({ where: { clienteId: id, userId: session.user.id, estado: { not: "pagada" } } })
  if (pendiente) throw new Error("Este cliente tiene una cuenta por cobrar pendiente — cóbrala o márcala como pagada antes de eliminarlo.")

  const cliente = await db.cliente.findFirst({ where: { id, userId: session.user.id } })
  if (!cliente) throw new Error("No encontrado")

  // Mismo criterio que eliminarMovimiento: queda un snapshot de texto de
  // quién era antes de borrar sus datos personales — útil tanto para
  // rastrear qué pasó como, de cara a la Ley 21.719, para dejar evidencia
  // de cuándo se eliminó la información de un titular de datos.
  await db.registroEliminacion.create({
    data: {
      userId: session.user.id, tipo: "CLIENTE",
      resumen: `${cliente.nombre}${cliente.apellido ? ` ${cliente.apellido}` : ""}${cliente.empresa ? ` (${cliente.empresa})` : ""}`,
      eliminadoPorNombre: session.user.esEmpleado ? session.user.name : null,
    },
  })
  await db.cliente.deleteMany({ where: { id, userId: session.user.id } })
  revalidatePath("/dashboard/clientes")
  revalidatePath("/dashboard/venta")
  return { ok: true }
 } catch (err) {
  unstable_rethrow(err) // re-lanza redirect()/notFound() de Next sin tocar — ver el comentario de registrarVenta en acciones.ts
  return { ok: false, error: err instanceof Error ? err.message : "No se pudo eliminar el cliente." }
 }
}

export async function toggleActivoCliente(id: string, activo: boolean): Promise<{ ok: boolean; error?: string }> {
 try {
  const session = await getSessionEscritura("clientes")
  await db.cliente.updateMany({ where: { id, userId: session.user.id }, data: { activo } })
  revalidatePath("/dashboard/clientes")
  return { ok: true }
 } catch (err) {
  unstable_rethrow(err) // re-lanza redirect()/notFound() de Next sin tocar — ver el comentario de registrarVenta en acciones.ts
  return { ok: false, error: err instanceof Error ? err.message : "No se pudo cambiar el estado del cliente." }
 }
}

export async function crearNotaCliente(clienteId: string, texto: string): Promise<{ ok: boolean; error?: string }> {
 try {
  const session = await getSessionEscritura("clientes")
  const cl = await db.cliente.findFirst({ where: { id: clienteId, userId: session.user.id } })
  if (!cl) throw new Error("Cliente no encontrado")
  await db.notaCliente.create({ data: { clienteId, texto: texto.trim() } })
  revalidatePath("/dashboard/clientes")
  return { ok: true }
 } catch (err) {
  unstable_rethrow(err) // re-lanza redirect()/notFound() de Next sin tocar — ver el comentario de registrarVenta en acciones.ts
  return { ok: false, error: err instanceof Error ? err.message : "No se pudo guardar la nota." }
 }
}

export async function eliminarNotaCliente(id: string): Promise<{ ok: boolean; error?: string }> {
 try {
  const session = await getSessionEscritura("clientes")
  const nota = await db.notaCliente.findFirst({ where: { id }, include: { cliente: { select: { userId: true } } } })
  if (!nota || nota.cliente.userId !== session.user.id) throw new Error("Sin acceso")
  await db.notaCliente.delete({ where: { id } })
  revalidatePath("/dashboard/clientes")
  return { ok: true }
 } catch (err) {
  unstable_rethrow(err) // re-lanza redirect()/notFound() de Next sin tocar — ver el comentario de registrarVenta en acciones.ts
  return { ok: false, error: err instanceof Error ? err.message : "No se pudo eliminar la nota." }
 }
}


// ── PROVEEDORES ──────────────────────────────────────────────
// Devuelve {ok,error} en vez de lanzar en las 7 funciones de este bloque —
// ver el comentario de crearEventoCalendario sobre el enmascarado de
// errores de Next.js en producción.
export async function crearProveedor(formData: FormData): Promise<{ ok: boolean; error?: string }> {
 try {
  const session = await getSessionEscritura("proveedores")
  const nombre = (formData.get("nombre") as string)?.trim()
  if (!nombre) throw new Error("El nombre es requerido")
  await db.proveedor.create({
    data: {
      nombre,
      empresa:      (formData.get("empresa") as string)?.trim() || null,
      rut:          (formData.get("rut") as string)?.trim() || null,
      telefono:     (formData.get("telefono") as string)?.trim() || null,
      email:        (formData.get("email") as string)?.trim() || null,
      direccion:    (formData.get("direccion") as string)?.trim() || null,
      ciudad:       (formData.get("ciudad") as string)?.trim() || null,
      categoria:    (formData.get("categoria") as string) || "Otros",
      esFavorito:   formData.get("esFavorito") === "on",
      observaciones:(formData.get("observaciones") as string)?.trim() || null,
      userId:       session.user.id,
    }
  })
  revalidatePath("/dashboard/proveedores")
  return { ok: true }
 } catch (err) {
  unstable_rethrow(err) // re-lanza redirect()/notFound() de Next sin tocar — ver el comentario de registrarVenta en acciones.ts
  return { ok: false, error: err instanceof Error ? err.message : "No se pudo crear el proveedor." }
 }
}

export async function actualizarProveedor(id: string, formData: FormData): Promise<{ ok: boolean; error?: string }> {
 try {
  const session = await getSessionEscritura("proveedores")
  const prov = await db.proveedor.findFirst({ where: { id, userId: session.user.id } })
  if (!prov) throw new Error("Proveedor no encontrado")
  await db.proveedor.update({
    where: { id },
    data: {
      nombre:       (formData.get("nombre") as string)?.trim() || prov.nombre,
      empresa:      (formData.get("empresa") as string)?.trim() || null,
      rut:          (formData.get("rut") as string)?.trim() || null,
      telefono:     (formData.get("telefono") as string)?.trim() || null,
      email:        (formData.get("email") as string)?.trim() || null,
      direccion:    (formData.get("direccion") as string)?.trim() || null,
      ciudad:       (formData.get("ciudad") as string)?.trim() || null,
      categoria:    (formData.get("categoria") as string) || "Otros",
      esFavorito:   formData.get("esFavorito") === "on",
      // "activo" NO se toca acá a propósito — el formulario de editar no
      // tiene ese campo (se maneja aparte con el botón Activar/Desactivar
      // del panel, vía toggleActivoProveedor). Antes esta línea leía
      // formData.get("activo") esperando un checkbox que nunca existió en
      // el formulario, así que SIEMPRE volvía null → se guardaba
      // "activo: true" en cada edición, reactivando en silencio cualquier
      // proveedor que el dueño hubiera desactivado.
      observaciones:(formData.get("observaciones") as string)?.trim() || null,
    }
  })
  revalidatePath("/dashboard/proveedores")
  return { ok: true }
 } catch (err) {
  unstable_rethrow(err) // re-lanza redirect()/notFound() de Next sin tocar — ver el comentario de registrarVenta en acciones.ts
  return { ok: false, error: err instanceof Error ? err.message : "No se pudo actualizar el proveedor." }
 }
}

export async function toggleActivoProveedor(id: string, activo: boolean): Promise<{ ok: boolean; error?: string }> {
 try {
  const session = await getSessionEscritura("proveedores")
  await db.proveedor.updateMany({ where: { id, userId: session.user.id }, data: { activo } })
  revalidatePath("/dashboard/proveedores")
  return { ok: true }
 } catch (err) {
  unstable_rethrow(err) // re-lanza redirect()/notFound() de Next sin tocar — ver el comentario de registrarVenta en acciones.ts
  return { ok: false, error: err instanceof Error ? err.message : "No se pudo cambiar el estado del proveedor." }
 }
}

export async function toggleFavoritoProveedor(id: string, esFavorito: boolean): Promise<{ ok: boolean; error?: string }> {
 try {
  const session = await getSessionEscritura("proveedores")
  await db.proveedor.updateMany({ where: { id, userId: session.user.id }, data: { esFavorito } })
  revalidatePath("/dashboard/proveedores")
  return { ok: true }
 } catch (err) {
  unstable_rethrow(err) // re-lanza redirect()/notFound() de Next sin tocar — ver el comentario de registrarVenta en acciones.ts
  return { ok: false, error: err instanceof Error ? err.message : "No se pudo cambiar el favorito." }
 }
}

export async function eliminarProveedor(id: string): Promise<{ ok: boolean; error?: string }> {
 try {
  const session = await getSessionEscritura("proveedores")
  // Sin este chequeo, borrar un proveedor con compras registradas fallaba
  // con el error crudo de la restricción de llave foránea de Postgres (no
  // hay onDelete configurado a propósito, para no perder el historial de
  // gastos/reposiciones) — el usuario solo veía "Error" genérico.
  const [tieneGastos, tieneReposiciones] = await Promise.all([
    db.movimiento.findFirst({ where: { proveedorId: id, userId: session.user.id }, select: { id: true } }),
    db.movimientoStock.findFirst({ where: { proveedorId: id, userId: session.user.id }, select: { id: true } }),
  ])
  if (tieneGastos || tieneReposiciones) {
    throw new Error("Este proveedor tiene compras registradas — desactívalo en vez de eliminarlo, para conservar el historial.")
  }

  const proveedor = await db.proveedor.findFirst({ where: { id, userId: session.user.id } })
  if (!proveedor) throw new Error("No encontrado")

  // Mismo criterio que eliminarCliente/eliminarMovimiento — snapshot antes
  // de borrar sus datos personales.
  await db.registroEliminacion.create({
    data: {
      userId: session.user.id, tipo: "PROVEEDOR",
      resumen: `${proveedor.nombre}${proveedor.empresa ? ` (${proveedor.empresa})` : ""}`,
      eliminadoPorNombre: session.user.esEmpleado ? session.user.name : null,
    },
  })
  await db.proveedor.deleteMany({ where: { id, userId: session.user.id } })
  revalidatePath("/dashboard/proveedores")
  return { ok: true }
 } catch (err) {
  unstable_rethrow(err) // re-lanza redirect()/notFound() de Next sin tocar — ver el comentario de registrarVenta en acciones.ts
  return { ok: false, error: err instanceof Error ? err.message : "No se pudo eliminar el proveedor." }
 }
}

export async function crearNotaProveedor(proveedorId: string, texto: string): Promise<{ ok: boolean; error?: string }> {
 try {
  const session = await getSessionEscritura("proveedores")
  const prov = await db.proveedor.findFirst({ where: { id: proveedorId, userId: session.user.id } })
  if (!prov) throw new Error("Proveedor no encontrado")
  await db.notaProveedor.create({ data: { proveedorId, texto: texto.trim() } })
  revalidatePath("/dashboard/proveedores")
  return { ok: true }
 } catch (err) {
  unstable_rethrow(err) // re-lanza redirect()/notFound() de Next sin tocar — ver el comentario de registrarVenta en acciones.ts
  return { ok: false, error: err instanceof Error ? err.message : "No se pudo guardar la nota." }
 }
}

export async function eliminarNotaProveedor(id: string): Promise<{ ok: boolean; error?: string }> {
 try {
  const session = await getSessionEscritura("proveedores")
  const nota = await db.notaProveedor.findFirst({ where: { id }, include: { proveedor: { select: { userId: true } } } })
  if (!nota || nota.proveedor.userId !== session.user.id) throw new Error("Sin acceso")
  await db.notaProveedor.delete({ where: { id } })
  revalidatePath("/dashboard/proveedores")
  return { ok: true }
 } catch (err) {
  unstable_rethrow(err) // re-lanza redirect()/notFound() de Next sin tocar — ver el comentario de registrarVenta en acciones.ts
  return { ok: false, error: err instanceof Error ? err.message : "No se pudo eliminar la nota." }
 }
}


// ── CUENTAS POR COBRAR ──────────────────────────────────────

/**
 * Único punto que valida el límite de crédito de un cliente — antes solo
 * se chequeaba al crear una cuenta por cobrar manualmente desde Cuentas
 * por Cobrar; una venta a crédito desde Venta llamaba directo a
 * crearCuentaPorCobrarConNumero y se saltaba el límite por completo,
 * dejando entrar crédito ilimitado por esa puerta aunque el cliente
 * tuviera uno configurado.
 */
// clienteId ya se valida como propio de userId en cada punto de entrada
// (registrarVentaInterno, ingresarMovimientoInterno, crearCuentaPorCobrar)
// antes de llegar acá — pero esta función también consulta la DB por su
// cuenta, así que se filtra por userId igual: defensa en profundidad, para
// que nunca pueda leer ni sumar deuda de un cliente de otra cuenta aunque
// alguna llamada futura se salte esa validación previa.
async function verificarLimiteCredito(clienteId: string, userId: string, montoNuevo: number) {
  const cliente = await db.cliente.findFirst({ where: { id: clienteId, userId }, select: { limiteCredito: true, permiteCredito: true, nombre: true } })
  if (!cliente) return
  // El checkbox "Permite crédito" existía en el formulario de cliente desde
  // siempre, pero nunca se revisaba acá — se podía vender a crédito a
  // cualquier cliente aunque esa casilla estuviera desmarcada.
  if (!cliente.permiteCredito) throw new Error(`${cliente.nombre} no tiene habilitado "Permite crédito" — actívalo en su ficha antes de venderle a crédito.`)
  if (!cliente.limiteCredito) return
  const deudaActual = await db.cuentaPorCobrar.aggregate({
    where: { clienteId, userId, estado: { in: ["pendiente","parcial","vencida"] } },
    _sum: { saldoPendiente: true }
  })
  const totalDeuda = Number(deudaActual._sum.saldoPendiente ?? 0)
  if (totalDeuda + montoNuevo > Number(cliente.limiteCredito)) {
    throw new Error(`Límite de crédito excedido para ${cliente.nombre}. Disponible: $${Math.max(0, Number(cliente.limiteCredito) - totalDeuda).toLocaleString("es-CL")}`)
  }
}

// Devuelve {ok,error} en vez de lanzar en las 3 funciones de este bloque —
// ver el comentario de crearEventoCalendario sobre el enmascarado de
// errores de Next.js en producción.
export async function crearCuentaPorCobrar(formData: FormData): Promise<{ ok: boolean; error?: string }> {
 try {
  const session = await getSessionEscritura("cuentas-cobrar")
  const clienteId = formData.get("clienteId") as string
  if (!clienteId) throw new Error("Cliente requerido")
  const monto = parseFloat(formData.get("monto") as string)
  if (!monto || monto <= 0) throw new Error("Monto inválido")

  // Antes esta búsqueda solo se usaba para el título de la notificación —
  // si el cliente no era de esta cuenta, `cliente` quedaba null pero la
  // cuenta por cobrar se creaba igual, apuntando al cliente ajeno.
  const cliente = await db.cliente.findFirst({ where: { id: clienteId, userId: session.user.id }, select: { nombre: true } })
  if (!cliente) throw new Error("Cliente no encontrado")

  await verificarLimiteCredito(clienteId, session.user.id, monto)

  const nuevaCuenta = await crearCuentaPorCobrarConNumero(session.user.id, {
    clienteId,
    movimientoId: (formData.get("movimientoId") as string) || null,
    montoOriginal: monto,
    saldoPendiente: monto,
    fechaVenta: new Date(formData.get("fechaVenta") as string),
    fechaVence: formData.get("fechaVence") ? new Date(formData.get("fechaVence") as string) : null,
    estado: "pendiente",
    observaciones: (formData.get("observaciones") as string)?.trim() || null,
  })
  await notificar({
    userId: session.user.id, categoria: "cuentasCobrar", prioridad: "baja",
    titulo: `Nueva cuenta por cobrar: ${cliente?.nombre ?? "Cliente"}`,
    mensaje: `Monto: $${monto.toLocaleString("es-CL")}`,
    accionUrl: "/dashboard/cuentas-cobrar",
    claveUnica: `cxc:${nuevaCuenta.id}:creada`,
  })
  revalidatePath("/dashboard/cuentas-cobrar")
  revalidatePath("/dashboard/clientes")
  return { ok: true }
 } catch (err) {
  unstable_rethrow(err) // re-lanza redirect()/notFound() de Next sin tocar — ver el comentario de registrarVenta en acciones.ts
  return { ok: false, error: err instanceof Error ? err.message : "No se pudo crear la cuenta por cobrar." }
 }
}

export async function registrarPagoCuenta(cuentaId: string, formData: FormData): Promise<{ ok: boolean; error?: string }> {
 try {
  const session = await getSessionEscritura("cuentas-cobrar")
  const monto = parseFloat(formData.get("monto") as string)
  if (!monto || monto <= 0) throw new Error("Monto inválido")
  const fecha = new Date(formData.get("fecha") as string)
  const descripcionInput = (formData.get("descripcion") as string)?.trim() || null
  const metodoPago = (formData.get("metodoPago") as string) || "Efectivo"

  let resultado: { nuevoEstado: string; clienteId: string | null }
  try {
    resultado = await conTransaccionSerializable(async (tx) => {
      // Se relee DENTRO de la transacción por el mismo motivo que en
      // registrarPago: dos cobros casi simultáneos sobre la misma cuenta
      // (ej. dos cajeros) no deben poder calcular el nuevo saldo a partir
      // del mismo saldoPendiente ya obsoleto.
      const cuenta = await tx.cuentaPorCobrar.findFirst({ where: { id: cuentaId, userId: session.user.id } })
      if (!cuenta) throw new Error("Cuenta no encontrada")
      if (monto > Number(cuenta.saldoPendiente)) throw new Error("Monto mayor al saldo pendiente")

      const nuevoSaldo = Math.max(0, Number(cuenta.saldoPendiente) - monto)
      const nuevoEstado = nuevoSaldo === 0 ? "pagada" : "parcial"

      await tx.pagoCuenta.create({
        data: { cuentaId, monto, fecha, descripcion: descripcionInput, metodoPago }
      })
      await tx.cuentaPorCobrar.update({
        where: { id: cuentaId },
        data: { saldoPendiente: nuevoSaldo, estado: nuevoEstado }
      })
      const operadorIdCobro = session.user.esEmpleado ? (session.user.empleadoId ?? null) : null
      await tx.movimiento.create({
        data: {
          tipo: "INGRESO_EXTRA",
          monto,
          fecha,
          descripcion: `Cobro Venta #${cuenta.numero} - ${descripcionInput || "Cobro recibido"}`,
          categoria: "Cobros",
          // Ya se capturaba arriba (va al propio PagoCuenta) pero nunca se
          // copiaba al Movimiento — el cobro quedaba sin método de pago en
          // el historial, y por lo tanto invisible para el cierre de caja
          // (lib/caja.ts) aunque se hubiera cobrado en efectivo.
          metodoPago,
          clienteId: cuenta.clienteId,
          userId: session.user.id,
          realizadoPorNombre: session.user.esEmpleado ? session.user.name : null,
          realizadoPorEmpleadoId: operadorIdCobro,
          cierreCajaId: await resolverCajaParaMovimiento(tx, session.user.id, operadorIdCobro),
        }
      })
      return { nuevoEstado, clienteId: cuenta.clienteId }
    })
  } catch (err: any) {
    if (!err?.code) throw err
    console.error("Error en registrarPagoCuenta:", err)
    Sentry.captureException(err)
    throw new Error("No se pudo registrar el pago. Intenta de nuevo — si el problema persiste, contáctanos.")
  }

  revalidatePath("/dashboard/cuentas-cobrar")
  revalidatePath("/dashboard/resumen")
  revalidatePath("/dashboard/clientes")
  // registrarPagoCuenta crea un Movimiento (INGRESO_EXTRA) — sin esto, el
  // cobro no aparecía en el historial de Movimientos hasta que otra acción
  // revalidara esa ruta por su cuenta.
  revalidatePath("/dashboard/movimientos")

  await cancelarNotificacionesPorPrefijo(`cxc:${cuentaId}:`)
  const clienteDatos = resultado.clienteId
    ? await db.cliente.findUnique({ where: { id: resultado.clienteId }, select: { nombre: true } })
    : null
  await notificar({
    userId: session.user.id, categoria: "cuentasCobrar", prioridad: "baja",
    titulo: `Pago recibido de ${clienteDatos?.nombre ?? "cliente"}`,
    mensaje: `$${monto.toLocaleString("es-CL")} · ${resultado.nuevoEstado === "pagada" ? "Cuenta saldada" : "Pago parcial"}`,
    accionUrl: "/dashboard/cuentas-cobrar",
    claveUnica: `cxc:${cuentaId}:pago:${Date.now()}`,
  })
  return { ok: true }
 } catch (err) {
  unstable_rethrow(err) // re-lanza redirect()/notFound() de Next sin tocar — ver el comentario de registrarVenta en acciones.ts
  return { ok: false, error: err instanceof Error ? err.message : "No se pudo registrar el pago." }
 }
}

export async function eliminarCuentaPorCobrar(id: string): Promise<{ ok: boolean; error?: string }> {
 try {
  const session = await getSessionEscritura("cuentas-cobrar")
  await db.cuentaPorCobrar.deleteMany({ where: { id, userId: session.user.id } })
  await cancelarNotificacionesPorPrefijo(`cxc:${id}:`)
  revalidatePath("/dashboard/cuentas-cobrar")
  // La cuenta eliminada puede estar vinculada a un cliente — mismo motivo
  // que crearCuentaPorCobrar/registrarPagoCuenta ya revalidan esta ruta.
  revalidatePath("/dashboard/clientes")
  return { ok: true }
 } catch (err) {
  unstable_rethrow(err) // re-lanza redirect()/notFound() de Next sin tocar — ver el comentario de registrarVenta en acciones.ts
  return { ok: false, error: err instanceof Error ? err.message : "No se pudo eliminar la cuenta por cobrar." }
 }
}



// ─── CALENDARIO ──────────────────────────────────────────────────────────────

// Devuelve {ok,error} en vez de lanzar (como registrarVenta/registrarCambioProducto
// más arriba): un throw que cruza crudo el límite de una Server Action se
// enmascara en producción ("An error occurred in the Server Components
// render...", sin el mensaje real) — acá en particular tapaba el aviso de
// "Tu acceso a este módulo es solo de lectura" de getSessionEscritura.
export async function crearEventoCalendario(formData: FormData): Promise<{ ok: boolean; error?: string }> {
  try {
    const session = await getSessionEscritura("calendario")
    const titulo = (formData.get("titulo") as string)?.trim()
    const descripcion = (formData.get("descripcion") as string | null)?.trim() || null
    const fecha = formData.get("fecha") as string
    const tipo = (formData.get("tipo") as string) || "evento"
    const prioridad = (formData.get("prioridad") as string | null)?.trim() || null
    const estado = (formData.get("estado") as string) || "pendiente"
    const horaLimite = (formData.get("horaLimite") as string | null) || null
    const proyectoId = (formData.get("proyectoId") as string | null)?.trim() || null
    const frecuencia = (formData.get("frecuencia") as string | null) || "ninguna"
    const diasSemana = formData.getAll("diasSemana").map(v => Number(v)).filter(n => Number.isInteger(n) && n >= 0 && n <= 6)
    const fechaFinSerie = (formData.get("fechaFinSerie") as string | null)?.trim() || null

    if (!titulo || !fecha) throw new Error("Título y fecha son requeridos")

    // proyectoId es opcional y viene de un <select>: se valida que exista y sea
    // del mismo dueño antes de guardarlo, para no quedar con una referencia rota
    // ni permitir asignar un proyecto de otra cuenta.
    const proyectoValido = proyectoId
      ? await db.proyectoTarea.findFirst({ where: { id: proyectoId, userId: session.user.id }, select: { id: true } })
      : null

    const dataBase = { titulo, descripcion, tipo, prioridad, estado, horaLimite, color: "azul", userId: session.user.id, proyectoId: proyectoValido?.id ?? null }

    if (frecuencia === "ninguna") {
      await db.eventoCalendario.create({ data: { ...dataBase, fecha: new Date(fecha) } })
    } else {
      // Repetición estilo Asana: se materializan filas reales (no una regla
      // virtual) para que completar/editar/arrastrar una sola ocurrencia no
      // afecte a las demás. El horizonte se extiende solo en generarOcurrenciasPendientes.
      const fechaAncla = new Date(fecha)
      const serie = await db.serieRecurrente.create({
        data: { frecuencia, diasSemana, fechaFin: fechaFinSerie ? new Date(fechaFinSerie) : null, userId: session.user.id }
      })
      const hastaHorizonte = new Date(fechaAncla)
      hastaHorizonte.setUTCMonth(hastaHorizonte.getUTCMonth() + HORIZONTE_SERIE_MESES)
      let ocurrencias = calcularOcurrencias(serie, fechaAncla, fechaAncla, hastaHorizonte, TOPE_OCURRENCIAS_POR_TANDA)
      // Si la fecha elegida no calza con la regla (ej. eligió un martes para
      // "lunes a viernes" recién en la primera ocurrencia real), igual se crea
      // esa primera para no perder el evento que el usuario pidió explícitamente.
      if (ocurrencias.length === 0 || ocurrencias[0].getTime() !== fechaAncla.getTime()) ocurrencias = [fechaAncla, ...ocurrencias]
      await db.eventoCalendario.createMany({
        data: ocurrencias.map(f => ({ ...dataBase, fecha: f, serieId: serie.id }))
      })
    }
    revalidatePath("/dashboard/calendario")
    revalidatePath("/dashboard/alertas")
    return { ok: true }
  } catch (err) {
    unstable_rethrow(err) // re-lanza redirect()/notFound() de Next sin tocar — ver el comentario de registrarVenta en acciones.ts
    return { ok: false, error: err instanceof Error ? err.message : "No se pudo crear el evento." }
  }
}

export async function actualizarEventoCalendario(id: string, formData: FormData): Promise<{ ok: boolean; error?: string }> {
  try {
    const session = await getSessionEscritura("calendario")
    const titulo = (formData.get("titulo") as string)?.trim()
    const descripcion = (formData.get("descripcion") as string | null)?.trim() || null
    const fecha = formData.get("fecha") as string
    const tipo = (formData.get("tipo") as string) || "evento"
    const prioridad = (formData.get("prioridad") as string | null)?.trim() || null
    const estado = (formData.get("estado") as string) || "pendiente"
    const horaLimite = (formData.get("horaLimite") as string | null) || null
    const proyectoId = (formData.get("proyectoId") as string | null)?.trim() || null
    const frecuencia = (formData.get("frecuencia") as string | null) || "ninguna"
    const diasSemana = formData.getAll("diasSemana").map(v => Number(v)).filter(n => Number.isInteger(n) && n >= 0 && n <= 6)
    const fechaFinSerie = (formData.get("fechaFinSerie") as string | null)?.trim() || null

    if (!titulo || !fecha) throw new Error("Título y fecha son requeridos")

    const evento = await db.eventoCalendario.findFirst({ where: { id, userId: session.user.id }, include: { serie: true } })
    if (!evento) throw new Error("Evento no encontrado")

    const proyectoValido = proyectoId
      ? await db.proyectoTarea.findFirst({ where: { id: proyectoId, userId: session.user.id }, select: { id: true } })
      : null

    const fechaNueva = new Date(fecha)
    const dataBase = { titulo, descripcion, fecha: fechaNueva, tipo, prioridad, estado, horaLimite, proyectoId: proyectoValido?.id ?? null }

    // La repetición ahora también se puede ver y cambiar al editar (antes solo
    // se definía al crear) — comparando contra la serie actual para saber si
    // de verdad cambió, en vez de confiar en lo que mande el cliente.
    const serieActual = evento.serie
    const mismasReglas = (s: typeof serieActual) =>
      !!s && s.frecuencia === frecuencia && frecuencia !== "ninguna" &&
      JSON.stringify([...s.diasSemana].sort()) === JSON.stringify([...diasSemana].sort()) &&
      (s.fechaFin ? s.fechaFin.toISOString().slice(0, 10) : null) === fechaFinSerie

    if (!serieActual && frecuencia === "ninguna") {
      // Sin serie antes, sin repetición ahora — comportamiento de siempre:
      // solo se actualizan los campos de esta fila.
      await db.eventoCalendario.updateMany({ where: { id }, data: { ...dataBase, serieId: null } })
    } else if (serieActual && mismasReglas(serieActual)) {
      // La regla de repetición no cambió — se mantiene el comportamiento de
      // siempre: editar otros campos (nombre, fecha puntual, etc.) desengancha
      // SOLO esta ocurrencia, sin tocar la serie ni al resto de sus tareas.
      await db.eventoCalendario.updateMany({ where: { id }, data: { ...dataBase, serieId: null } })
    } else if (serieActual && frecuencia === "ninguna") {
      // Quitar la repetición (el botón "🔁 Repetición" vuelto a tocar, estilo
      // Asana): la serie deja de extenderse desde esta fecha en adelante, y se
      // borran las ocurrencias futuras aún pendientes que ya se habían
      // materializado bajo la regla vieja — las pasadas/completadas no se tocan.
      await db.serieRecurrente.update({ where: { id: serieActual.id }, data: { fechaFin: fechaNueva } })
      await db.eventoCalendario.deleteMany({ where: { serieId: serieActual.id, userId: session.user.id, estado: "pendiente", fecha: { gt: fechaNueva } } })
      await db.eventoCalendario.updateMany({ where: { id }, data: { ...dataBase, serieId: null } })
    } else {
      // Repetición nueva o cambiada: si esta tarea ya tenía serie, se actualiza
      // esa misma serie (y se limpian las ocurrencias futuras calculadas bajo
      // la regla vieja); si nunca tuvo, se crea una serie recién ahora, anclada
      // en esta fecha — las próximas ocurrencias se generan solas la siguiente
      // vez que se abre el Calendario (mismo mecanismo que al crear).
      const fechaFin = fechaFinSerie ? new Date(fechaFinSerie) : null
      if (serieActual) {
        await db.serieRecurrente.update({ where: { id: serieActual.id }, data: { frecuencia, diasSemana, fechaFin } })
        await db.eventoCalendario.deleteMany({ where: { serieId: serieActual.id, userId: session.user.id, estado: "pendiente", fecha: { gt: fechaNueva } } })
        await db.eventoCalendario.updateMany({ where: { id }, data: { ...dataBase, serieId: serieActual.id } })
      } else {
        const serieNueva = await db.serieRecurrente.create({ data: { frecuencia, diasSemana, fechaFin, userId: session.user.id } })
        await db.eventoCalendario.updateMany({ where: { id }, data: { ...dataBase, serieId: serieNueva.id } })
      }
    }
    // La fecha/hora cambió: se cancelan los recordatorios ya generados, el cron los reprograma con la nueva fecha
    await cancelarNotificacionesPorPrefijo(`evt:${id}:`)
    await cancelarNotificacionesPorPrefijo(`tarea:${id}:`)
    revalidatePath("/dashboard/calendario")
    return { ok: true }
  } catch (err) {
    unstable_rethrow(err) // re-lanza redirect()/notFound() de Next sin tocar — ver el comentario de registrarVenta en acciones.ts
    return { ok: false, error: err instanceof Error ? err.message : "No se pudo actualizar el evento." }
  }
}

// Mueve una sola ocurrencia a otro día (drag & drop en el Calendario). Igual
// que editar el evento, se desengancha de su serie recurrente si tenía una.
export async function moverEventoCalendario(id: string, nuevaFecha: string): Promise<{ ok: boolean; error?: string }> {
  try {
    const session = await getSessionEscritura("calendario")
    if (!nuevaFecha) throw new Error("Fecha inválida")
    await db.eventoCalendario.updateMany({
      where: { id, userId: session.user.id },
      data: { fecha: new Date(nuevaFecha), serieId: null }
    })
    await cancelarNotificacionesPorPrefijo(`evt:${id}:`)
    await cancelarNotificacionesPorPrefijo(`tarea:${id}:`)
    revalidatePath("/dashboard/calendario")
    return { ok: true }
  } catch (err) {
    unstable_rethrow(err) // re-lanza redirect()/notFound() de Next sin tocar — ver el comentario de registrarVenta en acciones.ts
    return { ok: false, error: err instanceof Error ? err.message : "No se pudo mover el evento." }
  }
}

// ─── SERIES RECURRENTES (repetición de tareas, estilo Asana) ─────────────────
// Se materializan filas EventoCalendario reales en vez de calcular las
// ocurrencias al vuelo (a diferencia de CostoFijoRecurrente), porque cada
// ocurrencia necesita estado y fecha independientes para completar/editar/
// arrastrar solo esa una sin afectar al resto de la serie.

const HORIZONTE_SERIE_MESES = 3
const TOPE_OCURRENCIAS_POR_TANDA = 120
const COLCHON_DIAS_MINIMO = 42 // 6 semanas — bajo eso, se extiende el horizonte

function diaSemanaLunes0(d: Date) { return (d.getUTCDay() + 6) % 7 }

function coincideFrecuencia(serie: { frecuencia: string; diasSemana: number[] }, fechaAncla: Date, fecha: Date): boolean {
  if (serie.frecuencia === "diaria") return true
  if (serie.frecuencia === "lun_a_vie") return diaSemanaLunes0(fecha) <= 4
  if (serie.frecuencia === "semanal") return serie.diasSemana.includes(diaSemanaLunes0(fecha))
  if (serie.frecuencia === "mensual") {
    const ultimoDiaMes = new Date(Date.UTC(fecha.getUTCFullYear(), fecha.getUTCMonth() + 1, 0)).getUTCDate()
    return fecha.getUTCDate() === Math.min(fechaAncla.getUTCDate(), ultimoDiaMes)
  }
  return false
}

function calcularOcurrencias(serie: { frecuencia: string; diasSemana: number[]; fechaFin: Date | null }, fechaAncla: Date, desde: Date, hasta: Date, tope: number): Date[] {
  const fechas: Date[] = []
  const limite = serie.fechaFin && serie.fechaFin < hasta ? serie.fechaFin : hasta
  const cursor = new Date(Date.UTC(desde.getUTCFullYear(), desde.getUTCMonth(), desde.getUTCDate()))
  const fin = new Date(Date.UTC(limite.getUTCFullYear(), limite.getUTCMonth(), limite.getUTCDate()))
  while (cursor <= fin && fechas.length < tope) {
    if (coincideFrecuencia(serie, fechaAncla, cursor)) fechas.push(new Date(cursor))
    cursor.setUTCDate(cursor.getUTCDate() + 1)
  }
  return fechas
}

// Se llama al entrar a /dashboard/calendario (mismo patrón perezoso que
// generarCostosDelMes): si el horizonte materializado de alguna serie del
// usuario quedó corto, genera el siguiente tramo de ocurrencias.
export async function generarOcurrenciasPendientes() {
  const session = await getSession()
  const userId = session.user.id
  const hoy = new Date()
  const colchon = new Date(hoy)
  colchon.setUTCDate(colchon.getUTCDate() + COLCHON_DIAS_MINIMO)

  const series = await db.serieRecurrente.findMany({
    where: { userId, OR: [{ fechaFin: null }, { fechaFin: { gte: hoy } }] },
    include: { eventos: { orderBy: { fecha: "desc" }, take: 1, select: { fecha: true, titulo: true, descripcion: true, tipo: true, prioridad: true, horaLimite: true, proyectoId: true } } },
  })

  for (const serie of series) {
    const ultima = serie.eventos[0]
    if (!ultima || ultima.fecha >= colchon) continue

    try {
      await conTransaccionSerializable(async (tx) => {
        // Se relee la última ocurrencia DENTRO de la transacción: si dos
        // pestañas abren el Calendario casi al mismo tiempo, sin esto
        // ambas podían calcular el mismo rango de fechas a partir del
        // mismo "ultima" ya obsoleto y generar ocurrencias duplicadas
        // para la misma serie.
        const ultimaFresca = await tx.eventoCalendario.findFirst({
          where: { serieId: serie.id }, orderBy: { fecha: "desc" }, select: { fecha: true },
        })
        if (!ultimaFresca || ultimaFresca.fecha >= colchon) return

        const desde = new Date(ultimaFresca.fecha); desde.setUTCDate(desde.getUTCDate() + 1)
        const hasta = new Date(hoy); hasta.setUTCMonth(hasta.getUTCMonth() + HORIZONTE_SERIE_MESES)
        if (desde > hasta) return
        const ocurrencias = calcularOcurrencias(serie, ultimaFresca.fecha, desde, hasta, TOPE_OCURRENCIAS_POR_TANDA)
        if (ocurrencias.length === 0) return

        await tx.eventoCalendario.createMany({
          data: ocurrencias.map(f => ({
            titulo: ultima.titulo, descripcion: ultima.descripcion, tipo: ultima.tipo,
            prioridad: ultima.prioridad, horaLimite: ultima.horaLimite, proyectoId: ultima.proyectoId,
            estado: "pendiente", color: "azul", fecha: f, serieId: serie.id, userId,
          })),
        })
      })
    } catch (err) {
      // No debe tumbar la carga del Calendario completo por una sola
      // serie con problemas — se loguea y se sigue con el resto.
      console.error("Error al generar ocurrencias de la serie recurrente:", serie.id, err)
      Sentry.captureException(err, { extra: { serieId: serie.id } })
    }
  }
}

// ─── PROYECTOS DE TAREAS (categorías del Calendario) ──────────────────────────

export async function obtenerProyectosTarea() {
  const session = await getSession()
  // Esta acción también se usa desde Configuración (selector de categorías),
  // que no requiere acceso al módulo Calendario — pero las tareas anidadas
  // de cada proyecto (títulos, fechas, estado) sí son datos de Calendario.
  // Un empleado con Configuración pero sin Calendario solo recibe nombre y
  // color de cada proyecto, nunca sus tareas.
  const puedeVerTareas = tieneAcceso(session.user.modulosPermitidos, "calendario")
  const proyectos = await db.proyectoTarea.findMany({
    where: { userId: session.user.id },
    include: {
      eventos: {
        where: { tipo: "tarea" },
        select: { id: true, titulo: true, estado: true, fecha: true, horaLimite: true },
        orderBy: { fecha: "asc" },
      },
    },
    orderBy: { createdAt: "asc" },
  })
  return proyectos.map(p => ({
    id: p.id, nombre: p.nombre, descripcion: p.descripcion, color: p.color,
    tareas: puedeVerTareas ? p.eventos.map(e => ({ id: e.id, titulo: e.titulo, estado: e.estado, fecha: e.fecha.toISOString(), horaLimite: e.horaLimite })) : [],
  }))
}

// Gatea en "configuracion", no "calendario": crear/editar/eliminar un
// proyecto solo se puede hacer desde Configuración → Categorías (ver
// proyectos-tarea-client.tsx) — Calendario únicamente deja ASIGNAR un
// proyecto ya existente a una tarea, nunca administrar la lista. Antes
// exigía "calendario" (arrastre de cuando esto vivía ahí, previo al PR
// #154 que lo unificó en Configuración) y un empleado con Configuración
// pero sin Calendario veía los botones de Nuevo/Editar/Eliminar en esa
// pantalla sin poder usarlos nunca.
export async function crearProyectoTarea(formData: FormData) {
  const session = await getSessionEscritura("configuracion")
  const nombre = (formData.get("nombre") as string)?.trim()
  const descripcion = (formData.get("descripcion") as string | null)?.trim() || null
  const color = (formData.get("color") as string) || "azul"
  if (!nombre) throw new Error("El nombre es requerido")

  const existente = await db.proyectoTarea.findFirst({ where: { userId: session.user.id, nombre: { equals: nombre, mode: "insensitive" } } })
  if (existente) throw new Error("Ya existe un proyecto con ese nombre")

  await db.proyectoTarea.create({ data: { nombre, descripcion, color, userId: session.user.id } })
  revalidatePath("/dashboard/configuracion")
  revalidatePath("/dashboard/calendario")
}

export async function editarProyectoTarea(id: string, formData: FormData) {
  const session = await getSessionEscritura("configuracion")
  const nombre = (formData.get("nombre") as string)?.trim()
  const descripcion = (formData.get("descripcion") as string | null)?.trim() || null
  const color = (formData.get("color") as string) || "azul"
  if (!nombre) throw new Error("El nombre es requerido")

  const existente = await db.proyectoTarea.findFirst({ where: { userId: session.user.id, nombre: { equals: nombre, mode: "insensitive" }, id: { not: id } } })
  if (existente) throw new Error("Ya existe un proyecto con ese nombre")

  await db.proyectoTarea.updateMany({ where: { id, userId: session.user.id }, data: { nombre, descripcion, color } })
  revalidatePath("/dashboard/configuracion")
  revalidatePath("/dashboard/calendario")
}

export async function eliminarProyectoTarea(id: string) {
  const session = await getSessionEscritura("configuracion")
  // Las tareas que tenían este proyecto asignado NO se eliminan — solo
  // quedan sin categoría (onDelete: SetNull en el schema).
  await db.proyectoTarea.deleteMany({ where: { id, userId: session.user.id } })
  revalidatePath("/dashboard/configuracion")
  revalidatePath("/dashboard/calendario")
}

export async function eliminarEventoCalendario(id: string): Promise<{ ok: boolean; error?: string }> {
  try {
    const session = await getSessionEscritura("calendario")
    await db.eventoCalendario.deleteMany({ where: { id, userId: session.user.id } })
    await cancelarNotificacionesPorPrefijo(`evt:${id}:`)
    await cancelarNotificacionesPorPrefijo(`tarea:${id}:`)
    revalidatePath("/dashboard/calendario")
    return { ok: true }
  } catch (err) {
    unstable_rethrow(err) // re-lanza redirect()/notFound() de Next sin tocar — ver el comentario de registrarVenta en acciones.ts
    return { ok: false, error: err instanceof Error ? err.message : "No se pudo eliminar el evento." }
  }
}

export async function actualizarEstadoEventoCalendario(id: string, estado: string): Promise<{ ok: boolean; error?: string }> {
  try {
    const session = await getSessionEscritura("calendario")
    await db.eventoCalendario.updateMany({ where: { id, userId: session.user.id }, data: { estado } })
    if (estado === "completada" || estado === "cancelada") {
      await cancelarNotificacionesPorPrefijo(`evt:${id}:`)
      await cancelarNotificacionesPorPrefijo(`tarea:${id}:`)
    }
    revalidatePath("/dashboard/calendario")
    return { ok: true }
  } catch (err) {
    unstable_rethrow(err) // re-lanza redirect()/notFound() de Next sin tocar — ver el comentario de registrarVenta en acciones.ts
    return { ok: false, error: err instanceof Error ? err.message : "No se pudo actualizar el estado." }
  }
}

/**
 * Acepta la sugerencia de precio tras un cambio de costo — el dueño la
 * confirmó explícitamente, así que se actualiza el precio de venta.
 */
export async function actualizarPrecioProducto(productoId: string, nuevoPrecio: number): Promise<{ ok: boolean; error?: string }> {
 try {
  const session = await getSessionEscritura("productos")
  const prod = await db.producto.findFirst({ where: { id: productoId, userId: session.user.id } })
  if (!prod) throw new Error("Producto no encontrado")
  await db.producto.update({ where: { id: productoId }, data: { precio: nuevoPrecio } })
  revalidatePath("/dashboard/productos")
  revalidatePath("/dashboard/venta")
  return { ok: true }
 } catch (err) {
  unstable_rethrow(err) // re-lanza redirect()/notFound() de Next sin tocar — ver el comentario de registrarVenta en acciones.ts
  return { ok: false, error: err instanceof Error ? err.message : "No se pudo actualizar el precio." }
 }
}

/**
 * El dueño vio el aviso de cambio de costo y decidió "ahora no" — en vez de
 * perder el aviso, queda una notificación persistente en la campanita para
 * que no se le pase revisarlo más tarde.
 */
export async function posponerAvisoCosto(productoNombre: string, costoAnterior: number, costoNuevo: number) {
  const session = await getSession()
  await notificar({
    userId: session.user.id, categoria: "inventario", prioridad: "media",
    titulo: `Costo actualizado: ${productoNombre}`,
    mensaje: `Su costo cambió de $${costoAnterior.toLocaleString("es-CL")} a $${costoNuevo.toLocaleString("es-CL")}. Revisa si tu precio de venta sigue siendo el correcto.`,
    accionUrl: "/dashboard/productos",
    claveUnica: `costo-cambio:${productoNombre}:${Date.now()}`,
  })
}
