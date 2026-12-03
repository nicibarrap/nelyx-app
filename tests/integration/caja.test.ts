import { describe, it, expect, vi } from "vitest"
import { db } from "@/lib/db"
import { abrirCaja, cerrarCaja, obtenerCajaActual, obtenerHistorialCajas, resolverCajaParaMovimiento } from "@/app/actions/caja-acciones"

let sesionActual: { user: { id: string; esEmpleado?: boolean; name: string; modulosPermitidos?: string[] | null; empleadoId?: string } } | null = null
vi.mock("@/lib/auth", () => ({ auth: vi.fn(() => Promise.resolve(sesionActual)) }))
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }))
// El digest imita el shape REAL que next/navigation usa en producción
// (ver el comentario de unstable_rethrow en acciones.ts) — con esto, una
// cuenta desactivada que dispara abrirCaja/cerrarCaja de verdad prueba
// que el redirect escapa del catch, no solo que el mock no rompe el import.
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

function comoDueno(dueno: { id: string; nombre: string }) {
  sesionActual = { user: { id: dueno.id, esEmpleado: false, name: dueno.nombre, modulosPermitidos: null } }
}

// Crea una fila real de empleado con empleadoId, igual que un login real
// por PIN — ver el mismo comentario en empleados-permisos.test.ts. Devuelve
// el id real del empleado, para los tests que necesitan simular un
// movimiento creado por él sin pasar por un cambio de sesión.
async function comoEmpleado(duenoId: string, nombre: string, modulosPermitidos: string[]) {
  const empleado = await db.user.create({
    data: { nombre, email: `empleado-${Math.random()}@nelyx.local`, password: "x", cuentaPrincipalId: duenoId, pin: "x", modulosPermitidos, activo: true },
  })
  sesionActual = { user: { id: duenoId, esEmpleado: true, name: nombre, modulosPermitidos, empleadoId: empleado.id } }
  return empleado
}

// Igual que el código real (ver cada sitio en acciones.ts que crea un
// Movimiento): resuelve a cuál caja abierta queda ligado, según quién lo
// hizo — sin esto, un movimiento creado acá no participaría de ningún
// cuadre aunque haya una caja abierta, porque obtenerCajaActual/cerrarCaja
// filtran por cierreCajaId, no por rango de fechas.
async function crearMovimiento(userId: string, tipo: string, monto: number, metodoPago: string | null, empleadoId: string | null = null) {
  const cierreCajaId = await resolverCajaParaMovimiento(db, userId, empleadoId)
  return db.movimiento.create({ data: { tipo: tipo as any, monto, fecha: new Date(), metodoPago, userId, realizadoPorEmpleadoId: empleadoId, cierreCajaId } })
}

describe("obtenerCajaActual — sin caja abierta", () => {
  it("el dueño ve que no hay caja abierta y puede escribir", async () => {
    const dueno = await crearDueno()
    comoDueno(dueno)
    const actual = await obtenerCajaActual()
    expect(actual.abierta).toBeNull()
    expect(actual.montoEsperadoAhora).toBeNull()
    expect(actual.puedeEscribir).toBe(true)
  })
})

describe("obtenerCajaActual — nombreSugerido", () => {
  it("sin ninguna caja previa ni otras abiertas, sugiere \"Caja 1\"", async () => {
    const dueno = await crearDueno()
    comoDueno(dueno)
    const actual = await obtenerCajaActual()
    expect(actual.nombreSugerido).toBe("Caja 1")
  })

  it("si el dueño ya le puso nombre a una caja anterior, se lo vuelve a sugerir", async () => {
    const dueno = await crearDueno()
    comoDueno(dueno)
    await abrirCaja(10000, "Mostrador")
    await cerrarCaja(10000)

    const actual = await obtenerCajaActual()
    expect(actual.nombreSugerido).toBe("Mostrador")
  })

  it("sin nombre propio previo, pero con otra caja \"Caja 1\" abierta, sugiere \"Caja 2\"", async () => {
    const dueno = await crearDueno()
    comoDueno(dueno)
    await abrirCaja(10000, "Caja 1")

    await comoEmpleado(dueno.id, "Ana", ["caja"])
    const actual = await obtenerCajaActual()
    expect(actual.nombreSugerido).toBe("Caja 2")
  })
})

