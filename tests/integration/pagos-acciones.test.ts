import { describe, it, expect, vi } from "vitest"
import { db } from "@/lib/db"
import {
  obtenerConexionesPago, conectarMercadoPago, conectarTuu, conectarSumup, conectarTransbank, conectarBciPagos,
  desconectarPago, iniciarCobroMaquina, consultarCobroMaquina, iniciarCobroBciPagos, listarTerminalesParaConectar,
} from "@/app/actions/pagos-acciones"
import { cifrarToken, descifrarToken } from "@/lib/crypto-pagos"

// Clave de prueba — nunca usada fuera de este proceso de test. Sin esto,
// cifrarToken/descifrarToken (lib/crypto-pagos.ts) tiran "Falta configurar
// PAGOS_ENCRYPTION_KEY" apenas se las llama, y pagos-acciones.ts las usa en
// casi todas sus Server Actions. Asignación a nivel de módulo: corre antes
// que cualquier test, sin tocar vitest.config.ts ni el workflow de CI.
process.env.PAGOS_ENCRYPTION_KEY = "9Dd58uRtW2IpBJzgyhwIvlqR4i8VeKu5SmeR6nGojRU="

// Mismos stubs que empleados-permisos.test.ts.
let sesionActual: { user: { id: string; esEmpleado?: boolean; name: string; modulosPermitidos?: string[] | null; empleadoId?: string } } | null = null
vi.mock("@/lib/auth", () => ({ auth: vi.fn(() => Promise.resolve(sesionActual)) }))
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }))

// Los 4 proveedores que pegan a una API externa se mockean completos — estos
// tests cubren la lógica de pagos-acciones.ts (permisos, aislamiento por
// usuario, cifrado en reposo, prioridad entre proveedores), no los adapters
// en sí (tienen su propio alcance, y pegarle de verdad a Mercado
// Pago/SumUp/TUU/BCI Pagos en cada corrida de CI sería lento, frágil, y
// gastaría cupo real de esas cuentas).
vi.mock("@/lib/pagos/mercadopago", () => ({
  listarTerminalesMercadoPago: vi.fn(),
  crearOrdenMercadoPago: vi.fn(),
  consultarOrdenMercadoPago: vi.fn(),
}))
vi.mock("@/lib/pagos/tuu", () => ({
  validarApiKeyTuu: vi.fn(),
  crearSolicitudPagoTuu: vi.fn(),
  consultarSolicitudPagoTuu: vi.fn(),
}))
vi.mock("@/lib/pagos/sumup", () => ({
  listarLectoresSumup: vi.fn(),
  crearCobroSumup: vi.fn(),
}))
vi.mock("@/lib/pagos/bcipagos", () => ({
  vincularTerminalBciPagos: vi.fn(),
  cobrarBciPagos: vi.fn(),
}))

import { listarTerminalesMercadoPago, crearOrdenMercadoPago, consultarOrdenMercadoPago } from "@/lib/pagos/mercadopago"
import { crearSolicitudPagoTuu } from "@/lib/pagos/tuu"
import { crearCobroSumup } from "@/lib/pagos/sumup"
import { vincularTerminalBciPagos, cobrarBciPagos } from "@/lib/pagos/bcipagos"

async function crearUsuario() {
  const user = await db.user.create({
    data: { nombre: "Negocio de prueba", email: `user-${Math.random()}@nelyx.cl`, password: "x", rol: "USER" },
  })
  sesionActual = { user: { id: user.id, esEmpleado: false, name: user.nombre, modulosPermitidos: null } }
  return user
}

async function otroUsuario() {
  return db.user.create({
    data: { nombre: "Otro negocio", email: `user-${Math.random()}@nelyx.cl`, password: "x", rol: "USER" },
  })
}

// Mismo patrón que empleados-permisos.test.ts: id = la cuenta dueña,
// modulosPermitidos = lo que el dueño le habilitó a ese empleado.
async function comoEmpleado(duenoId: string, nombre: string, modulosPermitidos: string[]) {
  const empleado = await db.user.create({
    data: { nombre, email: `empleado-${Math.random()}@nelyx.local`, password: "x", cuentaPrincipalId: duenoId, pin: "x", modulosPermitidos, activo: true },
  })
  sesionActual = { user: { id: duenoId, esEmpleado: true, name: nombre, modulosPermitidos, empleadoId: empleado.id } }
}

