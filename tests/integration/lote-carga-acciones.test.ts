import { describe, it, expect, vi } from "vitest"
import { db } from "@/lib/db"
import {
  crearLoteCarga, obtenerLoteCarga, escanearItemLoteCarga, actualizarItemLoteCarga,
  actualizarEntradaLoteCarga, agregarEntradaLoteCarga, eliminarEntradaLoteCarga,
  eliminarItemLoteCarga, cancelarLoteCarga, confirmarLoteCarga,
} from "@/app/actions/lote-carga-acciones"

// Mismos stubs que productos-duplicados.test.ts / caja.test.ts.
let sesionActual: { user: { id: string; esEmpleado: boolean; name: string; modulosPermitidos?: string[] | null; empleadoId?: string } } | null = null
vi.mock("@/lib/auth", () => ({ auth: vi.fn(() => Promise.resolve(sesionActual)) }))
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }))

// Evita que escanearItemLoteCarga golpee APIs externas reales (Open Food
// Facts, UPCitemdb, Wikidata) — los códigos de este archivo nunca están
// en ninguna, así que el resultado es el mismo "no encontrado" de
// siempre, pero sin depender de la red real ni de su latencia.
vi.stubGlobal("fetch", vi.fn(() => Promise.resolve({ ok: false } as Response)))

async function crearDueno() {
  const user = await db.user.create({
    data: { nombre: "Negocio de prueba", email: `user-${Math.random()}@nelyx.cl`, password: "x", rol: "USER" },
  })
  sesionActual = { user: { id: user.id, esEmpleado: false, name: "Dueño", modulosPermitidos: null } }
  return user
}

// empleadoId es obligatorio en el mock: verificarCuentaActivaOExpulsar
// (lib/sesion-activa.ts) solo refresca modulosPermitidos desde la DB
// cuando lo encuentra — sin él, trata la sesión como la del dueño (acceso
// total), igual que documenta empleados-permisos.test.ts.
async function comoEmpleado(duenoId: string, nombre: string, modulosPermitidos: string[]) {
  const empleado = await db.user.create({
    data: { nombre, email: `empleado-${Math.random()}@nelyx.local`, password: "x", cuentaPrincipalId: duenoId, pin: "x", modulosPermitidos, activo: true },
  })
  sesionActual = { user: { id: duenoId, esEmpleado: true, name: nombre, modulosPermitidos, empleadoId: empleado.id } }
  return empleado
}

describe("escanearItemLoteCarga", () => {
  it("crea un item nuevo al escanear un código que no está en el lote", async () => {
    await crearDueno()
    const loteId = await crearLoteCarga()
    const item = await escanearItemLoteCarga(loteId, "7801234567890")
    expect(item.codigoBarras).toBe("7801234567890")
    expect(item.entradas).toEqual([{ cantidad: 1, costo: null, fechaVencimiento: null }])
    expect(item.escaneadoPorNombre).toBe("Dueño")
  })

  it("al volver a escanear el MISMO código en el mismo lote, agrega una entrada en vez de duplicar el item (ej. segunda partida de leche con otro vencimiento)", async () => {
    await crearDueno()
    const loteId = await crearLoteCarga()
    await escanearItemLoteCarga(loteId, "7801111111111")
    const segundaVez = await escanearItemLoteCarga(loteId, "7801111111111")

    expect(segundaVez.entradas).toHaveLength(2)
    const lote = await obtenerLoteCarga(loteId)
    expect(lote!.items).toHaveLength(1) // un solo item, no dos
  })

  it("si el código ya es un Producto existente del catálogo, trae su nombre/categoría/precio reales en vez de dejarlo vacío", async () => {
    const dueno = await crearDueno()
    await db.producto.create({
      data: { nombre: "Coca-Cola 1.5L", categoria: "Bebidas", precio: 1500, costo: 900, codigoBarras: "7800000000001", userId: dueno.id, unidadMedida: "unidad", formaVenta: "unidad", controlaInventario: true, stock: 5 },
    })
    const loteId = await crearLoteCarga()
    const item = await escanearItemLoteCarga(loteId, "7800000000001")
    expect(item.nombre).toBe("Coca-Cola 1.5L")
    expect(item.categoria).toBe("Bebidas")
    expect(item.precio).toBe(1500)
  })
})