describe("abrirCaja", () => {
  it("crea una caja abierta con el monto de apertura indicado, sin empleado atribuido para el dueño", async () => {
    const dueno = await crearDueno()
    comoDueno(dueno)
    await abrirCaja(10000)

    const actual = await obtenerCajaActual()
    expect(actual.abierta).not.toBeNull()
    expect(actual.abierta!.montoApertura).toBe(10000)
    expect(actual.abierta!.abiertoPorNombre).toBeNull()
  })

  it("atribuye la apertura al empleado que la hizo", async () => {
    const dueno = await crearDueno()
    await comoEmpleado(dueno.id, "Ana", ["caja"])
    await abrirCaja(5000)

    const actual = await obtenerCajaActual()
    expect(actual.abierta!.abiertoPorNombre).toBe("Ana")
  })

  it("guarda el nombre de la caja cuando se indica, y queda null si no se indica", async () => {
    const dueno = await crearDueno()
    comoDueno(dueno)
    await abrirCaja(10000, "Caja 1")

    const actual = await obtenerCajaActual()
    expect(actual.abierta!.nombre).toBe("Caja 1")
  })

  it("el nombre queda null si no se indica ninguno", async () => {
    const dueno = await crearDueno()
    comoDueno(dueno)
    await abrirCaja(10000)

    const actual = await obtenerCajaActual()
    expect(actual.abierta!.nombre).toBeNull()
  })

  it("rechaza abrir una segunda caja mientras la primera sigue abierta", async () => {
    const dueno = await crearDueno()
    comoDueno(dueno)
    await abrirCaja(10000)

    // { error } como dato de retorno, no una excepción — ver comentario en
    // abrirCaja (caja-acciones.ts).
    const resultado = await abrirCaja(5000)
    expect(resultado?.error).toMatch(/ya hay una caja abierta/i)
  })

  it("rechaza un monto inválido", async () => {
    const dueno = await crearDueno()
    comoDueno(dueno)
    expect((await abrirCaja(-100))?.error).toMatch(/monto inválido/i)
    expect((await abrirCaja(NaN))?.error).toMatch(/monto inválido/i)
  })
})

describe("monto esperado — solo cuenta movimientos en Efectivo desde la apertura", () => {
  it("suma ventas/ingresos en efectivo, resta gastos/retiros en efectivo, ignora todo lo demás", async () => {
    const dueno = await crearDueno()
    comoDueno(dueno)
    await abrirCaja(10000)

    await crearMovimiento(dueno.id, "VENTA", 5000, "Efectivo")
    await crearMovimiento(dueno.id, "VENTA", 8000, "Tarjeta") // no debe contar
    await crearMovimiento(dueno.id, "GASTO", 2000, "Efectivo")
    await crearMovimiento(dueno.id, "GASTO", 3000, "Transferencia") // no debe contar
    await crearMovimiento(dueno.id, "RETIRO", 1000, "Efectivo")
    await crearMovimiento(dueno.id, "INGRESO_EXTRA", 500, null) // sin método, no debe contar

    const actual = await obtenerCajaActual()
    // 10000 + 5000 - 2000 - 1000 = 12000
    expect(actual.montoEsperadoAhora).toBe(12000)
  })
})

describe("obtenerCajaActual — gastosPorMetodo (informativo, no filtra por método)", () => {
  it("agrupa TODO lo gastado del turno por método, igual que ventasPorMetodo pero para egresos", async () => {
    const dueno = await crearDueno()
    comoDueno(dueno)
    await abrirCaja(10000)

    await crearMovimiento(dueno.id, "COSTO_FIJO", 1500, "Efectivo")
    await crearMovimiento(dueno.id, "GASTO", 2000, "Transferencia")
    await crearMovimiento(dueno.id, "VENTA", 5000, "Efectivo") // no es gasto, no debe aparecer acá

    const actual = await obtenerCajaActual()
    expect(actual.gastosPorMetodo).toEqual([
      { metodo: "Transferencia", monto: 2000 },
      { metodo: "Efectivo", monto: 1500 },
    ])
  })
})