describe("obtenerConexionesPago", () => {
  it("solo devuelve las conexiones del usuario de la sesión, nunca las de otra cuenta", async () => {
    const userA = await crearUsuario()
    await db.conexionPago.create({ data: { userId: userA.id, proveedor: "mercadopago", accessToken: "x", terminalId: "T1", activo: true } })
    const userB = await otroUsuario()
    await db.conexionPago.create({ data: { userId: userB.id, proveedor: "sumup", accessToken: "y", terminalId: "T2", activo: true } })

    const conexiones = await obtenerConexionesPago()
    expect(conexiones).toHaveLength(1)
    expect(conexiones[0].proveedor).toBe("mercadopago")
  })

  it("nunca incluye el accessToken cifrado en lo que le llega a la UI", async () => {
    const user = await crearUsuario()
    await db.conexionPago.create({ data: { userId: user.id, proveedor: "mercadopago", accessToken: "super-secreto-cifrado", terminalId: "T1", activo: true } })

    const [conexion] = await obtenerConexionesPago()
    expect(conexion).not.toHaveProperty("accessToken")
  })
})

describe("conectar* — exigen el módulo \"configuracion\" habilitado para escritura", () => {
  it("conectarMercadoPago rechaza a un empleado sin el módulo configuracion", async () => {
    const dueno = await crearUsuario()
    await comoEmpleado(dueno.id, "Ana", ["venta"]) // "configuracion" nunca se le habilitó

    const resultado = await conectarMercadoPago("AT-123", "T1")
    expect(resultado).toEqual({ ok: false, error: "No tienes acceso a este módulo" })
    await expect(db.conexionPago.findFirst({ where: { userId: dueno.id } })).resolves.toBeNull()
  })

  it("conectarMercadoPago rechaza a un empleado con configuracion:ro (solo lectura)", async () => {
    const dueno = await crearUsuario()
    await comoEmpleado(dueno.id, "Ana", ["configuracion:ro"])

    const resultado = await conectarMercadoPago("AT-123", "T1")
    expect(resultado).toEqual({ ok: false, error: "Tu acceso a este módulo es solo de lectura" })
  })

  it("con \"configuracion\" habilitado, un empleado sí puede conectar", async () => {
    const dueno = await crearUsuario()
    await comoEmpleado(dueno.id, "Ana", ["configuracion"])

    const resultado = await conectarMercadoPago("AT-123", "T1")
    expect(resultado).toEqual({ ok: true })
    await expect(db.conexionPago.findFirst({ where: { userId: dueno.id, proveedor: "mercadopago" } })).resolves.not.toBeNull()
  })

  it("desconectarPago exige el mismo permiso", async () => {
    const dueno = await crearUsuario()
    await db.conexionPago.create({ data: { userId: dueno.id, proveedor: "mercadopago", accessToken: "x", terminalId: "T1", activo: true } })
    await comoEmpleado(dueno.id, "Ana", ["venta"])

    const resultado = await desconectarPago("mercadopago")
    expect(resultado).toEqual({ ok: false, error: "No tienes acceso a este módulo" })
    await expect(db.conexionPago.findFirst({ where: { userId: dueno.id } })).resolves.not.toBeNull()
  })
})

describe("desconectarPago — aislamiento entre cuentas (IDOR)", () => {
  it("no borra la conexión de otra cuenta aunque sea el mismo proveedor", async () => {
    await crearUsuario()
    const userB = await otroUsuario()
    await db.conexionPago.create({ data: { userId: userB.id, proveedor: "mercadopago", accessToken: "x", terminalId: "T1", activo: true } })

    await desconectarPago("mercadopago")

    await expect(db.conexionPago.findFirst({ where: { userId: userB.id } })).resolves.not.toBeNull()
  })
})

