import { clsx, type ClassValue } from "clsx"
import { twMerge } from "tailwind-merge"
import { hoyEnChile, diasEntreChile } from "@/lib/timezone"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

export function formatCLP(monto: number): string {
  return new Intl.NumberFormat("es-CL", { style: "currency", currency: "CLP", minimumFractionDigits: 0 }).format(monto)
}

export function formatFecha(fecha: Date | string): string {
  return new Date(fecha).toLocaleDateString("es-CL", { day: "2-digit", month: "long", year: "numeric", timeZone: "UTC" })
}

export function formatFechaCorta(fecha: Date | string): string {
  return new Date(fecha).toLocaleDateString("es-CL", { day: "2-digit", month: "short", year: "numeric", timeZone: "UTC" })
}

// Normaliza nombres/descripciones guardados en MAYÚSCULA SOSTENIDA (común
// al tipear rápido desde el celular) a Capitalización de Título — solo
// cosmético, el dato guardado no se toca. Si el texto no es 100%
// mayúsculas (o no tiene letras), se deja intacto: así no se arruinan
// siglas o mayúsculas intencionales (ej. "iPhone 15 Pro", "USB-C").
export function capitalizarSiEsMayuscula(s: string): string {
  if (s === s.toLowerCase() || s !== s.toUpperCase()) return s
  return s.toLowerCase().replace(/(^|\s)\p{L}/gu, c => c.toUpperCase())
}

export const ETIQUETAS: Record<string, { label: string; emoji: string; color: string }> = {
  VENTA:         { label: "Venta",         emoji: "💰", color: "text-green-400 border-green-800 bg-green-950" },
  DEVOLUCION:    { label: "Devolución",    emoji: "↩️", color: "text-amber-400 border-amber-800 bg-amber-950" },
  GASTO:         { label: "Gasto",         emoji: "🛒", color: "text-red-400 border-red-800 bg-red-950" },
  COSTO_FIJO:    { label: "Costo Fijo",    emoji: "🏠", color: "text-orange-400 border-orange-800 bg-orange-950" },
  INGRESO_EXTRA: { label: "Ingreso Extra", emoji: "➕", color: "text-sky-400 border-sky-800 bg-sky-950" },
  RETIRO:        { label: "Retiro",        emoji: "👝", color: "text-purple-400 border-purple-800 bg-purple-950" },
}

export const TIPOS_DEUDA = ["Banco", "Proveedor", "Tarjeta de crédito", "Préstamo personal", "Mercadería", "Servicios", "Impuestos", "Otros"]

export type EstadoDeuda = "Pagada" | "Vencida" | "Próxima a vencer" | "Parcialmente pagada" | "Al día" | "Pendiente"

export function calcularEstadoDeuda(deuda: {
  pagada: boolean
  monto: any
  montoPagado: any
  montoTotal?: any
  fechaVence: Date | null | undefined
}): EstadoDeuda {
  if (deuda.pagada) return "Pagada"
  // hoyEnChile()/diasEntreChile() — un new Date() crudo compara la hora UTC
  // del servidor contra la fecha de vencimiento (guardada como día de
  // calendario), lo que marca deudas "Vencidas" antes de tiempo durante la
  // noche en Chile.
  const hoy = hoyEnChile()
  const montoPagado = Number(deuda.montoPagado)
  // El total real a cubrir es el que el usuario cargó desde su banco
  // (incluye interés/seguros/impuestos) si existe — comparar solo contra
  // el capital original marcaría la deuda "al día" antes de tiempo.
  const monto = Number(deuda.montoTotal ?? deuda.monto)
  if (deuda.fechaVence) {
    const vence = new Date(deuda.fechaVence)
    const diffDias = diasEntreChile(hoy, vence)
    if (diffDias < 0) return "Vencida"
    if (diffDias <= 7) return "Próxima a vencer"
  }
  if (montoPagado > 0 && montoPagado < monto) return "Parcialmente pagada"
  return "Al día"
}

