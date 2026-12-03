import { describe, it, expect, vi } from "vitest"
import { db } from "@/lib/db"
import { ingresarMovimiento, crearProducto, eliminarMovimiento } from "@/app/actions/acciones"
import { crearEmpleado, actualizarEmpleado } from "@/app/actions/empleados-acciones"

// Mismos stubs que calendario-repeticion.test.ts / costos-fijos.test.ts —
// acá sesionActual simula exactamente lo que arma lib/auth.ts para una
// sesión de empleado real: id = la cuenta DUEÑA (nunca el id propio del
// empleado), esEmpleado: true, modulosPermitidos = lo que el dueño le
// haya habilitado a ESE empleado.
let sesionActual: { user: { id: string; esEmpleado?: boolean; name: string; modulosPermitidos?: string[] | null; empleadoId?: string } } | null = null
vi.mock("@/lib/auth", () => ({ auth: vi.fn(() => Promise.resolve(sesionActual)) }))
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }))
// getSessionDueno (empleados-acciones.ts) pasa por verificarCuentaActivaOExpulsar,
// que llama a next/navigation's redirect() si la cuenta estuviera inactiva —
// nunca ocurre en estos tests (el dueño siempre queda activo), pero el
// módulo se importa igual, y next/navigation no existe fuera del runtime
// real de Next. Mismo mock que suscripciones-admin.test.ts.
// El digest imita el shape REAL que next/navigation usa en producción —
// ver el mismo comentario en caja.test.ts.
vi.mock("next/navigation", async (importOriginal) => ({
  ...(await importOriginal<typeof import("next/navigation")>()),
  redirect: vi.fn((url: string) => {
    const err: any = new Error("NEXT_REDIRECT")
    err.digest = `NEXT_REDIRECT;replace;${url};307;`
    throw err
  }),
}))

async function crearDueno() {
  const user = await db.user.create({
    data: { nombre: "Negocio de prueba", email: `user-${Math.random()}@nelyx.cl`, password: "x", rol: "USER" },
  })
  return user
}

// Crea una fila real de empleado y arma la sesión con empleadoId apuntando
// a ella — igual que produce lib/auth.ts en un login real por PIN. Antes
// este helper no seteaba empleadoId (sin consecuencia mientras nada lo
// leía); al arreglar el bug de la auditoría de usuarios (sesion-activa.ts
// ahora usa empleadoId para refrescar modulosPermitidos desde la DB en
// cada Server Action, no el valor viejo del JWT), un mock sin empleadoId
// hacía que verificarCuentaActivaOExpulsar tratara la sesión como la del
// DUEÑO (acceso total), pisando el modulosPermitidos que el test quería
// probar.
async function comoEmpleado(duenoId: string, nombre: string, modulosPermitidos: string[]) {
  const empleado = await db.user.create({
    data: {
      nombre, email: `empleado-${Math.random()}@nelyx.local`, password: "x",
      cuentaPrincipalId: duenoId, pin: "x", modulosPermitidos, activo: true,
    },
  })
  sesionActual = { user: { id: duenoId, esEmpleado: true, name: nombre, modulosPermitidos, empleadoId: empleado.id } }
}

function comoDueno(dueno: { id: string; nombre: string }) {
  sesionActual = { user: { id: dueno.id, esEmpleado: false, name: dueno.nombre, modulosPermitidos: null } }
}

function formData(campos: Record<string, string>) {
  const fd = new FormData()
  for (const [k, v] of Object.entries(campos)) fd.set(k, v)
  return fd
}