describe("cifrado en reposo del access token (ver lib/crypto-pagos.ts)", () => {
  it("conectarMercadoPago nunca guarda el access token en texto plano, y descifra igual a como entró", async () => {
    const user = await crearUsuario()
    await conectarMercadoPago("APP_USR-mi-token-secreto", "T1")

    const fila = await db.conexionPago.findFirstOrThrow({ where: { userId: user.id, proveedor: "mercadopago" } })
    expect(fila.accessToken).not.toContain("mi-token-secreto")
    expect(descifrarToken(fila.accessToken)).toBe("APP_USR-mi-token-secreto")
  })

  it("conectarSumup cifra apiKey+merchantCode juntos como un único JSON", async () => {
    const user = await crearUsuario()
    await conectarSumup("sup_apikey", "MCXXX", "rdr_1")

    const fila = await db.conexionPago.findFirstOrThrow({ where: { userId: user.id, proveedor: "sumup" } })
    expect(JSON.parse(descifrarToken(fila.accessToken))).toEqual({ apiKey: "sup_apikey", merchantCode: "MCXXX" })
    expect(fila.terminalId).toBe("rdr_1")
  })

  it("conectarTuu cifra la API Key", async () => {
    const user = await crearUsuario()
    await conectarTuu("apikey-tuu", "device-99")

    const fila = await db.conexionPago.findFirstOrThrow({ where: { userId: user.id, proveedor: "tuu" } })
    expect(descifrarToken(fila.accessToken)).toBe("apikey-tuu")
    expect(fila.terminalId).toBe("device-99")
  })

  it("conectarBciPagos guarda appId/appSecret cifrados y el serialNumber que devuelve la vinculación", async () => {
    vi.mocked(vincularTerminalBciPagos).mockResolvedValueOnce({ serialNumber: "SN-999" })
    const user = await crearUsuario()

    const resultado = await conectarBciPagos("app-id-1", "app-secret-1", "CODIGO123")
    expect(resultado).toEqual({ ok: true })

    const fila = await db.conexionPago.findFirstOrThrow({ where: { userId: user.id, proveedor: "bcipagos" } })
    expect(fila.terminalId).toBe("SN-999")
    expect(JSON.parse(descifrarToken(fila.accessToken))).toEqual({ appId: "app-id-1", appSecret: "app-secret-1" })
  })
})

describe("conectar* — upsert, nunca duplica la fila del mismo proveedor", () => {
  it("conectar dos veces Mercado Pago actualiza la fila existente en vez de crear otra", async () => {
    const user = await crearUsuario()
    await conectarMercadoPago("token-viejo", "T1")
    await conectarMercadoPago("token-nuevo", "T2")

    const filas = await db.conexionPago.findMany({ where: { userId: user.id, proveedor: "mercadopago" } })
    expect(filas).toHaveLength(1)
    expect(filas[0].terminalId).toBe("T2")
    expect(descifrarToken(filas[0].accessToken)).toBe("token-nuevo")
  })

  // Regresión puntual: conectarTransbank arma un `update` que NO incluye
  // accessToken (ver el comentario de la función en pagos-acciones.ts) — si
  // alguien lo agregara sin pasar por cifrarToken(""), reconectar fallaría
  // o pisaría el valor cifrado con texto plano.
  it("conectarTransbank — al reconectar con otro puerto no toca el accessToken cifrado original", async () => {
    const user = await crearUsuario()
    await conectarTransbank("COM3")
    const original = await db.conexionPago.findFirstOrThrow({ where: { userId: user.id, proveedor: "transbank" } })

    await conectarTransbank("COM5")
    const actualizada = await db.conexionPago.findFirstOrThrow({ where: { userId: user.id, proveedor: "transbank" } })
    expect(actualizada.terminalId).toBe("COM5")
    expect(actualizada.accessToken).toBe(original.accessToken)
  })
})

