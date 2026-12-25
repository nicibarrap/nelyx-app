import type { Metadata } from "next"
import { auth } from "@/lib/auth"
import { db } from "@/lib/db"
import { hoyEnChile } from "@/lib/timezone"
import { calcularVariacionPct } from "@/lib/utils"
import { calcularMargenPorcentual } from "@/lib/financial-engine"
import { ReportesClient } from "@/components/reportes/reportes-client"

export const metadata: Metadata = { title: "Reportes" }
export const dynamic = "force-dynamic"

function rangoMes(date: Date) {
  const inicio = new Date(date.getFullYear(), date.getMonth(), 1)
  const fin = new Date(date.getFullYear(), date.getMonth() + 1, 1)
  return { inicio, fin }
}

const DIAS_NOMBRE = ["domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado"]
const MESES_CORTO = ["Ene","Feb","Mar","Abr","May","Jun","Jul","Ago","Sep","Oct","Nov","Dic"]

export default async function ReportesPage() {
  const session = await auth()
  const userId = session!.user.id
  const hoy = hoyEnChile()
  const { inicio: inicioMes, fin: finMes } = rangoMes(hoy)
  const mesAnteriorRef = new Date(hoy.getFullYear(), hoy.getMonth() - 1, 1)
  const { inicio: inicioMesAnt, fin: finMesAnt } = rangoMes(mesAnteriorRef)
  const inicio12Meses = new Date(hoy.getFullYear(), hoy.getMonth() - 11, 1)
  const hace45d = new Date(hoy.getTime() - 45 * 86400000)

  const [
    movMesActual, movMesAnterior, heatmapAgg, rangoAgg, rollupMensual,
    deudas, cuentasPorCobrar, costosFijos,
    productos, clientesAgg, clientesTodos,
    cxcEmitidasMes, ventasRecientesRaw,
  ] = await Promise.all([
    db.movimiento.findMany({
      where: { userId, fecha: { gte: inicioMes, lt: finMes } },
      include: { producto: { select: { nombre: true, costo: true, precio: true } }, cliente: { select: { nombre: true, apellido: true, metodoPago: true, createdAt: true } } },
    }),
    db.movimiento.findMany({
      where: { userId, fecha: { gte: inicioMesAnt, lt: finMesAnt } },
      include: { cliente: { select: { id: true } } },
    }),
    // Mapa de calor día×hora agregado en la base de datos — antes se traían
    // TODOS los movimientos de los últimos 12 meses (podían ser decenas de
    // miles en un negocio con harto volumen) solo para sumarlos en JS. Acá
    // la consulta nunca devuelve más de 7×24=168 filas.
    // "createdAt" se guarda en una columna `timestamp without time zone`
    // con el valor UTC "pelado" (así es como Prisma siempre lo escribe,
    // tenga o no la columna zona horaria) — un EXTRACT(HOUR) directo sobre
    // esa columna da la hora UTC, no la hora de Chile. Con Chile en
    // UTC-3/UTC-4, eso desplazaba TODAS las celdas del mapa de calor 3-4
    // horas (una venta de las 23:00 en Chile aparecía en el bloque de la
    // madrugada). El resto de la app nunca lee la hora cruda así — la
    // columna "Hora" de Movimientos usa
    // `new Date(createdAt).toLocaleTimeString(..., {timeZone: TZ_CHILE})`
    // (ver tabla-movimientos.tsx) — acá se hace el mismo ajuste en SQL:
    // "AT TIME ZONE 'UTC'" interpreta el valor guardado como UTC real
    // (timestamptz), y el segundo "AT TIME ZONE 'America/Santiago'" lo
    // convierte a la hora de pared en Chile.
    db.$queryRaw<{ dow: number; hora: number; monto: number; cantidad: number }[]>`
      SELECT
        EXTRACT(DOW FROM fecha)::int AS dow,
        EXTRACT(HOUR FROM ("createdAt" AT TIME ZONE 'UTC' AT TIME ZONE 'America/Santiago'))::int AS hora,
        SUM(monto)::float8 AS monto,
        COUNT(*)::int AS cantidad
      FROM "Movimiento"
      WHERE "userId" = ${userId}
        AND fecha >= ${inicio12Meses}
        AND fecha < ${finMes}
        AND tipo::text IN ('VENTA', 'INGRESO_EXTRA', 'DEVOLUCION')
      GROUP BY dow, hora
    `,
    // Rango real de datos usado para el mapa de calor (mismo filtro) — para
    // "semanasDeDatos" sin tener que traer cada fila.
    db.$queryRaw<{ min_fecha: Date | null; total: number }[]>`
      SELECT MIN(fecha) AS min_fecha, COUNT(*)::int AS total
      FROM "Movimiento"
      WHERE "userId" = ${userId}
        AND fecha >= ${inicio12Meses}
        AND fecha < ${finMes}
        AND tipo::text IN ('VENTA', 'INGRESO_EXTRA', 'DEVOLUCION')
    `,
    // Mismo motivo: el gráfico anual solo necesita un total por mes/tipo,
    // no cada movimiento individual.
    // SUM(monto - "montoNoOperativo"): para VENTA/INGRESO_EXTRA/DEVOLUCION
    // montoNoOperativo siempre es 0 (no-op), así que esto no les cambia
    // nada — solo descuenta de GASTO/COSTO_FIJO/RETIRO el capital de un
    // pago de deuda o un Retiro completo (ver comentario del campo en el
    // schema), igual que totalGastos/totalGastosAnt más abajo en esta
    // misma página.
    db.$queryRaw<{ anio: number; mes: number; tipo: string; total: number }[]>`
      SELECT
        EXTRACT(YEAR FROM fecha)::int AS anio,
        EXTRACT(MONTH FROM fecha)::int AS mes,
        tipo::text AS tipo,
        SUM(monto - "montoNoOperativo")::float8 AS total
      FROM "Movimiento"
      WHERE "userId" = ${userId}
        AND fecha >= ${inicio12Meses}
        AND fecha < ${finMes}
        AND tipo::text IN ('VENTA', 'GASTO', 'COSTO_FIJO', 'INGRESO_EXTRA', 'RETIRO', 'DEVOLUCION')
      GROUP BY anio, mes, tipo
    `,
    db.deuda.findMany({ where: { userId, pagada: false } }),
    db.cuentaPorCobrar.findMany({
      where: { userId, estado: { in: ["pendiente", "parcial", "vencida"] } },
      include: { cliente: { select: { nombre: true, apellido: true } } },
    }),
    db.costoFijoRecurrente.findMany({
      where: { userId, estado: "activo" },
      include: { generaciones: { where: { mes: hoy.getMonth() + 1, anio: hoy.getFullYear() } } },
    }),
    db.producto.findMany({ where: { userId, activo: true }, select: { id: true } }),
    db.movimiento.groupBy({
      by: ["clienteId"],
      // VENTA + INGRESO_EXTRA (no solo VENTA): "totalVentas" más abajo —el
      // denominador de "concentración top 3"— también suma los pagos de
      // cuentas por cobrar (INGRESO_EXTRA). Un cliente que compra fiado y
      // paga después no sumaba nada acá, aunque su pago sí engrosaba el
      // total del mes: subestimaba su aporte y la concentración real.
      where: { userId, tipo: { in: ["VENTA", "INGRESO_EXTRA"] }, clienteId: { not: null }, fecha: { gte: inicioMes, lt: finMes } },
      _sum: { monto: true },
      _count: true,
    }),
    // Tope defensivo — ver mismo comentario en /dashboard/clientes: protege
    // el caso extremo de una cartera de clientes muy grande, sin afectar a
    // ningún negocio real hoy.
    db.cliente.findMany({ where: { userId }, select: { id: true, nombre: true, apellido: true, createdAt: true }, orderBy: { createdAt: "desc" }, take: 3000 }),
    // Estas dos no dependen de ningún otro resultado de este batch — solo de
    // userId y fechas ya calculadas — así que entran al mismo Promise.all en
    // vez de esperar secuencialmente después de que termine el batch.
    db.cuentaPorCobrar.findMany({ where: { userId, fechaVenta: { gte: inicioMes, lt: finMes } }, select: { montoOriginal: true, saldoPendiente: true } }),
    db.movimiento.findMany({
      where: { userId, tipo: "VENTA", fecha: { gte: hace45d }, productoId: { not: null } },
      select: { productoId: true },
    }),
  ])

  // ── Base: mes actual ── gastosMes incluye RETIRO, igual que calcularMetricas
  // (usado por /dashboard/resumen) y que el rollup del gráfico anual de más
  // abajo en esta misma página — antes solo este cálculo lo excluía, así que
  // la utilidad/margen del resumen ejecutivo y el diagnóstico no coincidía
  // con la línea de "Resultado neto" del propio gráfico para el mes actual,
  // cualquier mes en que el dueño hiciera un retiro.
  const ventasMes = movMesActual.filter(m => m.tipo === "VENTA" || m.tipo === "INGRESO_EXTRA" || m.tipo === "DEVOLUCION")
  const gastosMes = movMesActual.filter(m => m.tipo === "GASTO" || m.tipo === "COSTO_FIJO" || m.tipo === "RETIRO")
  const totalVentas = ventasMes.reduce((a, m) => a + Number(m.monto), 0)
  // montoNoOperativo: capital de un pago de deuda o un Retiro completo —
  // plata real que salió de la caja, pero no es un gasto del negocio (ver
  // comentario del campo en el schema).
  const totalGastos = gastosMes.reduce((a, m) => a + Number(m.monto) - Number(m.montoNoOperativo ?? 0), 0)

  // ── Mes anterior ──
  const ventasMesAnt = movMesAnterior.filter(m => m.tipo === "VENTA" || m.tipo === "INGRESO_EXTRA" || m.tipo === "DEVOLUCION")
  const gastosMesAnt = movMesAnterior.filter(m => m.tipo === "GASTO" || m.tipo === "COSTO_FIJO" || m.tipo === "RETIRO")
  const totalVentasAnt = ventasMesAnt.reduce((a, m) => a + Number(m.monto), 0)
  const totalGastosAnt = gastosMesAnt.reduce((a, m) => a + Number(m.monto) - Number(m.montoNoOperativo ?? 0), 0)

  const pct = calcularVariacionPct

  // ── Cuentas por cobrar (para diagnóstico) ──
  const totalEmitidoMes = cxcEmitidasMes.reduce((a, c) => a + Number(c.montoOriginal), 0)
  const totalCobradoDeEmitidoMes = cxcEmitidasMes.reduce((a, c) => a + (Number(c.montoOriginal) - Number(c.saldoPendiente)), 0)
  const pctRecuperacionCxc = totalEmitidoMes > 0 ? Math.round((totalCobradoDeEmitidoMes / totalEmitidoMes) * 100) : null

  // ── Productos: rentabilidad — usa el snapshot financiero de la venta
  // (Movimiento.utilidad) cuando existe. Este ranking ya no se muestra como
  // sección propia — solo alimenta Diagnóstico, Oportunidades y Resumen.
  const ventasPorProducto: Record<string, { nombre: string; ingresos: number; margen: number; unidades: number }> = {}
  for (const m of ventasMes) {
    if (!m.productoId || !m.producto) continue
    const key = m.productoId
    if (!ventasPorProducto[key]) ventasPorProducto[key] = { nombre: m.producto.nombre, ingresos: 0, margen: 0, unidades: 0 }
    const monto = Number(m.monto)
    let utilidadVenta: number
    if (m.utilidad != null) {
      utilidadVenta = Number(m.utilidad)
    } else {
      // Venta histórica sin snapshot de utilidad: se estima con el precio/costo
      // ACTUAL del producto (vía financial-engine, no un cálculo propio) como
      // aproximación. Si el producto ya no tiene un precio válido no hay forma
      // confiable de estimarla — antes se asumía un margen fijo de 25%, lo que
      // podía mostrar una ganancia inventada; preferimos no contarla como
      // utilidad en vez de adivinar un número.
      const precio = Number(m.producto.precio ?? 0)
      const costo = Number(m.producto.costo ?? 0)
      const margenCalc = calcularMargenPorcentual(precio, costo)
      utilidadVenta = margenCalc ? (margenCalc.margen / 100) * monto : 0
    }
    ventasPorProducto[key].ingresos += monto
    ventasPorProducto[key].unidades += 1
    ventasPorProducto[key].margen += utilidadVenta
  }
  const productosRanking = Object.values(ventasPorProducto)
    .sort((a, b) => b.margen - a.margen)
    .slice(0, 6)
    .map(p => ({ ...p, margenPct: p.ingresos > 0 ? Math.round((p.margen / p.ingresos) * 100) : 0 }))

  const productoMasRentable = productosRanking[0]?.nombre ?? null
  const cogsEstimado = Object.values(ventasPorProducto).reduce((a, p) => a + (p.ingresos - p.margen), 0)

  const productoBajoMargenAltoVolumen = Object.values(ventasPorProducto)
    .filter(p => p.unidades >= 5 && p.ingresos > 0 && (p.margen / p.ingresos) < 0.2)
    .sort((a, b) => b.unidades - a.unidades)[0] ?? null

  const ventadosRecientes = new Set(ventasRecientesRaw.map(m => m.productoId))
  const productosSinMovimiento = productos.filter(p => !ventadosRecientes.has(p.id))

  // ── Clientes: usados solo para el Resumen ejecutivo — el ranking completo
  // ahora se muestra en el propio módulo Clientes, no duplicado acá ──
  const clientesInfoMap = new Map<string, { id: string; nombre: string; apellido: string | null }>(
    clientesTodos.map(c => [c.id, c])
  )
  const clientesAggOrdenado = [...clientesAgg].sort((a, b) => Number(b._sum.monto ?? 0) - Number(a._sum.monto ?? 0))
  const clienteTopAgg = clientesAggOrdenado[0] ?? null
  const clienteTop = clienteTopAgg?.clienteId ? (() => {
    const info = clientesInfoMap.get(clienteTopAgg.clienteId!)
    return info ? { nombre: `${info.nombre} ${info.apellido ?? ""}`.trim(), monto: Number(clienteTopAgg._sum.monto ?? 0) } : null
  })() : null
  const concentracionTop3 = (() => {
    const top3 = clientesAggOrdenado.slice(0, 3)
    const suma = top3.reduce((a, c) => a + Number(c._sum.monto ?? 0), 0)
    return totalVentas > 0 ? Math.round((suma / totalVentas) * 100) : 0
  })()

  // ── Día/hora de mayor venta (diagnóstico) y mapa de calor semanal —
  // sobre 12 meses de datos (heatmapAgg, agregado en la DB), no solo el mes actual.
  // Con un solo mes, cada día de la semana tenía apenas 4-5 muestras —
  // suficiente para que una sola venta grande "inventara" un patrón falso.
  // Con 12 meses, cada día de la semana acumula ~48-52 muestras reales.
  const ventasPorDiaSemana: Record<number, number> = {}
  const heatmapMonto: number[][] = Array.from({ length: 7 }, () => Array(24).fill(0))
  const heatmapCantidad: number[][] = Array.from({ length: 7 }, () => Array(24).fill(0))
  for (const row of heatmapAgg) {
    heatmapMonto[row.dow][row.hora] += row.monto
    heatmapCantidad[row.dow][row.hora] += row.cantidad
    ventasPorDiaSemana[row.dow] = (ventasPorDiaSemana[row.dow] ?? 0) + row.monto
  }
  const diasOrdenados = Object.entries(ventasPorDiaSemana).sort((a, b) => b[1] - a[1])
  const mejorDia = diasOrdenados[0] ? DIAS_NOMBRE[Number(diasOrdenados[0][0])] : null
  // Semanas reales de datos usadas — para avisar con transparencia cuando
  // la muestra todavía es chica (negocio recién empezando en Nelyx).
  const rangoPatron = rangoAgg[0]
  const semanasDeDatos = rangoPatron && rangoPatron.total > 0 && rangoPatron.min_fecha
    ? Math.max(1, Math.round((finMes.getTime() - new Date(rangoPatron.min_fecha).getTime()) / (7 * 86400000)))
    : 0

  // ── Método de pago (aproximado por cliente registrado) ── usa el
  // metodoPago de cada VENTA (el real, cargado al momento de la venta), no
  // cliente.metodoPago — ese campo quedó obsoleto cuando el perfil del
  // cliente pasó a calcular el método de pago habitual solo desde su
  // historial (ver actualizarCliente): cada edición lo reseteaba a
  // "Efectivo" en silencio, así que este cálculo terminaba mostrando casi
  // siempre ~100% efectivo sin importar la realidad.
  const ventasConCliente = ventasMes.filter(m => m.tipo === "VENTA" && m.cliente)
  const montoEfectivo = ventasConCliente.filter(m => (m.metodoPago ?? "Efectivo") === "Efectivo").reduce((a, m) => a + Number(m.monto), 0)
  const pctEfectivo = ventasConCliente.length > 0 ? Math.round((montoEfectivo / ventasConCliente.reduce((a, m) => a + Number(m.monto), 0)) * 100) : null

  // ── Rentabilidad — ya no es sección propia, se resume en 1 línea del diagnóstico ──
  const utilidadEstimada = totalVentas - cogsEstimado - totalGastos
  const baseRent = totalVentas > 0 ? totalVentas : 1
  const margenPor100 = Math.round((utilidadEstimada / baseRent) * 100)

  // ══════════════════════════════════════════
  // DIAGNÓSTICO DEL NEGOCIO
  // ══════════════════════════════════════════
  // Cada item lleva un href opcional al módulo real que lo explica — antes
  // el diagnóstico y las oportunidades eran texto suelto sin forma de ir a
  // revisar el dato de origen (el producto, el cliente, la cuenta).
  // Diagnóstico = hechos (sin acción sugerida); Oportunidades = acciones
  // concretas. Antes se mezclaban: "concentración de clientes" y "% en
  // efectivo" vivían en Oportunidades sin ninguna acción adjunta, diluyendo
  // las que sí la tienen — se movieron para acá. "Mejor/peor día" se quitó
  // directamente: es el mismo dato que ya se ve, más completo, en el mapa
  // de calor de abajo. El margen/utilidad del mes (antes repetido acá Y en
  // el resumen ejecutivo) ahora se dice una sola vez, en el resumen ejecutivo.
  type ItemReporte = { texto: string; href?: string; label?: string }
  const diagnostico: ItemReporte[] = []
  if (pct(totalGastos, totalGastosAnt) > pct(totalVentas, totalVentasAnt) && totalGastosAnt > 0) {
    diagnostico.push({ texto: `Tus gastos crecieron más rápido (${pct(totalGastos, totalGastosAnt)}%) que tus ventas (${pct(totalVentas, totalVentasAnt)}%).`, href: "/dashboard/movimientos", label: "Ver movimientos" })
  }
  if (pctRecuperacionCxc !== null) {
    diagnostico.push({ texto: `Este mes recuperaste el ${pctRecuperacionCxc}% de las cuentas por cobrar que emitiste.`, href: "/dashboard/cuentas-cobrar", label: "Ver cuentas por cobrar" })
  }
  if (concentracionTop3 > 0) {
    diagnostico.push({ texto: `Tus 3 clientes más frecuentes representan el ${concentracionTop3}% de tus ingresos este mes.`, href: "/dashboard/clientes", label: "Ver clientes" })
  }
  if (pctEfectivo !== null) {
    diagnostico.push({ texto: `Aproximadamente el ${pctEfectivo}% de tus ventas (por clientes registrados) son en efectivo.` })
  }
  // Un diagnóstico vacío ya no significa "falta historial" — puede que
  // simplemente no haya nada atípico que reportar este período.
  if (diagnostico.length === 0) diagnostico.push({ texto: "Sin novedades particulares este período." })

  // ══════════════════════════════════════════
  // OPORTUNIDADES DETECTADAS — solo ítems con una acción concreta sugerida.
  // ══════════════════════════════════════════
  const oportunidades: ItemReporte[] = []
  if (productosRanking.length >= 1) {
    const top3 = productosRanking.slice(0, 3).map(p => p.nombre).join(", ")
    oportunidades.push({ texto: `Puedes aumentar tu utilidad subiendo ~5% el precio de tus productos con mejor margen: ${top3}.`, href: "/dashboard/productos", label: "Ver productos" })
  }
  if (productoBajoMargenAltoVolumen) {
    oportunidades.push({ texto: `"${productoBajoMargenAltoVolumen.nombre}" se vende mucho pero tiene margen bajo — revisa su precio o su costo.`, href: "/dashboard/productos", label: "Ver productos" })
  }
  if (mejorDia) oportunidades.push({ texto: `Los ${mejorDia}s son tu mejor día para vender — considera promociones o mayor stock ese día.` })
  if (productosSinMovimiento.length > 0) {
    oportunidades.push({ texto: `${productosSinMovimiento.length} producto${productosSinMovimiento.length > 1 ? "s" : ""} sin ventas hace más de 45 días — evalúa una promoción o descontinuarlos.`, href: "/dashboard/productos", label: "Ver productos" })
  }
  if (oportunidades.length === 0) oportunidades.push({ texto: "Sigue registrando movimientos para que aparezcan oportunidades personalizadas." })

  // ══════════════════════════════════════════
  // GRÁFICO GRANDE — últimos 12 meses, totales por mes/tipo (rollupMensual,
  // agregado en la DB en vez de traer cada movimiento individual)
  // ══════════════════════════════════════════
  const mesesMap: Record<string, { ingresos: number; gastos: number; costosFijos: number }> = {}
  for (let i = 0; i < 12; i++) {
    const d = new Date(hoy.getFullYear(), hoy.getMonth() - 11 + i, 1)
    mesesMap[`${d.getFullYear()}-${d.getMonth()}`] = { ingresos: 0, gastos: 0, costosFijos: 0 }
  }
  for (const row of rollupMensual) {
    // EXTRACT(MONTH) de Postgres es 1-12; las llaves de mesesMap usan
    // getMonth() (0-11) — de ahí el -1.
    const key = `${row.anio}-${row.mes - 1}`
    if (!mesesMap[key]) continue
    if (row.tipo === "VENTA" || row.tipo === "INGRESO_EXTRA" || row.tipo === "DEVOLUCION") mesesMap[key].ingresos += row.total
    else if (row.tipo === "COSTO_FIJO") mesesMap[key].costosFijos += row.total
    else mesesMap[key].gastos += row.total // GASTO + RETIRO
  }
  const graficoAnual = Object.entries(mesesMap).map(([key, v]) => {
    const [y, mIdx] = key.split("-").map(Number)
    const gastosTotal = v.gastos + v.costosFijos
    return {
      mes: MESES_CORTO[mIdx], anio: y,
      ingresos: Math.round(v.ingresos), gastos: Math.round(v.gastos), costosFijos: Math.round(v.costosFijos),
      neto: Math.round(v.ingresos - gastosTotal),
    }
  })

  // ══════════════════════════════════════════
  // RESUMEN EJECUTIVO
  // ══════════════════════════════════════════
  const pctVentas = pct(totalVentas, totalVentasAnt)
  const pctGastos = pct(totalGastos, totalGastosAnt)
  const partes: string[] = []
  partes.push(`Durante este período el negocio ${pctVentas >= 0 ? `aumentó sus ventas un ${pctVentas}%` : `disminuyó sus ventas un ${Math.abs(pctVentas)}%`}${totalGastosAnt > 0 ? `, mientras los gastos ${pctGastos >= 0 ? `crecieron un ${pctGastos}%` : `bajaron un ${Math.abs(pctGastos)}%`}` : ""}.`)
  // Único lugar donde se dice la utilidad/margen del mes — antes se repetía
  // (con otras palabras) en Diagnóstico. El signo y el monto salen de
  // margenPor100 (que ya descuenta el costo de los productos vendidos, no
  // solo gastos registrados) — antes esta frase decidía "positiva/negativa"
  // mirando utilidadNeta (sin descontar costo de productos) pero mostraba
  // el % de margenPor100 con Math.abs(), así que un margen realmente
  // negativo (una vez descontado el costo real de lo vendido) podía
  // mostrarse como un % positivo.
  partes.push(totalVentas === 0
    ? "Todavía no registras ventas este período — en cuanto registres movimientos, verás aquí tu margen real."
    : margenPor100 >= 0
      ? `La utilidad se mantiene positiva — por cada $100 que vendes, te quedan $${margenPor100} después de costos y gastos.`
      : `La utilidad fue negativa este período — por cada $100 que vendes, pierdes $${Math.abs(margenPor100)} una vez descontado el costo de los productos vendidos y los gastos.`)
  if (productoMasRentable) partes.push(`El producto con mayor margen fue ${productoMasRentable}.`)
  if (clienteTop) partes.push(`El cliente más valioso fue ${clienteTop.nombre}, con ${formatearMonto(clienteTop.monto)} en compras.`)
  // No se repite oportunidades[0] acá: ese mismo texto ya es el primer ítem
  // de la tarjeta "Oportunidades detectadas", justo debajo — antes aparecía
  // dos veces, palabra por palabra, en la misma pantalla.
  const resumenEjecutivo = partes.filter(Boolean).join(" ")

  function formatearMonto(n: number) { return `$${Math.round(n).toLocaleString("es-CL")}` }

  return (
    <ReportesClient
      data={{
        periodo: { inicio: inicioMes.toISOString(), fin: new Date(finMes.getTime() - 1).toISOString() },
        diagnostico,
        oportunidades,
        graficoAnual,
        heatmapMonto,
        heatmapCantidad,
        semanasDeDatos,
        resumenEjecutivo,
        negocio: session?.user?.negocio ?? session?.user?.name ?? "Tu negocio",
      }}
    />
  )
}