describe("obtenerCajaActual — ventasPorMetodo (informativo, no filtra por método)", () => {
  it("agrupa TODO lo vendido del turno por método, a diferencia del cuadre que solo mira efectivo", async () => {
    const dueno = await crearDueno()
    comoDueno(dueno)
    await abrirCaja(10000)

    await crearMovimiento(dueno.id, "VENTA", 5000, "Efectivo")
    await crearMovimiento(dueno.id, "VENTA", 8000, "Débito")
    await crearMovimiento(dueno.id, "VENTA", 3000, "Transferencia")
    await crearMovimiento(dueno.id, "GASTO", 1000, "Efectivo") // no es venta, no debe aparecer acá

    const actual = await obtenerCajaActual()
    expect(actual.ventasPorMetodo).toEqual([
      { metodo: "Débito", monto: 8000 },
      { metodo: "Efectivo", monto: 5000 },
      { metodo: "Transferencia", monto: 3000 },
    ])
  })
})

describe("cerrarCaja", () => {
  it("calcula esperado/diferencia y los deja fijos en el registro cerrado", async () => {
    const dueno = await crearDueno()
    comoDueno(dueno)
    await abrirCaja(10000)
    await crearMovimiento(dueno.id, "VENTA", 5000, "Efectivo")

    await cerrarCaja(14500, "sobró un poco de vuelto")

    const historial = await obtenerHistorialCajas()
    expect(historial).toHaveLength(1)
    expect(historial[0].montoEsperado).toBe(15000)
    expect(historial[0].montoContado).toBe(14500)
    expect(historial[0].diferencia).toBe(-500)
    expect(historial[0].observacion).toBe("sobró un poco de vuelto")
    expect(historial[0].fechaCierre).not.toBeNull()
  })

  it("guarda el resumen de ventas por método del turno, para consulta futura en el historial", async () => {
    const dueno = await crearDueno()
    comoDueno(dueno)
    await abrirCaja(10000)
    await crearMovimiento(dueno.id, "VENTA", 5000, "Efectivo")
    await crearMovimiento(dueno.id, "VENTA", 8000, "Débito")

    await cerrarCaja(15000)

    const historial = await obtenerHistorialCajas()
    expect(historial[0].ventasPorMetodoResumen).toBe("Débito $8.000 · Efectivo $5.000")
  })

  it("guarda el resumen de gastos por método del turno — así se puede verificar que un costo fijo en efectivo sí quedó contado, no solo confiar en el número final", async () => {
    const dueno = await crearDueno()
    comoDueno(dueno)
    await abrirCaja(50000)
    await crearMovimiento(dueno.id, "COSTO_FIJO", 20000, "Efectivo")
    await crearMovimiento(dueno.id, "GASTO", 3000, "Transferencia")

    await cerrarCaja(30000)

    const historial = await obtenerHistorialCajas()
    expect(historial[0].gastosPorMetodoResumen).toBe("Efectivo $20.000 · Transferencia $3.000")
    expect(historial[0].montoEsperado).toBe(30000) // 50000 - 20000 (solo el de efectivo)
  })

  it("si no hubo gastos en el turno, el resumen de gastos queda null (no un string vacío)", async () => {
    const dueno = await crearDueno()
    comoDueno(dueno)
    await abrirCaja(10000)

    await cerrarCaja(10000)

    const historial = await obtenerHistorialCajas()
    expect(historial[0].gastosPorMetodoResumen).toBeNull()
  })

  it("si no hubo ventas en el turno, el resumen queda null (no un string vacío)", async () => {
    const dueno = await crearDueno()
    comoDueno(dueno)
    await abrirCaja(10000)

    await cerrarCaja(10000)

    const historial = await obtenerHistorialCajas()
    expect(historial[0].ventasPorMetodoResumen).toBeNull()
  })

  it("después de cerrar, no queda ninguna caja abierta", async () => {
    const dueno = await crearDueno()
    comoDueno(dueno)
    await abrirCaja(10000)
    await cerrarCaja(10000)

    const actual = await obtenerCajaActual()
    expect(actual.abierta).toBeNull()
  })

  it("rechaza cerrar si no hay ninguna caja abierta", async () => {
    const dueno = await crearDueno()
    comoDueno(dueno)
    const resultado = await cerrarCaja(1000)
    expect(resultado?.error).toMatch(/no hay una caja abierta/i)
  })

  it("el dueño registra quién cerró, incluso si fue distinto a quien abrió", async () => {
    const dueno = await crearDueno()
    await comoEmpleado(dueno.id, "Ana", ["caja"])
    await abrirCaja(10000)

    // Solo el dueño puede cerrar implícitamente (sin id) la caja de otro
    // operador cuando es la única abierta — un empleado sin la suya propia
    // ya no puede (ver describe de seguridad más abajo).
    comoDueno(dueno)
    await cerrarCaja(10000)

    const historial = await obtenerHistorialCajas()
    expect(historial[0].abiertoPorNombre).toBe("Ana")
    expect(historial[0].cerradoPorNombre).toBeNull() // lo cerró el dueño, no un empleado
  })
})