describe("iniciarCobroMaquina", () => {
  it("sin ninguna máquina conectada, devuelve {ok:false} sin lanzar", async () => {
    await crearUsuario()
    const resultado = await iniciarCobroMaquina(10000, "venta-1")
    expect(resultado).toEqual({ ok: false, error: expect.stringMatching(/ninguna máquina de pago conectada/i), orderId: null })
  })

  it("ignora una conexión marcada activo:false, como si no estuviera conectada", async () => {
    const user = await crearUsuario()
    await db.conexionPago.create({ data: { userId: user.id, proveedor: "mercadopago", accessToken: cifrarToken("AT"), terminalId: "T1", activo: false } })

    const resultado = await iniciarCobroMaquina(10000, "venta-1")
    expect(resultado.ok).toBe(false)
    expect(crearOrdenMercadoPago).not.toHaveBeenCalled()
  })

  // Documenta el comentario de PROVEEDORES_MAQUINA en pagos-acciones.ts: con
  // más de una máquina activa a la vez (no debería pasar en un local real,
  // pero nada en el modelo de datos lo impide), gana Mercado Pago por ser
  // la integración más probada.
  it("con Mercado Pago y SumUp conectados a la vez, prioriza Mercado Pago (orden alfabético)", async () => {
    const user = await crearUsuario()
    await db.conexionPago.create({ data: { userId: user.id, proveedor: "sumup", accessToken: cifrarToken(JSON.stringify({ apiKey: "k", merchantCode: "M1" })), terminalId: "rdr_1", activo: true } })
    await db.conexionPago.create({ data: { userId: user.id, proveedor: "mercadopago", accessToken: cifrarToken("AT"), terminalId: "T1", activo: true } })
    vi.mocked(crearOrdenMercadoPago).mockResolvedValueOnce({ orderId: "MP-ORDER-1" })

    const resultado = await iniciarCobroMaquina(10000, "venta-1")
    expect(resultado).toEqual({ ok: true, orderId: "MP-ORDER-1" })
    expect(crearOrdenMercadoPago).toHaveBeenCalledWith("AT", "T1", 10000, "venta-1")
    expect(crearCobroSumup).not.toHaveBeenCalled()
  })

  it("con TUU conectado, pide la solicitud de pago y devuelve el id numérico como string", async () => {
    const user = await crearUsuario()
    await db.conexionPago.create({ data: { userId: user.id, proveedor: "tuu", accessToken: cifrarToken("apikey-tuu"), terminalId: "device-1", activo: true } })
    vi.mocked(crearSolicitudPagoTuu).mockResolvedValueOnce({ paymentRequestId: 555 })

    const resultado = await iniciarCobroMaquina(10000, "venta-1")
    expect(resultado).toEqual({ ok: true, orderId: "555" })
  })

  // El orderId que ve el frontend es el id de la fila CobroSumup (el punto
  // de encuentro con el webhook), nunca el clientTransactionId de SumUp —
  // ver el comentario de la rama "sumup" en iniciarCobroMaquina. Esto
  // también confirma que el webhookToken guardado es el mismo que viajó
  // en la returnUrl.
  it("con SumUp conectado, crea una fila CobroSumup pendiente y devuelve SU id, no el clientTransactionId de SumUp", async () => {
    const user = await crearUsuario()
    await db.conexionPago.create({ data: { userId: user.id, proveedor: "sumup", accessToken: cifrarToken(JSON.stringify({ apiKey: "k", merchantCode: "MC1" })), terminalId: "rdr_1", activo: true } })
    vi.mocked(crearCobroSumup).mockResolvedValueOnce({ checkoutId: "chk_1", clientTransactionId: "ctx_1" })

    const resultado = await iniciarCobroMaquina(10000, "venta-1")
    expect(resultado.ok).toBe(true)
    expect(resultado.orderId).not.toBe("ctx_1")

    const cobro = await db.cobroSumup.findFirstOrThrow({ where: { userId: user.id } })
    expect(cobro.id).toBe(resultado.orderId)
    expect(cobro.estado).toBe("pendiente")
    expect(cobro.clientTransactionId).toBe("ctx_1")
    expect(cobro.merchantCode).toBe("MC1")

    const returnUrlUsada = vi.mocked(crearCobroSumup).mock.calls[0][4]
    expect(returnUrlUsada).toContain(`t=${cobro.webhookToken}`)
  })

  it("si el adapter de la máquina falla, devuelve {ok:false} con el mensaje, sin lanzar", async () => {
    const user = await crearUsuario()
    await db.conexionPago.create({ data: { userId: user.id, proveedor: "mercadopago", accessToken: cifrarToken("AT"), terminalId: "T1", activo: true } })
    vi.mocked(crearOrdenMercadoPago).mockRejectedValueOnce(new Error("Mercado Pago rechazó la credencial"))

    const resultado = await iniciarCobroMaquina(10000, "venta-1")
    expect(resultado).toEqual({ ok: false, error: "Mercado Pago rechazó la credencial", orderId: null })
  })
})

