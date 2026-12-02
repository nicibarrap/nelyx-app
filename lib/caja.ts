// Arqueo de caja — lógica pura (sin DB) para poder testearla sin levantar
// Postgres. caja-acciones.ts hace las consultas y le pasa acá solo lo que
// necesita calcular.

// Mismo valor que usan los selectores de método de pago ya existentes
// (ventas, cuentas por cobrar) — "la plata está físicamente en la caja".
// Cualquier otro método (Tarjeta, Transferencia, Débito, Crédito, Cheque,
// Pendiente/crédito, etc.) no pasa por la caja física y no participa de
// este cálculo.
export const METODO_PAGO_EFECTIVO = "Efectivo"

// Mismos grupos que ya usa lib/utils.ts (calcularMetricas) para
// Ingresos/Disponible — DEVOLUCION ya viene con monto negativo (ver
// comentario en acciones.ts → registrarCambioProducto), así que sumar sus
// montos sin más resta exactamente lo que la venta original había sumado.
const TIPOS_INGRESO_CAJA = ["VENTA", "INGRESO_EXTRA", "DEVOLUCION"]
const TIPOS_EGRESO_CAJA = ["GASTO", "COSTO_FIJO", "RETIRO"]

export interface MovimientoParaCaja { tipo: string; monto: number }

/** Cuánto efectivo debería haber en la caja ahora: lo que había al abrirla,
 * más lo que entró y salió en efectivo desde entonces. Los movimientos que
 * se pasan ya deben venir filtrados por metodoPago === "Efectivo" y por el
 * rango de tiempo del turno (eso lo hace caja-acciones.ts, no esta
 * función) — no se filtra nada acá adentro. */
export function calcularMontoEsperado(montoApertura: number, movimientosEfectivo: MovimientoParaCaja[]): number {
  let neto = 0
  for (const m of movimientosEfectivo) {
    if (TIPOS_INGRESO_CAJA.includes(m.tipo)) neto += m.monto
    else if (TIPOS_EGRESO_CAJA.includes(m.tipo)) neto -= m.monto
  }
  return montoApertura + neto
}

/** contado - esperado: positivo = sobró plata, negativo = faltó. */
export function calcularDiferencia(montoContado: number, montoEsperado: number): number {
  return montoContado - montoEsperado
}

export interface MovimientoConMetodo extends MovimientoParaCaja { metodoPago: string | null }
export interface VentaPorMetodo { metodo: string; monto: number }

/** Qué nombre proponer al abrir una caja nueva, para no obligar a
 * escribirlo siempre a mano (ver CierreCaja.nombre en el schema). En
 * orden:
 *  1. El último nombre que ESTE MISMO operador (dueño o empleado puntual)
 *     le puso a alguna caja suya anterior — lo más probable es que repita
 *     el mismo rótulo turno tras turno (ej. siempre "Mostrador").
 *  2. Si nunca le puso nombre a ninguna, "Caja N": el próximo número libre
 *     después del más alto entre las demás cajas abiertas ahora mismo (si
 *     ninguna sigue el patrón "Caja N", simplemente la cantidad de otras
 *     abiertas + 1) — así, en una feria con varios puestos, cada uno
 *     abriendo la suya ve un número distinto sin tener que coordinarse. */
export function sugerirNombreCaja(ultimoNombreDelOperador: string | null, nombresOtrasAbiertas: (string | null)[]): string {
  if (ultimoNombreDelOperador) return ultimoNombreDelOperador
  const numeros = nombresOtrasAbiertas
    .map(n => n?.match(/^Caja (\d+)$/i)?.[1])
    .filter((n): n is string => !!n)
    .map(Number)
  const siguiente = numeros.length > 0 ? Math.max(...numeros) + 1 : nombresOtrasAbiertas.length + 1
  return `Caja ${siguiente}`
}

/** Lo vendido durante el turno, agrupado por método de pago — a diferencia
 * de calcularMontoEsperado, acá entra CUALQUIER método (tarjeta,
 * transferencia, etc.), no solo efectivo: es puramente informativo, para
 * que quien cierra la caja vea el total del turno completo, no solo la
 * parte que tiene que contar a mano. Una venta "pendiente" (a crédito) no
 * genera Movimiento hasta que se cobra, así que no puede aparecer acá
 * mientras siga sin pagarse — eso vive en Cuentas por Cobrar, no acá. */
export function agruparVentasPorMetodo(movimientos: MovimientoConMetodo[]): VentaPorMetodo[] {
  const porMetodo = new Map<string, number>()
  for (const m of movimientos) {
    if (!TIPOS_INGRESO_CAJA.includes(m.tipo)) continue
    // Movimientos de antes de que este campo existiera (o alguno que se
    // escape de los caminos que ya lo completan) pueden venir sin método —
    // se agrupan aparte en vez de desaparecer del total.
    const metodo = m.metodoPago || "Sin especificar"
    porMetodo.set(metodo, (porMetodo.get(metodo) ?? 0) + m.monto)
  }
  return Array.from(porMetodo.entries())
    .map(([metodo, monto]) => ({ metodo, monto }))
    .sort((a, b) => b.monto - a.monto)
}

/** Texto legible de una sola línea — lo que queda guardado en
 * CierreCaja.ventasPorMetodoResumen/gastosPorMetodoResumen al cerrar (ver
 * comentario de esos campos en el schema). formatearMonto se pasa desde
 * afuera para no acoplar esta lógica pura a formatCLP (que vive en
 * lib/utils.ts). Misma forma para ventas y gastos, así que sirve para
 * ambas listas. */
export function formatearVentasPorMetodo(items: VentaPorMetodo[], formatearMonto: (monto: number) => string): string {
  if (items.length === 0) return ""
  return items.map(v => `${v.metodo} ${formatearMonto(v.monto)}`).join(" · ")
}

/** Lo gastado durante el turno (GASTO + COSTO_FIJO + RETIRO), agrupado por
 * método de pago — misma idea que agruparVentasPorMetodo pero para el lado
 * de los egresos: entra CUALQUIER método, no solo efectivo, es puramente
 * informativo (el cuadre de arriba ya lo descuenta solo si fue en
 * efectivo). Existe para que quien cierra la caja pueda VER que un costo
 * fijo/gasto/retiro pagado en efectivo sí quedó contado, en vez de tener
 * que confiar a ciegas en que el número de "esperado" ya lo restó. */
export function agruparGastosPorMetodo(movimientos: MovimientoConMetodo[]): VentaPorMetodo[] {
  const porMetodo = new Map<string, number>()
  for (const m of movimientos) {
    if (!TIPOS_EGRESO_CAJA.includes(m.tipo)) continue
    const metodo = m.metodoPago || "Sin especificar"
    porMetodo.set(metodo, (porMetodo.get(metodo) ?? 0) + m.monto)
  }
  return Array.from(porMetodo.entries())
    .map(([metodo, monto]) => ({ metodo, monto }))
    .sort((a, b) => b.monto - a.monto)
}
