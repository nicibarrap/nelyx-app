// Métricas agregadas del panel admin de Clientes NELYX — separado de
// app/admin/clientes/page.tsx para poder probarlo sin levantar el server
// component completo.
type ClienteParaMetricas = {
  estado: string
  esPrueba: boolean
  precioPlan: number
  planMeses: number
  cobroPendiente: { monto: number } | null
}

export function calcularMetricasClientes(clientes: ClienteParaMetricas[]) {
  const activos = clientes.filter(c => c.estado === "al_dia").length
  const enPrueba = clientes.filter(c => c.estado === "prueba_gratuita").length
  const proximosVencer = clientes.filter(c => c.estado === "proximo_vencer").length
  const pendientes = clientes.filter(c => c.estado === "pendiente")
  const vencidos = clientes.filter(c => c.estado === "vencido")
  const suspendidos = clientes.filter(c => c.estado === "suspendido").length
  const cancelados = clientes.filter(c => c.estado === "cancelado").length

  // MRR normalizado a valor mensual según duración del plan — excluye
  // cuentas de prueba para no tergiversar el dinero real que se visualiza.
  const mrr = clientes
    .filter(c => !c.esPrueba && ["al_dia", "proximo_vencer", "pendiente", "vencido"].includes(c.estado))
    .reduce((acc, c) => acc + c.precioPlan / c.planMeses, 0)

  const pagosPendientes = [...pendientes, ...vencidos]
  const montoPendiente = pagosPendientes
    .filter(c => !c.esPrueba)
    .reduce((a, c) => a + (c.cobroPendiente?.monto ?? 0), 0)

  const baseRenovacion = activos + proximosVencer + vencidos.length
  const tasaRenovacion = baseRenovacion > 0 ? Math.round(((activos + proximosVencer) / baseRenovacion) * 100) : 100

  return {
    activos, enPrueba, proximosVencer, pendientes: pendientes.length, vencidos: vencidos.length,
    suspendidos, cancelados, mrr, pagosPendientes: pagosPendientes.length, montoPendiente, tasaRenovacion,
    total: clientes.length,
  }
}

// ── Antigüedad de la mora (Fase 3) ────────────────────────────────────
// Categoriza cuánto hace que un cliente vencido no paga — útil para
// priorizar cobranza cuando la cartera crece (con pocos clientes, casi
// siempre va a caer todo en el primer balde, y está bien así).
export type BucketAntiguedad = "1-30" | "31-60" | "61+"

export function bucketAntiguedad(diasAtraso: number): BucketAntiguedad {
  if (diasAtraso <= 30) return "1-30"
  if (diasAtraso <= 60) return "31-60"
  return "61+"
}

type ClienteVencidoParaAntiguedad = { diasAtraso: number; monto: number }

export function calcularAntiguedadVencidos(clientesVencidos: ClienteVencidoParaAntiguedad[]) {
  const buckets: Record<BucketAntiguedad, { cantidad: number; monto: number }> = {
    "1-30": { cantidad: 0, monto: 0 },
    "31-60": { cantidad: 0, monto: 0 },
    "61+": { cantidad: 0, monto: 0 },
  }
  for (const c of clientesVencidos) {
    const b = bucketAntiguedad(c.diasAtraso)
    buckets[b].cantidad += 1
    buckets[b].monto += c.monto
  }
  return buckets
}

type ClienteParaOrden = {
  estado: string
  cobroPendiente: { pagoPendienteRevision: unknown } | null
}

// Orden por urgencia en vez de por fecha de alta: lo que necesita acción del
// admin queda arriba, sin importar cuándo se dio de alta el cliente.
export function prioridadUrgenciaCliente(c: ClienteParaOrden): number {
  if (c.cobroPendiente?.pagoPendienteRevision) return 0
  if (c.estado === "vencido") return 1
  if (c.estado === "proximo_vencer") return 2
  if (c.estado === "pendiente") return 3
  if (c.estado === "prueba_gratuita" || c.estado === "al_dia") return 4
  return 5 // suspendido, cancelado
}