export const ESTADO_CONFIG: Record<EstadoDeuda, { color: string; bg: string; border: string }> = {
  "Pagada":              { color: "text-green-400", bg: "bg-green-500/10", border: "border-green-500/20" },
  "Vencida":             { color: "text-red-400",   bg: "bg-red-500/10",   border: "border-red-500/20" },
  "Próxima a vencer":    { color: "text-orange-400",bg: "bg-orange-500/10",border: "border-orange-500/20" },
  "Parcialmente pagada": { color: "text-sky-400",   bg: "bg-sky-500/10",   border: "border-sky-500/20" },
  "Al día":              { color: "text-emerald-400",bg:"bg-emerald-500/10",border:"border-emerald-500/20" },
  "Pendiente":           { color: "text-zinc-400",  bg: "bg-zinc-500/10",  border: "border-zinc-500/20" },
}

/** Desglosa un pago de deuda en capital (devuelve algo que ya era tuyo, no
 * es gasto) e interés (el costo real de haber pedido el crédito, sí es
 * gasto). Proporcional al costo financiero total de la deuda — no fijo por
 * cuota — para que cualquier mezcla de pagos (regulares, uno más grande,
 * el último ajustado al saldo exacto) siempre sume exactamente el costo
 * financiero total al terminar de pagar, sin importar cuántos pagos fueron
 * ni de qué tamaño cada uno.
 *
 * Si la deuda no tiene "Total a pagar" cargado (campo opcional — el usuario
 * nunca confirmó que pagaría más que el capital), da $0 de interés: todo el
 * pago es capital, el comportamiento de siempre para quien no usa este
 * desglose. */
export function calcularDesglosePago(deuda: { monto: any; montoTotal?: any }, montoPago: number): { capital: number; interes: number } {
  const totalReal = Number(deuda.montoTotal ?? deuda.monto)
  const costoFinanciero = Math.max(0, totalReal - Number(deuda.monto))
  const proporcionInteres = totalReal > 0 ? costoFinanciero / totalReal : 0
  const interes = Math.round(montoPago * proporcionInteres)
  return { capital: montoPago - interes, interes }
}

// VENTA + INGRESO_EXTRA + DEVOLUCION — toda la plata que entra o sale de la
// caja por una venta o su reversión. DEVOLUCION se suma acá (su monto es el
// valor del producto devuelto, igual que una venta) a propósito: una
// devolución reduce Ingresos/Disponible/Utilidad igual que reduciría una
// venta que nunca hubiera pasado. No entra, en cambio, a "cantidad de
// ventas" (ver más abajo) — no es una venta nueva, es la reversión de otra.
const TIPOS_INGRESO = ["VENTA", "INGRESO_EXTRA", "DEVOLUCION"]

export function calcularMetricas(movimientos: any[], deudasPendientes: number) {
  const ingresos = movimientos.filter((m) => TIPOS_INGRESO.includes(m.tipo)).reduce((a,m) => a+Number(m.monto), 0)
  // montoNoOperativo: la parte de un gasto que no debería bajar la utilidad
  // aunque sí haya sido plata real que salió de la caja (capital de un pago
  // de deuda, o un Retiro completo) — ver comentario en el schema. 0 para
  // cualquier otro movimiento, así que no cambia nada para quien no usa esto.
  const gastos = movimientos.filter((m) => ["GASTO","COSTO_FIJO","RETIRO"].includes(m.tipo)).reduce((a,m) => a+Number(m.monto)-Number(m.montoNoOperativo ?? 0), 0)
  return {
    totalVentas: movimientos.filter((m) => m.tipo === "VENTA").reduce((a,m) => a+Number(m.monto), 0),
    totalIngresos: ingresos,
    totalGastos: gastos,
    utilidadNeta: ingresos - gastos,
    cantidadVentas: movimientos.filter((m) => m.tipo === "VENTA").length,
    deudasPendientes,
  }
}

/** Unidades reales vendidas de un producto, a partir de un groupBy de
 * Movimiento (VENTA) por productoId: _count._all, _count.cantidad (solo
 * cuenta filas con ese campo no-nulo) y _sum.cantidad. Las ventas de antes
 * de que existiera el campo "cantidad" (sin dato real) cuentan como 1
 * unidad cada una — el mismo criterio que usaba el conteo viejo (contar
 * filas), para no hacerlas desaparecer del total. Ver
 * app/dashboard/productos/page.tsx — antes vender 4 unidades en una sola
 * línea sumaba +1 al contador, no +4. */
