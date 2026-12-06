import { describe, it, expect } from "vitest"
import { calcularMetricasClientes, prioridadUrgenciaCliente, bucketAntiguedad, calcularAntiguedadVencidos } from "@/lib/metricas-clientes"

function cliente(overrides: Partial<Parameters<typeof calcularMetricasClientes>[0][number]> = {}) {
  return {
    estado: "al_dia",
    esPrueba: false,
    precioPlan: 20000,
    planMeses: 1,
    cobroPendiente: null,
    ...overrides,
  }
}

describe("calcularMetricasClientes — cuentas de prueba no tergiversan el dinero", () => {
  it("el MRR suma solo clientes reales, no cuentas de prueba", () => {
    const m = calcularMetricasClientes([
      cliente({ precioPlan: 20000 }),
      cliente({ precioPlan: 10000, esPrueba: true }),
    ])
    expect(m.mrr).toBe(20000)
  })

  it("el monto pendiente excluye cobros pendientes/vencidos de cuentas de prueba", () => {
    const m = calcularMetricasClientes([
      cliente({ estado: "pendiente", cobroPendiente: { monto: 20000 } }),
      cliente({ estado: "vencido", cobroPendiente: { monto: 15000 }, esPrueba: true }),
    ])
    expect(m.montoPendiente).toBe(20000)
  })

  it("una cuenta de prueba sigue contando en los totales/counts por estado (sigue visible en el panel)", () => {
    const m = calcularMetricasClientes([
      cliente({ estado: "al_dia", esPrueba: true }),
      cliente({ estado: "al_dia" }),
    ])
    expect(m.activos).toBe(2)
    expect(m.total).toBe(2)
  })

  it("el MRR normaliza por la recurrencia del plan (ej. trimestral / 3)", () => {
    const m = calcularMetricasClientes([
      cliente({ precioPlan: 60000, planMeses: 3 }),
    ])
    expect(m.mrr).toBe(20000)
  })

  it("sin ninguna cuenta de prueba, el comportamiento es el mismo que antes", () => {
    const m = calcularMetricasClientes([
      cliente({ estado: "al_dia", precioPlan: 20000 }),
      cliente({ estado: "pendiente", precioPlan: 10000, cobroPendiente: { monto: 10000 } }),
      cliente({ estado: "vencido", precioPlan: 10000, cobroPendiente: { monto: 10000 } }),
    ])
    expect(m.mrr).toBe(40000)
    expect(m.montoPendiente).toBe(20000)
    expect(m.pagosPendientes).toBe(2)
  })
})

describe("prioridadUrgenciaCliente — ordena por lo que necesita acción del admin, no por fecha de alta", () => {
  it("un comprobante pendiente de revisar es siempre lo más urgente, incluso sobre un cliente vencido", () => {
    const conComprobante = { estado: "al_dia", cobroPendiente: { pagoPendienteRevision: { id: "p1" } } }
    const vencido = { estado: "vencido", cobroPendiente: null }
    expect(prioridadUrgenciaCliente(conComprobante)).toBeLessThan(prioridadUrgenciaCliente(vencido))
  })

  it("respeta el orden vencido > próximo a vencer > pendiente > al día/prueba > suspendido/cancelado", () => {
    const orden = ["vencido", "proximo_vencer", "pendiente", "al_dia", "prueba_gratuita", "suspendido", "cancelado"]
      .map(estado => prioridadUrgenciaCliente({ estado, cobroPendiente: null }))
    for (let i = 1; i < orden.length; i++) {
      expect(orden[i]).toBeGreaterThanOrEqual(orden[i - 1])
    }
    // al_dia y prueba_gratuita son igual de urgentes entre sí (ninguno
    // necesita acción), pero ambos por debajo de pendiente/vencido/próximo.
    expect(orden[3]).toBe(orden[4])
  })

  it("suspendido y cancelado quedan al final, por debajo de al día", () => {
    const alDia = prioridadUrgenciaCliente({ estado: "al_dia", cobroPendiente: null })
    const suspendido = prioridadUrgenciaCliente({ estado: "suspendido", cobroPendiente: null })
    const cancelado = prioridadUrgenciaCliente({ estado: "cancelado", cobroPendiente: null })
    expect(suspendido).toBeGreaterThan(alDia)
    expect(cancelado).toBeGreaterThan(alDia)
  })
})

describe("bucketAntiguedad — categoriza días de atraso", () => {
  it("1 a 30 días cae en el primer balde, en ambos extremos", () => {
    expect(bucketAntiguedad(1)).toBe("1-30")
    expect(bucketAntiguedad(30)).toBe("1-30")
  })
  it("31 a 60 días cae en el segundo balde", () => {
    expect(bucketAntiguedad(31)).toBe("31-60")
    expect(bucketAntiguedad(60)).toBe("31-60")
  })
  it("más de 60 días cae en el tercer balde, sin techo", () => {
    expect(bucketAntiguedad(61)).toBe("61+")
    expect(bucketAntiguedad(365)).toBe("61+")
  })
})

describe("calcularAntiguedadVencidos — agrupa cantidad y monto por balde", () => {
  it("agrupa correctamente clientes en distintos baldes", () => {
    const buckets = calcularAntiguedadVencidos([
      { diasAtraso: 5, monto: 10000 },
      { diasAtraso: 20, monto: 5000 },
      { diasAtraso: 45, monto: 20000 },
      { diasAtraso: 90, monto: 15000 },
      { diasAtraso: 100, monto: 15000 },
    ])
    expect(buckets["1-30"]).toEqual({ cantidad: 2, monto: 15000 })
    expect(buckets["31-60"]).toEqual({ cantidad: 1, monto: 20000 })
    expect(buckets["61+"]).toEqual({ cantidad: 2, monto: 30000 })
  })

  it("sin clientes vencidos, todos los baldes quedan en cero", () => {
    const buckets = calcularAntiguedadVencidos([])
    expect(buckets["1-30"]).toEqual({ cantidad: 0, monto: 0 })
    expect(buckets["31-60"]).toEqual({ cantidad: 0, monto: 0 })
    expect(buckets["61+"]).toEqual({ cantidad: 0, monto: 0 })
  })
})