describe("permisos — módulo \"caja\"", () => {
  it("un empleado sin el módulo \"caja\" no ve nada y no puede abrir", async () => {
    const dueno = await crearDueno()
    await comoEmpleado(dueno.id, "Ana", ["venta"])

    const actual = await obtenerCajaActual()
    expect(actual.puedeEscribir).toBe(false)
    expect(actual.abierta).toBeNull()
    const resultado = await abrirCaja(1000)
    expect(resultado?.error).toMatch(/no tienes acceso/i)
  })

  it("un empleado con \"caja:ro\" ve el estado pero no puede abrir ni cerrar", async () => {
    const dueno = await crearDueno()
    comoDueno(dueno)
    await abrirCaja(10000)

    await comoEmpleado(dueno.id, "Ana", ["caja:ro"])
    const actual = await obtenerCajaActual()
    expect(actual.abierta).not.toBeNull()
    expect(actual.puedeEscribir).toBe(false)
    const resultado = await cerrarCaja(10000)
    expect(resultado?.error).toMatch(/solo de lectura/i)
  })
})

// Caso real: en una feria, el dueño y uno o más ayudantes venden al mismo
// tiempo, cada uno con su propio fondo de cambio — no hay una sola caja
// física compartida. Estos tests cubren que cada uno pueda tener la suya
// abierta en paralelo, sin que se mezclen entre sí ni con el comportamiento
// de siempre (una sola caja compartida) cuando solo una está abierta.
describe("cajas concurrentes — un operador puede tener la suya sin afectar la de otro", () => {
  it("el dueño y un empleado pueden tener cada uno su propia caja abierta a la vez", async () => {
    const dueno = await crearDueno()
    comoDueno(dueno)
    expect(await abrirCaja(10000)).toBeUndefined()

    const ana = await comoEmpleado(dueno.id, "Ana", ["caja"])
    expect(await abrirCaja(5000, "Caja 2")).toBeUndefined()
    await crearMovimiento(dueno.id, "VENTA", 2000, "Efectivo", ana.id)

    // Ana ve su propia caja, pero no la visión de conjunto de las demás —
    // esa es exclusiva del dueño (ver describe de visibilidad más abajo).
    const deAna = await obtenerCajaActual()
    expect(deAna.abierta?.montoApertura).toBe(5000)
    expect(deAna.otrasAbiertas).toHaveLength(0)

    comoDueno(dueno)
    const delDueno = await obtenerCajaActual()
    expect(delDueno.abierta?.montoApertura).toBe(10000)
    expect(delDueno.otrasAbiertas).toHaveLength(1)
    expect(delDueno.otrasAbiertas[0].abiertoPorNombre).toBe("Ana")
    expect(delDueno.otrasAbiertas[0].nombre).toBe("Caja 2")
    // 5000 de fondo + 2000 vendidos en efectivo por Ana — el dueño tiene que
    // poder ver cuánto debería haber en la caja de Ana sin tener que cerrarla.
    expect(delDueno.otrasAbiertas[0].montoEsperadoAhora).toBe(7000)
  })

  it("un segundo empleado también puede abrir la suya sin que ninguna de las otras dos se vea afectada", async () => {
    const dueno = await crearDueno()
    comoDueno(dueno)
    await abrirCaja(10000)
    await comoEmpleado(dueno.id, "Ana", ["caja"])
    await abrirCaja(5000)

    await comoEmpleado(dueno.id, "Beto", ["caja"])
    expect(await abrirCaja(3000)).toBeUndefined()

    // Beto ve la suya, pero no las ajenas.
    const deBeto = await obtenerCajaActual()
    expect(deBeto.abierta?.montoApertura).toBe(3000)
    expect(deBeto.otrasAbiertas).toHaveLength(0)

    // El dueño sí ve las tres (la propia no cuenta como "otra").
    comoDueno(dueno)
    const delDueno = await obtenerCajaActual()
    expect(delDueno.otrasAbiertas.map(o => o.montoApertura).sort((a, b) => a - b)).toEqual([3000, 5000])
  })

  it("cada caja concurrente cuenta solo el efectivo de su propio operador, sin mezclarse con la de otro", async () => {
    const dueno = await crearDueno()
    comoDueno(dueno)
    await abrirCaja(10000)
    const ana = await comoEmpleado(dueno.id, "Ana", ["caja"])
    const sesionDeAna = sesionActual
    await abrirCaja(5000)

    // Venta del dueño en efectivo — no debe entrar en el cuadre de Ana.
    await crearMovimiento(dueno.id, "VENTA", 8000, "Efectivo", null)
    // Venta de Ana en efectivo — no debe entrar en el cuadre del dueño.
    await crearMovimiento(dueno.id, "VENTA", 2000, "Efectivo", ana.id)

    comoDueno(dueno)
    expect((await obtenerCajaActual()).montoEsperadoAhora).toBe(18000) // 10000 + 8000

    sesionActual = sesionDeAna
    expect((await obtenerCajaActual()).montoEsperadoAhora).toBe(7000) // 5000 + 2000
  })

  it("un movimiento creado sin caja propia, habiendo una sola abierta en la cuenta, sigue sumando a esa (caso de siempre: una sola caja compartida)", async () => {
    const dueno = await crearDueno()
    comoDueno(dueno)
    await abrirCaja(10000)

    // Un empleado SIN caja propia abierta vende contra la única caja
    // compartida que hay — igual que siempre, antes de que existieran las
    // cajas concurrentes.
    await crearMovimiento(dueno.id, "VENTA", 4000, "Efectivo", "empleado-sin-caja-propia")

    expect((await obtenerCajaActual()).montoEsperadoAhora).toBe(14000)
  })

  it("cierra una caja ajena pasando su id explícito, sin tocar la propia del que cierra", async () => {
    const dueno = await crearDueno()
    comoDueno(dueno)
    await abrirCaja(10000)
    const ana = await comoEmpleado(dueno.id, "Ana", ["caja"])
    await abrirCaja(5000)
    const cajaDeAna = (await obtenerCajaActual()).abierta!

    comoDueno(dueno)
    const resultado = await cerrarCaja(5000, "cierre de fin de turno de Ana", cajaDeAna.id)
    expect(resultado).toBeUndefined()

    // La del dueño sigue abierta — cerrar la de Ana no la tocó.
    expect((await obtenerCajaActual()).abierta?.montoApertura).toBe(10000)

    const historial = await obtenerHistorialCajas()
    const cerradaDeAna = historial.find(h => h.id === cajaDeAna.id)
    expect(cerradaDeAna?.abiertoPorNombre).toBe("Ana")
    expect(cerradaDeAna?.montoContado).toBe(5000)
  })
})