// Regresión del bug "grabísimo" reportado por un dueño probando en
// producción: le daba un módulo nuevo a un empleado YA LOGUEADO y, aunque
// el ícono aparecía en el menú, entrar seguía rechazándolo con "No tienes
// acceso a este módulo" — porque session.user.modulosPermitidos viene del
// JWT y antes solo se recalculaba al iniciar sesión (ver el comentario de
// verificarCuentaActivaOExpulsar en lib/sesion-activa.ts). Acá se simula
// exactamente eso: la sesión en memoria se arma UNA vez con los permisos
// viejos y nunca se vuelve a tocar — solo cambia lo que hay en la DB,
// como haría el dueño desde Usuarios mientras el empleado sigue conectado.
describe("permisos de un empleado ya logueado se refrescan sin que tenga que volver a entrar", () => {
  it("dar un módulo nuevo (en la DB) le abre acceso de inmediato, con la misma sesión vieja en memoria", async () => {
    const dueno = await crearDueno()
    const empleado = await db.user.create({
      data: { nombre: "Ana", email: `empleado-${Math.random()}@nelyx.local`, password: "x", cuentaPrincipalId: dueno.id, pin: "x", modulosPermitidos: ["venta"], activo: true },
    })
    // La sesión "vieja" — como quedó el JWT cuando Ana inició sesión, antes de que el dueño le diera "movimientos".
    sesionActual = { user: { id: dueno.id, esEmpleado: true, name: "Ana", modulosPermitidos: ["venta"], empleadoId: empleado.id } }

    // El dueño le da acceso a "movimientos" DESPUÉS, directo en la DB — ni
    // actualizarEmpleado tocaría la sesión de Ana, que sigue siendo la misma.
    await db.user.update({ where: { id: empleado.id }, data: { modulosPermitidos: ["venta", "movimientos"] } })

    // Sin volver a "loguear" a Ana (sesionActual sigue con modulosPermitidos: ["venta"]):
    await ingresarMovimiento(formData({ tipo: "GASTO", monto: "5000", fecha: "2026-11-05", categoria: "Insumos" }))
    const movimiento = await db.movimiento.findFirstOrThrow({ where: { userId: dueno.id } })
    expect(movimiento.realizadoPorNombre).toBe("Ana")
  })

  it("quitar un módulo (en la DB) le cierra el acceso de inmediato, aunque la sesión vieja todavía diga que lo tiene", async () => {
    const dueno = await crearDueno()
    const empleado = await db.user.create({
      data: { nombre: "Ana", email: `empleado-${Math.random()}@nelyx.local`, password: "x", cuentaPrincipalId: dueno.id, pin: "x", modulosPermitidos: ["venta", "movimientos"], activo: true },
    })
    sesionActual = { user: { id: dueno.id, esEmpleado: true, name: "Ana", modulosPermitidos: ["venta", "movimientos"], empleadoId: empleado.id } }

    await db.user.update({ where: { id: empleado.id }, data: { modulosPermitidos: ["venta"] } })

    const resultado = await ingresarMovimiento(formData({ tipo: "GASTO", monto: "5000", fecha: "2026-11-05", categoria: "Insumos" }))
    expect(resultado).toEqual({ ok: false, error: "No tienes acceso a este módulo" })
  })
})

// Regresión del hallazgo central de la auditoría de usuarios: getSessionEscritura
// solo rechazaba a un empleado marcado explícitamente "módulo:ro" (solo
// lectura) — un empleado al que un módulo directamente NO se le había
// habilitado (ni siquiera en modo lectura) pasaba de largo igual, porque la
// única barrera real para una Server Action (el middleware deja pasar esas
// llamadas a propósito) nunca llamaba a tieneAcceso().
describe("getSessionEscritura — un empleado no puede escribir fuera de sus módulos habilitados", () => {
  it("sin el módulo en absoluto (ni de solo lectura) la acción se rechaza", async () => {
    const dueno = await crearDueno()
    await comoEmpleado(dueno.id, "Ana", ["venta"]) // "movimientos" nunca se le habilitó

    const resultado = await ingresarMovimiento(formData({ tipo: "GASTO", monto: "5000", fecha: "2026-11-05", categoria: "Insumos" }))
    expect(resultado).toEqual({ ok: false, error: "No tienes acceso a este módulo" })

    const movimientos = await db.movimiento.findMany({ where: { userId: dueno.id } })
    expect(movimientos).toHaveLength(0)
  })

  it("con el módulo habilitado (lectura y escritura) la acción funciona y queda atribuida al empleado", async () => {
    const dueno = await crearDueno()
    await comoEmpleado(dueno.id, "Ana", ["movimientos"])

    await ingresarMovimiento(formData({ tipo: "GASTO", monto: "5000", fecha: "2026-11-05", categoria: "Insumos" }))

    const movimiento = await db.movimiento.findFirstOrThrow({ where: { userId: dueno.id } })
    expect(movimiento.realizadoPorNombre).toBe("Ana")
  })

  it("con el módulo en modo solo lectura (\"movimientos:ro\") la acción se sigue rechazando", async () => {
    const dueno = await crearDueno()
    await comoEmpleado(dueno.id, "Ana", ["movimientos:ro"])

    const resultado = await ingresarMovimiento(formData({ tipo: "GASTO", monto: "5000", fecha: "2026-11-05", categoria: "Insumos" }))
    expect(resultado).toEqual({ ok: false, error: "Tu acceso a este módulo es solo de lectura" })
  })

  it("el mismo chequeo aplica en otro módulo (productos), no solo en movimientos", async () => {
    const dueno = await crearDueno()
    await comoEmpleado(dueno.id, "Ana", ["venta"]) // "productos" nunca se le habilitó

    const resultado = await crearProducto(formData({ nombre: "Mani", precio: "1000", costo: "500" }))
    expect(resultado).toEqual({ ok: false, error: "No tienes acceso a este módulo" })

    const productos = await db.producto.findMany({ where: { userId: dueno.id } })
    expect(productos).toHaveLength(0)
  })

  it("el dueño (sesión sin modulosPermitidos) nunca se ve afectado por este chequeo", async () => {
    const dueno = await crearDueno()
    comoDueno(dueno)

    await ingresarMovimiento(formData({ tipo: "GASTO", monto: "5000", fecha: "2026-11-05", categoria: "Insumos" }))

    const movimiento = await db.movimiento.findFirstOrThrow({ where: { userId: dueno.id } })
    // El dueño nunca queda marcado como "realizado por" — ver comentario
    // del campo en el schema (solo se llena cuando fue un empleado).
    expect(movimiento.realizadoPorNombre).toBeNull()
  })
})

