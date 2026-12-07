import { describe, it, expect } from "vitest"
import { db } from "@/lib/db"
import { POST } from "@/app/api/webhooks/sumup/route"

async function crearUsuario() {
  return db.user.create({
    data: { nombre: "Negocio de prueba", email: `user-${Math.random()}@nelyx.cl`, password: "x", rol: "USER" },
  })
}

function webhook(token: string, payload: Record<string, unknown> | null) {
  return POST(new Request(`http://localhost/api/webhooks/sumup?t=${token}`, {
    method: "POST",
    body: payload === null ? "no es json" : JSON.stringify({ payload }),
  }))
}

describe("POST /api/webhooks/sumup", () => {
  it("sin token en la query, rechaza con 404", async () => {
    const res = await POST(new Request("http://localhost/api/webhooks/sumup", { method: "POST", body: "{}" }))
    expect(res.status).toBe(404)
  })

  it("token desconocido, rechaza con 404 y no toca nada", async () => {
    const res = await webhook("token-inventado", { client_transaction_id: "x", merchant_code: "M1", status: "successful" })
    expect(res.status).toBe(404)
  })

  it("client_transaction_id que no coincide con el cobro del token, rechaza con 404 (defensa en profundidad)", async () => {
    const user = await crearUsuario()
    const cobro = await db.cobroSumup.create({
      data: { userId: user.id, clientTransactionId: "ctx-real", webhookToken: "wt-1", merchantCode: "M1", estado: "pendiente" },
    })

    const res = await webhook("wt-1", { client_transaction_id: "ctx-otro", merchant_code: "M1", status: "successful" })
    expect(res.status).toBe(404)
    await expect(db.cobroSumup.findUniqueOrThrow({ where: { id: cobro.id } })).resolves.toMatchObject({ estado: "pendiente" })
  })

  it("merchant_code que no coincide, rechaza con 404", async () => {
    const user = await crearUsuario()
    const cobro = await db.cobroSumup.create({
      data: { userId: user.id, clientTransactionId: "ctx-real", webhookToken: "wt-2", merchantCode: "M1", estado: "pendiente" },
    })

    const res = await webhook("wt-2", { client_transaction_id: "ctx-real", merchant_code: "M-OTRO", status: "successful" })
    expect(res.status).toBe(404)
    await expect(db.cobroSumup.findUniqueOrThrow({ where: { id: cobro.id } })).resolves.toMatchObject({ estado: "pendiente" })
  })

  it("payload sin la forma esperada (sin status), rechaza con 400", async () => {
    const user = await crearUsuario()
    await db.cobroSumup.create({ data: { userId: user.id, clientTransactionId: "ctx-real", webhookToken: "wt-3", merchantCode: "M1", estado: "pendiente" } })

    const res = await webhook("wt-3", { client_transaction_id: "ctx-real", merchant_code: "M1" })
    expect(res.status).toBe(400)
  })

  it("status \"successful\" marca el cobro como aprobado", async () => {
    const user = await crearUsuario()
    const cobro = await db.cobroSumup.create({ data: { userId: user.id, clientTransactionId: "ctx-real", webhookToken: "wt-4", merchantCode: "M1", estado: "pendiente" } })

    const res = await webhook("wt-4", { client_transaction_id: "ctx-real", merchant_code: "M1", status: "successful" })
    expect(res.status).toBe(200)
    await expect(db.cobroSumup.findUniqueOrThrow({ where: { id: cobro.id } })).resolves.toMatchObject({ estado: "aprobado" })
  })

  it("status \"failed\" marca el cobro como rechazado", async () => {
    const user = await crearUsuario()
    const cobro = await db.cobroSumup.create({ data: { userId: user.id, clientTransactionId: "ctx-real", webhookToken: "wt-5", merchantCode: "M1", estado: "pendiente" } })

    const res = await webhook("wt-5", { client_transaction_id: "ctx-real", merchant_code: "M1", status: "failed" })
    expect(res.status).toBe(200)
    await expect(db.cobroSumup.findUniqueOrThrow({ where: { id: cobro.id } })).resolves.toMatchObject({ estado: "rechazado" })
  })

  it("una entrega repetida después de ya resuelto no lo vuelve a tocar (idempotente)", async () => {
    const user = await crearUsuario()
    const cobro = await db.cobroSumup.create({ data: { userId: user.id, clientTransactionId: "ctx-real", webhookToken: "wt-6", merchantCode: "M1", estado: "pendiente" } })

    await webhook("wt-6", { client_transaction_id: "ctx-real", merchant_code: "M1", status: "successful" })
    // SumUp reintrega la MISMA notificación (normal en webhooks) — y acá,
    // a propósito, una conflictiva ("failed") para probar que ninguna
    // entrega tardía puede flipear un cobro ya resuelto.
    const res = await webhook("wt-6", { client_transaction_id: "ctx-real", merchant_code: "M1", status: "failed" })

    expect(res.status).toBe(200) // nunca error — ver el comentario del handler
    await expect(db.cobroSumup.findUniqueOrThrow({ where: { id: cobro.id } })).resolves.toMatchObject({ estado: "aprobado" })
  })

  // Regresión puntual del fix de la condición de carrera: antes, "¿sigue
  // pendiente?" y "escribir el estado nuevo" eran dos pasos separados
  // (un if, después un update() sin condición). Si una entrega A leía
  // "pendiente" pero quedaba un poco más lenta en llegar a escribir, y
  // mientras tanto una entrega B terminaba de resolver el cobro entero,
  // el update() de A igual se aplicaba sin volver a chequear nada —
  // pisando el resultado ya definitivo de B. Se fuerza ese orden exacto acá
  // (A lee, queda pausada; B corre y resuelve completo; recién ahí A
  // continúa) en vez de confiar en que dos Promise.all lleguen a solaparse
  // por casualidad.
  it("una entrega que leyó \"pendiente\" ANTES de que otra ya resolviera el cobro no puede pisar ese resultado al escribir después", async () => {
    const user = await crearUsuario()
    const cobro = await db.cobroSumup.create({ data: { userId: user.id, clientTransactionId: "ctx-race", webhookToken: "wt-race", merchantCode: "M1", estado: "pendiente" } })

    let continuarA: () => void
    const pausaDeA = new Promise<void>(resolve => { continuarA = resolve })
    // Reemplazo directo del método (no vi.spyOn/mockRestore): db es el
    // singleton real compartido por TODA la suite (lib/db.ts), y
    // vi.spyOn(...).mockRestore() sobre un método de un model delegate de
    // Prisma dejó rota la referencia para el resto de los tests del
    // archivo (comprobado: "findUnique is not a function" en el siguiente
    // test). Guardar la función original y reasignarla a mano en el
    // finally es más verboso pero no toca nada de la maquinaria interna
    // de vi contra un objeto que Prisma arma de una forma que no espera.
    const lecturaOriginal = db.cobroSumup.findUnique.bind(db.cobroSumup)
    let primeraLectura = true
    ;(db.cobroSumup as { findUnique: typeof db.cobroSumup.findUnique }).findUnique = (async (args: Parameters<typeof lecturaOriginal>[0]) => {
      const esA = primeraLectura
      primeraLectura = false
      const resultado = await lecturaOriginal(args)
      if (esA) await pausaDeA
      return resultado
    }) as typeof db.cobroSumup.findUnique

    try {
      const promesaA = webhook("wt-race", { client_transaction_id: "ctx-race", merchant_code: "M1", status: "successful" })
      // B corre y termina de resolver el cobro COMPLETO como "rechazado"
      // mientras A sigue pausada justo después de su propia lectura.
      const resB = await webhook("wt-race", { client_transaction_id: "ctx-race", merchant_code: "M1", status: "failed" })
      expect(resB.status).toBe(200)

      continuarA!()
      const resA = await promesaA
      expect(resA.status).toBe(200)
    } finally {
      db.cobroSumup.findUnique = lecturaOriginal
    }

    // B ya había resuelto el cobro cuando A recién llega a escribir — con
    // el fix (el "pendiente" va en el WHERE del update), la escritura de A
    // no encuentra nada que actualizar y el resultado de B queda intacto.
    await expect(db.cobroSumup.findUniqueOrThrow({ where: { id: cobro.id } })).resolves.toMatchObject({ estado: "rechazado" })
  })

  it("dos entregas simultáneas de verdad (Promise.all) nunca dejan el cobro en un estado inválido", async () => {
    const user = await crearUsuario()
    const cobro = await db.cobroSumup.create({ data: { userId: user.id, clientTransactionId: "ctx-par", webhookToken: "wt-par", merchantCode: "M1", estado: "pendiente" } })

    const [resA, resB] = await Promise.all([
      webhook("wt-par", { client_transaction_id: "ctx-par", merchant_code: "M1", status: "successful" }),
      webhook("wt-par", { client_transaction_id: "ctx-par", merchant_code: "M1", status: "failed" }),
    ])

    expect(resA.status).toBe(200)
    expect(resB.status).toBe(200)
    const final = await db.cobroSumup.findUniqueOrThrow({ where: { id: cobro.id } })
    expect(["aprobado", "rechazado"]).toContain(final.estado)
  })
})