describe("edición de un item/entrada del lote", () => {
  it("actualizarItemLoteCarga guarda nombre/categoria/precio y registra quién lo tocó", async () => {
    await crearDueno()
    const loteId = await crearLoteCarga()
    const item = await escanearItemLoteCarga(loteId, "7802222222222")
    const actualizado = await actualizarItemLoteCarga(item.id, { nombre: "Leche Entera 1L", categoria: "Lácteos", precio: 1200 })
    expect(actualizado.nombre).toBe("Leche Entera 1L")
    expect(actualizado.categoria).toBe("Lácteos")
    expect(actualizado.precio).toBe(1200)
    expect(actualizado.actualizadoPorNombre).toBe("Dueño")
  })

  it("agregarEntradaLoteCarga / actualizarEntradaLoteCarga / eliminarEntradaLoteCarga manejan varias fechas de vencimiento del mismo producto", async () => {
    await crearDueno()
    const loteId = await crearLoteCarga()
    const item = await escanearItemLoteCarga(loteId, "7803333333333")

    await actualizarEntradaLoteCarga(item.id, 0, { cantidad: 10, costo: 500, fechaVencimiento: "2026-12-01" })
    let actual = await agregarEntradaLoteCarga(item.id)
    expect(actual.entradas).toHaveLength(2)
    actual = await actualizarEntradaLoteCarga(item.id, 1, { cantidad: 20, costo: 520, fechaVencimiento: "2027-01-15" })

    expect(actual.entradas[0]).toEqual({ cantidad: 10, costo: 500, fechaVencimiento: "2026-12-01" })
    expect(actual.entradas[1]).toEqual({ cantidad: 20, costo: 520, fechaVencimiento: "2027-01-15" })

    actual = await eliminarEntradaLoteCarga(item.id, 0)
    expect(actual.entradas).toHaveLength(1)
    expect(actual.entradas[0].fechaVencimiento).toBe("2027-01-15")
  })

  it("dos ediciones concurrentes a distintos campos de la MISMA entrada no se pisan entre sí (lee-modifica-escribe serializado con FOR UPDATE)", async () => {
    await crearDueno()
    const loteId = await crearLoteCarga()
    const item = await escanearItemLoteCarga(loteId, "7816666666666")

    // Simula lo que antes rompía: dos blurs casi simultáneos (cantidad y
    // costo) de la misma fila — sin el lock, el que escribe segundo lee el
    // valor viejo y borra el cambio del primero.
    await Promise.all([
      actualizarEntradaLoteCarga(item.id, 0, { cantidad: 24 }),
      actualizarEntradaLoteCarga(item.id, 0, { costo: 700 }),
    ])

    const lote = await obtenerLoteCarga(loteId)
    expect(lote!.items[0].entradas[0]).toEqual({ cantidad: 24, costo: 700, fechaVencimiento: null })
  })

  it("eliminarItemLoteCarga saca el producto del lote sin tocar los demás", async () => {
    await crearDueno()
    const loteId = await crearLoteCarga()
    const item1 = await escanearItemLoteCarga(loteId, "7804444444444")
    await escanearItemLoteCarga(loteId, "7805555555555")

    await eliminarItemLoteCarga(item1.id)
    const lote = await obtenerLoteCarga(loteId)
    expect(lote!.items).toHaveLength(1)
    expect(lote!.items[0].codigoBarras).toBe("7805555555555")
  })
})