// La visión de conjunto (cuáles otras cajas están abiertas ahora, y el
// historial de TODAS las que se han cerrado, sin importar quién) es
// exclusiva del dueño — sirve para que pueda supervisar todo el negocio.
// Un empleado solo ve su propio estado y su propio historial.
describe("visibilidad de conjunto — solo el dueño ve todas las cajas (abiertas e historial)", () => {
  it("un empleado con acceso de escritura NUNCA hereda la caja del dueño (ni para verla ni para cerrarla) — debe abrir la suya propia", async () => {
    const dueno = await crearDueno()
    comoDueno(dueno)
    await abrirCaja(10000)
    await comoEmpleado(dueno.id, "Ana", ["caja"])

    // Regresión de un bug real reportado: Ana tenía acceso de escritura al
    // módulo "caja", no tenía su propia caja abierta, y aun así veía la del
    // dueño como si fuera suya — incluyendo el botón para cerrarla.
    const antesDeAbrirLaSuya = await obtenerCajaActual()
    expect(antesDeAbrirLaSuya.abierta).toBeNull()
    expect(antesDeAbrirLaSuya.otrasAbiertas).toHaveLength(0)
    expect((await cerrarCaja(10000))?.error).toMatch(/no hay una caja abierta/i)

    // Una vez que abre la suya propia, ve esa y nada más.
    await abrirCaja(5000)
    const actual = await obtenerCajaActual()
    expect(actual.abierta?.montoApertura).toBe(5000)
    expect(actual.otrasAbiertas).toHaveLength(0) // sigue sin ver la del dueño
  })

  it("un empleado no ve en su historial las cajas que abrió/cerró otro operador", async () => {
    const dueno = await crearDueno()
    comoDueno(dueno)
    await abrirCaja(10000)
    await cerrarCaja(10000)

    await comoEmpleado(dueno.id, "Ana", ["caja"])
    await abrirCaja(5000)
    await cerrarCaja(5000)

    const historialDeAna = await obtenerHistorialCajas()
    expect(historialDeAna).toHaveLength(1)
    expect(historialDeAna[0].abiertoPorNombre).toBe("Ana")
  })

  it("el dueño ve en su historial las cajas de todos los operadores", async () => {
    const dueno = await crearDueno()
    comoDueno(dueno)
    await abrirCaja(10000)
    await cerrarCaja(10000)

    await comoEmpleado(dueno.id, "Ana", ["caja"])
    await abrirCaja(5000)
    await cerrarCaja(5000)

    comoDueno(dueno)
    const historialDelDueno = await obtenerHistorialCajas()
    expect(historialDelDueno).toHaveLength(2)
  })
})