// Regresión del hallazgo de esta auditoría: Movimiento.realizadoPorNombre
// (y "Actividad de usuarios") identifican a cada empleado por su NOMBRE,
// no por su id — dos empleados activos con el mismo nombre volvían ese
// historial ambiguo, justo lo que este módulo existe para evitar.
describe("crearEmpleado / actualizarEmpleado — no permiten dos empleados activos con el mismo nombre", () => {
  it("crearEmpleado rechaza un nombre que ya usa otro empleado activo (sin importar mayúsculas)", async () => {
    const dueno = await crearDueno()
    comoDueno(dueno)

    await crearEmpleado("Juan", "1111", ["venta"])
    // { error } como dato de retorno, no una excepción — ver comentario en
    // crearEmpleado (acciones.ts): un throw desde una Server Action pierde
    // su mensaje en producción.
    const resultado = await crearEmpleado("juan", "2222", ["venta"])
    expect(resultado?.error).toMatch(/ya tienes un usuario activo llamado/i)

    const empleados = await db.user.findMany({ where: { cuentaPrincipalId: dueno.id } })
    expect(empleados).toHaveLength(1)
  })

  it("crearEmpleado permite nombres distintos sin problema", async () => {
    const dueno = await crearDueno()
    comoDueno(dueno)

    await crearEmpleado("Juan", "1111", ["venta"])
    await crearEmpleado("Ana", "2222", ["venta"])

    const empleados = await db.user.findMany({ where: { cuentaPrincipalId: dueno.id } })
    expect(empleados).toHaveLength(2)
  })

  it("crearEmpleado permite reusar el nombre de un empleado ya desactivado", async () => {
    const dueno = await crearDueno()
    comoDueno(dueno)

    await crearEmpleado("Juan", "1111", ["venta"])
    const anterior = await db.user.findFirstOrThrow({ where: { cuentaPrincipalId: dueno.id, nombre: "Juan" } })
    await db.user.update({ where: { id: anterior.id }, data: { activo: false } })

    await expect(crearEmpleado("Juan", "2222", ["venta"])).resolves.toBeUndefined()
    const empleados = await db.user.findMany({ where: { cuentaPrincipalId: dueno.id, activo: true } })
    expect(empleados).toHaveLength(1)
  })

  it("actualizarEmpleado rechaza renombrar a un nombre que ya usa otro empleado activo", async () => {
    const dueno = await crearDueno()
    comoDueno(dueno)

    await crearEmpleado("Juan", "1111", ["venta"])
    await crearEmpleado("Ana", "2222", ["venta"])
    const ana = await db.user.findFirstOrThrow({ where: { cuentaPrincipalId: dueno.id, nombre: "Ana" } })

    const resultado = await actualizarEmpleado(ana.id, { nombre: "juan" })
    expect(resultado?.error).toMatch(/ya tienes un usuario activo llamado/i)
  })

  it("actualizarEmpleado permite guardar sin cambiar el nombre (no choca contra sí mismo)", async () => {
    const dueno = await crearDueno()
    comoDueno(dueno)

    await crearEmpleado("Juan", "1111", ["venta"])
    const juan = await db.user.findFirstOrThrow({ where: { cuentaPrincipalId: dueno.id, nombre: "Juan" } })

    await expect(actualizarEmpleado(juan.id, { nombre: "Juan", modulosPermitidos: ["venta", "productos"] })).resolves.toBeUndefined()
  })
})