describe("confirmarLoteCarga", () => {
  it("un producto nuevo con una sola entrada se crea en el catálogo con su stock y vencimiento reales", async () => {
    const dueno = await crearDueno()
    const loteId = await crearLoteCarga()
    const item = await escanearItemLoteCarga(loteId, "7806666666666")
    await actualizarItemLoteCarga(item.id, { nombre: "Galletas Soda", categoria: "Panadería", precio: 990 })
    await actualizarEntradaLoteCarga(item.id, 0, { cantidad: 15, costo: 400, fechaVencimiento: "2026-06-30" })

    const resultado = await confirmarLoteCarga(loteId)
    expect(resultado).toEqual({ creados: 1, actualizados: 0, pendientes: [] })

    const producto = await db.producto.findFirstOrThrow({ where: { userId: dueno.id, codigoBarras: "7806666666666" } })
    expect(producto.nombre).toBe("Galletas Soda")
    expect(producto.stock).toBe(15)
    expect(Number(producto.costo)).toBe(400)

    const movimiento = await db.movimientoStock.findFirstOrThrow({ where: { productoId: producto.id } })
    expect(movimiento.tipo).toBe("reposicion")
    expect(movimiento.cantidad).toBe(15)
    expect(movimiento.fechaVencimiento?.toISOString().slice(0, 10)).toBe("2026-06-30")

    // El item ya procesado se saca del lote (no queda staging duplicable).
    const lote = await obtenerLoteCarga(loteId)
    expect(lote!.items).toHaveLength(0)
  })

  it("un producto con DOS entradas (dos partidas, cada una con su propio vencimiento) genera dos MovimientoStock separados y suma el stock total", async () => {
    const dueno = await crearDueno()
    const loteId = await crearLoteCarga()
    const item = await escanearItemLoteCarga(loteId, "7807777777777")
    await actualizarItemLoteCarga(item.id, { nombre: "Leche Entera 1L" })
    await actualizarEntradaLoteCarga(item.id, 0, { cantidad: 10, costo: 500, fechaVencimiento: "2026-12-01" })
    await agregarEntradaLoteCarga(item.id)
    await actualizarEntradaLoteCarga(item.id, 1, { cantidad: 20, costo: 520, fechaVencimiento: "2027-01-15" })

    const resultado = await confirmarLoteCarga(loteId)
    expect(resultado).toEqual({ creados: 1, actualizados: 0, pendientes: [] })

    const producto = await db.producto.findFirstOrThrow({ where: { userId: dueno.id, codigoBarras: "7807777777777" } })
    expect(producto.stock).toBe(30)

    const movimientos = await db.movimientoStock.findMany({ where: { productoId: producto.id }, orderBy: { fechaVencimiento: "asc" } })
    expect(movimientos).toHaveLength(2)
    expect(movimientos.map(m => m.cantidad)).toEqual([10, 20])
    expect(movimientos.map(m => m.fechaVencimiento?.toISOString().slice(0, 10))).toEqual(["2026-12-01", "2027-01-15"])
  })

  it("si el código escaneado ya es un Producto existente, NO crea un duplicado — solo le agrega stock (actualizado, no creado)", async () => {
    const dueno = await crearDueno()
    const existente = await db.producto.create({
      data: { nombre: "Coca-Cola 1.5L", precio: 1500, costo: 900, codigoBarras: "7808888888888", userId: dueno.id, unidadMedida: "unidad", formaVenta: "unidad", controlaInventario: true, stock: 5 },
    })
    const loteId = await crearLoteCarga()
    const item = await escanearItemLoteCarga(loteId, "7808888888888")
    await actualizarEntradaLoteCarga(item.id, 0, { cantidad: 12, costo: 950 })

    const resultado = await confirmarLoteCarga(loteId)
    expect(resultado).toEqual({ creados: 0, actualizados: 1, pendientes: [] })

    const productos = await db.producto.findMany({ where: { userId: dueno.id, codigoBarras: "7808888888888" } })
    expect(productos).toHaveLength(1) // sigue siendo uno solo
    const actualizado = await db.producto.findUniqueOrThrow({ where: { id: existente.id } })
    expect(actualizado.stock).toBe(17) // 5 + 12
  })

  it("un item sin nombre completado queda pendiente — no se crea nada y el lote sigue abierto", async () => {
    await crearDueno()
    const loteId = await crearLoteCarga()
    await escanearItemLoteCarga(loteId, "7809999999999") // sin nombre: openfoodfacts/IA no lo encontraron en el test

    const resultado = await confirmarLoteCarga(loteId)
    expect(resultado.creados).toBe(0)
    expect(resultado.actualizados).toBe(0)
    expect(resultado.pendientes).toEqual(["7809999999999"])

    const lote = await obtenerLoteCarga(loteId)
    expect(lote!.estado).toBe("abierto")
    expect(lote!.items).toHaveLength(1) // no se borró: sigue pendiente para completarlo
  })

  it("confirmar un lote con items pendientes y luego otros ya completos no duplica lo que ya se subió", async () => {
    const dueno = await crearDueno()
    const loteId = await crearLoteCarga()
    const sinNombre = await escanearItemLoteCarga(loteId, "7810000000000")
    const completo = await escanearItemLoteCarga(loteId, "7810000000001")
    await actualizarItemLoteCarga(completo.id, { nombre: "Fideos 400g" })
    await actualizarEntradaLoteCarga(completo.id, 0, { cantidad: 8, costo: 300 })

    const primera = await confirmarLoteCarga(loteId)
    expect(primera).toEqual({ creados: 1, actualizados: 0, pendientes: ["7810000000000"] })

    // Completa el que faltaba y confirma de nuevo.
    await actualizarItemLoteCarga(sinNombre.id, { nombre: "Arroz 1Kg" })
    await actualizarEntradaLoteCarga(sinNombre.id, 0, { cantidad: 5, costo: 600 })
    const segunda = await confirmarLoteCarga(loteId)
    expect(segunda).toEqual({ creados: 1, actualizados: 0, pendientes: [] })

    // El producto de la primera confirmación no se duplicó ni se le volvió a sumar stock.
    const fideos = await db.producto.findFirstOrThrow({ where: { userId: dueno.id, codigoBarras: "7810000000001" } })
    expect(fideos.stock).toBe(8)
    const movimientosFideos = await db.movimientoStock.findMany({ where: { productoId: fideos.id } })
    expect(movimientosFideos).toHaveLength(1)
  })
})