export function unidadesVendidas(countAll: number, countConCantidad: number, sumaCantidad: number | null): number {
  const filasSinCantidad = countAll - countConCantidad
  return (sumaCantidad ?? 0) + filasSinCantidad
}

export function prepararGrafico(movimientos: any[], anio: number, mes: number) {
  const dias = new Date(anio, mes, 0).getDate()
  return Array.from({ length: dias }, (_, i) => {
    const d = movimientos.filter((m) => new Date(m.fecha).getDate() === i + 1)
    const ventas = d.filter((m) => TIPOS_INGRESO.includes(m.tipo)).reduce((a,m) => a+Number(m.monto), 0)
    const gastos = d.filter((m) => ["GASTO","COSTO_FIJO","RETIRO"].includes(m.tipo)).reduce((a,m) => a+Number(m.monto)-Number(m.montoNoOperativo ?? 0), 0)
    return {
      dia: String(i + 1).padStart(2, "0"),
      ventas,
      gastos,
      neto: ventas - gastos,
      movimientos: d.length,
    }
  })
}

const NOMBRES_MES = ["Enero","Febrero","Marzo","Abril","Mayo","Junio","Julio","Agosto","Septiembre","Octubre","Noviembre","Diciembre"]
const NOMBRES_MES_ABREV = ["Ene","Feb","Mar","Abr","May","Jun","Jul","Ago","Sep","Oct","Nov","Dic"]

/** Igual que prepararGrafico pero agregado por mes en vez de por día — misma
 * definición de ingresos/gastos, para que la vista Anual del gráfico use
 * exactamente la misma lógica financiera que la vista Mensual. Los 12 meses
 * siempre se incluyen (aunque estén en $0), a diferencia de la vista mensual. */
export function prepararGraficoAnual(movimientos: any[], anio: number) {
  return Array.from({ length: 12 }, (_, i) => {
    const d = movimientos.filter((m) => new Date(m.fecha).getMonth() === i)
    const ventas = d.filter((m) => TIPOS_INGRESO.includes(m.tipo)).reduce((a,m) => a+Number(m.monto), 0)
    const gastos = d.filter((m) => ["GASTO","COSTO_FIJO","RETIRO"].includes(m.tipo)).reduce((a,m) => a+Number(m.monto)-Number(m.montoNoOperativo ?? 0), 0)
    return {
      dia: NOMBRES_MES_ABREV[i],
      mesCompleto: NOMBRES_MES[i],
      mesIndex: i + 1,
      ventas,
      gastos,
      neto: ventas - gastos,
      movimientos: d.length,
    }
  })
}

/** Variación porcentual entre un valor actual y uno anterior — única fuente
 * de este cálculo en toda la plataforma (Resumen y Reportes lo comparten). */
export function calcularVariacionPct(actual: number, anterior: number): number {
  if (anterior === 0) return actual > 0 ? 100 : 0
  return Math.round(((actual - anterior) / Math.abs(anterior)) * 100)
}

/** Flujo acumulado día a día del mes, a partir de la misma serie que ya usa
 * el gráfico de Ingresos vs Gastos — no es una fuente de datos distinta,
 * solo una vista acumulada de la misma información. */
export function calcularFlujoAcumulado(datosGrafico: { dia: string; ventas: number; gastos: number }[]) {
  let acumulado = 0, ingresosAcum = 0, gastosAcum = 0
  return datosGrafico.map(d => {
    ingresosAcum += d.ventas
    gastosAcum += d.gastos
    const anterior = acumulado
    acumulado += d.ventas - d.gastos
    return { dia: d.dia, acumulado, ingresosAcum, gastosAcum, variacion: acumulado - anterior }
  })
}

/** Format a number as CLP while typing (e.g. 40000 → "40.000") */
export function formatMoneyInput(value: string | number): string {
  const num = typeof value === "string" ? value.replace(/\D/g, "") : String(Math.round(Number(value)))
  if (!num) return ""
  return Number(num).toLocaleString("es-CL")
}

/** Parse a formatted money string back to number */
export function parseMoney(formatted: string): number {
  return Number(formatted.replace(/\./g, "").replace(/,/g, "").replace(/[^0-9]/g, "")) || 0
}