// Regresión de esta misma auditoría: eliminar un movimiento no es lo mismo
// que registrar uno nuevo — un empleado con acceso COMPLETO de escritura a
// "movimientos" no debía poder borrar nada hasta que el dueño le habilite,
// aparte, "movimientos:eliminar". Además, cada eliminación debe dejar un
// rastro en RegistroEliminacion (ver eliminarMovimiento en acciones.ts).
describe("eliminarMovimiento — permiso aparte para eliminar + bitácora", () => {
  async function crearMovimientoDeGasto(userId: string) {
    return db.movimiento.create({
      data: { tipo: "GASTO", monto: 7500, fecha: new Date("2026-11-05"), categoria: "Insumos", descripcion: "Bolsas", userId },
    })
  }

  it("un empleado con acceso completo a movimientos, pero SIN \"movimientos:eliminar\", no puede eliminar", async () => {
    const dueno = await crearDueno()
    const mov = await crearMovimientoDeGasto(dueno.id)
    await comoEmpleado(dueno.id, "Ana", ["movimientos"])

    // { error } como dato de retorno, no una excepción — ver comentario en
    // eliminarMovimiento (acciones.ts).
    const resultado = await eliminarMovimiento(mov.id)
    expect(resultado?.error).toMatch(/no tienes permiso para eliminar movimientos/i)
    await expect(db.movimiento.findUnique({ where: { id: mov.id } })).resolves.not.toBeNull()
    await expect(db.registroEliminacion.findMany({ where: { userId: dueno.id } })).resolves.toHaveLength(0)
  })

  it("un empleado con \"movimientos:eliminar\" sí puede eliminar, y queda registrado quién fue", async () => {
    const dueno = await crearDueno()
    const mov = await crearMovimientoDeGasto(dueno.id)
    await comoEmpleado(dueno.id, "Ana", ["movimientos", "movimientos:eliminar"])

    await eliminarMovimiento(mov.id)

    await expect(db.movimiento.findUnique({ where: { id: mov.id } })).resolves.toBeNull()
    const registro = await db.registroEliminacion.findFirstOrThrow({ where: { userId: dueno.id } })
    expect(registro.eliminadoPorNombre).toBe("Ana")
    expect(registro.resumen).toContain("7.500")
    expect(registro.resumen).toContain("Bolsas")
  })

  it("el dueño siempre puede eliminar, y la bitácora no le atribuye el borrado a ningún empleado", async () => {
    const dueno = await crearDueno()
    const mov = await crearMovimientoDeGasto(dueno.id)
    comoDueno(dueno)

    await eliminarMovimiento(mov.id)

    const registro = await db.registroEliminacion.findFirstOrThrow({ where: { userId: dueno.id } })
    expect(registro.eliminadoPorNombre).toBeNull()
  })

  it("un empleado de solo lectura en movimientos sigue rechazado, aunque tuviera la marca de eliminar", async () => {
    const dueno = await crearDueno()
    const mov = await crearMovimientoDeGasto(dueno.id)
    // Caso defensivo: no debería poder darse desde la UI (SelectorModulos
    // limpia "eliminar" al pasar a solo lectura), pero si de todos modos
    // llegara así, esSoloLectura debe seguir ganando.
    await comoEmpleado(dueno.id, "Ana", ["movimientos:ro", "movimientos:eliminar"])

    const resultado = await eliminarMovimiento(mov.id)
    expect(resultado.ok).toBe(false)
    expect(resultado.error).toMatch(/solo de lectura/i)
  })
})

// Regresión del mismo bug que caja.test.ts prueba para abrirCaja/cerrarCaja,
// ahora en acciones.ts (ver unstable_rethrow en ingresarMovimiento): una
// cuenta desactivada debe expulsar con el redirect real, no devolver
// "NEXT_REDIRECT" como si fuera el motivo del rechazo.
describe("ingresarMovimiento — una cuenta desactivada se expulsa, no muestra un error", () => {
  it("el dueño desactivado propaga el redirect en vez de devolver {error}", async () => {
    const dueno = await crearDueno()
    comoDueno(dueno)
    await db.user.update({ where: { id: dueno.id }, data: { activo: false } })

    let redirectDigest: string | null = null
    try {
      await ingresarMovimiento(formData({ tipo: "GASTO", monto: "5000", fecha: "2026-11-05", categoria: "Insumos" }))
    } catch (err: any) {
      redirectDigest = err?.digest ?? null
    }

    expect(redirectDigest).toMatch(/^NEXT_REDIRECT;replace;\/auth\/forzar-salida;307;$/)
  })

  it("un empleado desactivado (con la cuenta dueña activa) también propaga el redirect", async () => {
    const dueno = await crearDueno()
    await comoEmpleado(dueno.id, "Ana", ["movimientos"])
    await db.user.update({ where: { id: sesionActual!.user.empleadoId! }, data: { activo: false } })

    let redirectDigest: string | null = null
    try {
      await ingresarMovimiento(formData({ tipo: "GASTO", monto: "5000", fecha: "2026-11-05", categoria: "Insumos" }))
    } catch (err: any) {
      redirectDigest = err?.digest ?? null
    }

    expect(redirectDigest).toMatch(/^NEXT_REDIRECT;replace;\/auth\/forzar-salida;307;$/)
  })
})