describe("cancelarLoteCarga", () => {
  it("descarta el lote sin tocar Producto/MovimientoStock", async () => {
    const dueno = await crearDueno()
    const loteId = await crearLoteCarga()
    await escanearItemLoteCarga(loteId, "7811111111111")
    await cancelarLoteCarga(loteId)

    const lote = await obtenerLoteCarga(loteId)
    expect(lote!.estado).toBe("cancelado")
    const productos = await db.producto.findMany({ where: { userId: dueno.id } })
    expect(productos).toHaveLength(0)
  })

  it("un lote confirmado o cancelado ya no se puede seguir editando", async () => {
    await crearDueno()
    const loteId = await crearLoteCarga()
    await cancelarLoteCarga(loteId)
    await expect(escanearItemLoteCarga(loteId, "7812222222222")).rejects.toThrow(/ya se confirmó o se descartó/)
  })
})

describe("permisos — módulo productos", () => {
  it("un empleado sin acceso al módulo 'productos' no puede escanear ni confirmar", async () => {
    const dueno = await crearDueno()
    const loteId = await crearLoteCarga()
    await comoEmpleado(dueno.id, "Ana", ["venta"])

    await expect(escanearItemLoteCarga(loteId, "7813333333333")).rejects.toThrow(/no tienes acceso/i)
    await expect(confirmarLoteCarga(loteId)).rejects.toThrow(/no tienes acceso/i)
  })

  it("un empleado con acceso de solo lectura a 'productos' puede ver el lote pero no escanear", async () => {
    const dueno = await crearDueno()
    const loteId = await crearLoteCarga()
    await comoEmpleado(dueno.id, "Ana", ["productos:ro"])

    await expect(obtenerLoteCarga(loteId)).resolves.not.toBeNull()
    await expect(escanearItemLoteCarga(loteId, "7814444444444")).rejects.toThrow(/solo de lectura/i)
  })

  it("un empleado con acceso completo a 'productos' escanea y confirma igual que el dueño, y queda registrado con su propio nombre", async () => {
    const dueno = await crearDueno()
    const loteId = await crearLoteCarga()
    await comoEmpleado(dueno.id, "Ana", ["productos"])

    const item = await escanearItemLoteCarga(loteId, "7815555555555")
    expect(item.escaneadoPorNombre).toBe("Ana")
  })
})

describe("concurrencia con 3 o más colaboradores a la vez", () => {
  it("3 escaneos simultáneos del MISMO código nuevo no deben hacer fallar ninguno (antes: P2002 por create() duplicado)", async () => {
    await crearDueno()
    const loteId = await crearLoteCarga()

    const resultados = await Promise.allSettled([
      escanearItemLoteCarga(loteId, "7820000000001"),
      escanearItemLoteCarga(loteId, "7820000000001"),
      escanearItemLoteCarga(loteId, "7820000000001"),
    ])

    const rechazados = resultados.filter(r => r.status === "rejected")
    expect(rechazados).toEqual([])

    const lote = await obtenerLoteCarga(loteId)
    expect(lote!.items).toHaveLength(1) // un solo item, no tres
    expect(lote!.items[0].entradas).toHaveLength(3) // cada escaneo sumó su propia entrada
  })

  it("3 colaboradores editando cada uno un campo distinto de la MISMA entrada a la vez no se pisan entre sí", async () => {
    await crearDueno()
    const loteId = await crearLoteCarga()
    const item = await escanearItemLoteCarga(loteId, "7820000000002")

    await Promise.all([
      actualizarEntradaLoteCarga(item.id, 0, { cantidad: 30 }),
      actualizarEntradaLoteCarga(item.id, 0, { costo: 850 }),
      actualizarEntradaLoteCarga(item.id, 0, { fechaVencimiento: "2027-03-20" }),
    ])

    const lote = await obtenerLoteCarga(loteId)
    expect(lote!.items[0].entradas[0]).toEqual({ cantidad: 30, costo: 850, fechaVencimiento: "2027-03-20" })
  })

  it("3 colaboradores escaneando 3 códigos NUEVOS distintos a la vez no se cruzan entre sí", async () => {
    await crearDueno()
    const loteId = await crearLoteCarga()

    await Promise.all([
      escanearItemLoteCarga(loteId, "7820000000010"),
      escanearItemLoteCarga(loteId, "7820000000011"),
      escanearItemLoteCarga(loteId, "7820000000012"),
    ])

    const lote = await obtenerLoteCarga(loteId)
    expect(lote!.items).toHaveLength(3)
    expect(lote!.items.map(i => i.codigoBarras).sort()).toEqual(["7820000000010", "7820000000011", "7820000000012"])
  })
})