describe("consultarCobroMaquina", () => {
  it("lanza si no hay ninguna máquina conectada", async () => {
    await crearUsuario()
    await expect(consultarCobroMaquina("algo")).rejects.toThrow(/no hay ninguna máquina conectada/i)
  })

  it("SumUp — no encuentra el cobro de otra cuenta aunque adivine el id (IDOR)", async () => {
    await crearUsuario()
    await db.conexionPago.create({ data: { userId: sesionActual!.user.id, proveedor: "sumup", accessToken: cifrarToken(JSON.stringify({ apiKey: "k", merchantCode: "M1" })), terminalId: "rdr_1", activo: true } })
    const userB = await otroUsuario()
    const cobroDeOtro = await db.cobroSumup.create({ data: { userId: userB.id, clientTransactionId: "ctx-otro", webhookToken: "wt-otro", merchantCode: "M2", estado: "aprobado" } })

    await expect(consultarCobroMaquina(cobroDeOtro.id)).rejects.toThrow(/no se encontró ese cobro/i)
  })

  it("SumUp — mapea el estado de la fila CobroSumup tal cual la dejó el webhook", async () => {
    const user = await crearUsuario()
    await db.conexionPago.create({ data: { userId: user.id, proveedor: "sumup", accessToken: cifrarToken(JSON.stringify({ apiKey: "k", merchantCode: "M1" })), terminalId: "rdr_1", activo: true } })
    const cobro = await db.cobroSumup.create({ data: { userId: user.id, clientTransactionId: "ctx-1", webhookToken: "wt-1", merchantCode: "M1", estado: "aprobado" } })

    const resultado = await consultarCobroMaquina(cobro.id)
    expect(resultado.estado).toBe("aprobado")
  })

  it("Mercado Pago — delega en consultarOrdenMercadoPago con el token ya descifrado", async () => {
    const user = await crearUsuario()
    await db.conexionPago.create({ data: { userId: user.id, proveedor: "mercadopago", accessToken: cifrarToken("AT-secreto"), terminalId: "T1", activo: true } })
    vi.mocked(consultarOrdenMercadoPago).mockResolvedValueOnce({ estado: "aprobado", crudo: {} })

    const resultado = await consultarCobroMaquina("MP-ORDER-1")
    expect(consultarOrdenMercadoPago).toHaveBeenCalledWith("AT-secreto", "MP-ORDER-1")
    expect(resultado.estado).toBe("aprobado")
  })
})

describe("iniciarCobroBciPagos", () => {
  it("requiere el módulo \"venta\" habilitado para escritura", async () => {
    const dueno = await crearUsuario()
    await comoEmpleado(dueno.id, "Ana", ["venta:ro"])

    const resultado = await iniciarCobroBciPagos(10000, "ticket-1")
    expect(resultado).toEqual({ ok: false, error: "Tu acceso a este módulo es solo de lectura", aprobado: null, mensaje: null })
  })

  it("sin BCI Pagos conectado, devuelve {ok:false} sin lanzar", async () => {
    await crearUsuario()
    const resultado = await iniciarCobroBciPagos(10000, "ticket-1")
    expect(resultado.ok).toBe(false)
    expect(resultado.error).toMatch(/no tienes bci pagos conectado/i)
  })

  it("con BCI Pagos conectado, cobra con las credenciales descifradas y devuelve aprobado/mensaje", async () => {
    const user = await crearUsuario()
    await db.conexionPago.create({ data: { userId: user.id, proveedor: "bcipagos", accessToken: cifrarToken(JSON.stringify({ appId: "A1", appSecret: "S1" })), terminalId: "SN-1", activo: true } })
    vi.mocked(cobrarBciPagos).mockResolvedValueOnce({ aprobado: true, mensaje: "Aprobado", crudo: {} })

    const resultado = await iniciarCobroBciPagos(15000, "ticket-2")
    expect(resultado).toEqual({ ok: true, aprobado: true, mensaje: "Aprobado" })
    expect(cobrarBciPagos).toHaveBeenCalledWith("A1", "S1", "SN-1", 15000, "ticket-2")
  })
})

// Ver el comentario de demasiadosIntentosConexionPago en pagos-acciones.ts —
// defensa en memoria contra usar la propia cuenta como proxy para probar
// credenciales de pago robadas.
describe("freno contra fuerza bruta al probar credenciales de pago", () => {
  it("bloquea después de MAX_INTENTOS_PAGO intentos para el mismo usuario", async () => {
    await crearUsuario()
    vi.mocked(listarTerminalesMercadoPago).mockResolvedValue([])

    for (let i = 0; i < 10; i++) {
      await expect(listarTerminalesParaConectar("cualquier-token")).resolves.toEqual([])
    }
    await expect(listarTerminalesParaConectar("cualquier-token")).rejects.toThrow(/demasiados intentos/i)
  })
})