// Regresión del bug reportado por el dueño en producción: una cuenta
// desactivada mientras la persona seguía en la pantalla de Caja mostraba
// el texto interno "NEXT_REDIRECT" como si fuera el motivo del rechazo,
// en vez de expulsarla a "Tu sesión fue cerrada" (ver unstable_rethrow en
// abrirCaja/cerrarCaja, caja-acciones.ts). Antes de este test, el mock de
// next/navigation no reproducía el .digest real, así que nada probaba de
// verdad que el redirect escapara del catch — solo que el import no rompía.
describe("abrirCaja / cerrarCaja — una cuenta desactivada se expulsa, no muestra un error", () => {
  it("abrirCaja con la cuenta desactivada propaga el redirect en vez de devolver {error}", async () => {
    const dueno = await crearDueno()
    comoDueno(dueno)
    await db.user.update({ where: { id: dueno.id }, data: { activo: false } })

    let redirectDigest: string | null = null
    try {
      await abrirCaja(10000)
    } catch (err: any) {
      redirectDigest = err?.digest ?? null
    }

    expect(redirectDigest).toMatch(/^NEXT_REDIRECT;replace;\/auth\/forzar-salida;307;$/)
  })

  it("cerrarCaja con la cuenta desactivada también propaga el redirect", async () => {
    const dueno = await crearDueno()
    comoDueno(dueno)
    await db.user.update({ where: { id: dueno.id }, data: { activo: false } })

    let redirectDigest: string | null = null
    try {
      await cerrarCaja(10000)
    } catch (err: any) {
      redirectDigest = err?.digest ?? null
    }

    expect(redirectDigest).toMatch(/^NEXT_REDIRECT;replace;\/auth\/forzar-salida;307;$/)
  })
})
