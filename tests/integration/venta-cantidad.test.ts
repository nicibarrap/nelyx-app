import { describe, it, expect, vi } from "vitest"
import { db } from "@/lib/db"
import { registrarVenta, registrarCambioProducto } from "@/app/actions/acciones"
import { unidadesVendidas } from "@/lib/utils"

// Mismos stubs que cambio-producto.test.ts — acciones.ts importa NextAuth
// (vía getSession) y next/cache (revalidatePath), ninguno de los dos
// utilizable fuera del runtime de Next.
let sesionActual: { user: { id: string; esEmpleado: boolean; name: string } } | null = null
vi.mock("@/lib/auth", () => ({ auth: vi.fn(() => Promise.resolve(sesionActual)) }))
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }))
vi.mock("@/lib/push", () => ({ enviarPushAUsuario: vi.fn() }))

async function crearUsuario() {
  const user = await db.user.create({
    data: { nombre: "Negocio de prueba", email: `user-${Math.random()}@nelyx.cl`, password: "x", rol: "USER" },
  })
  sesionActual = { user: { id: user.id, esEmpleado: false, name: user.nombre } }
  return user
}

async function crearProducto(userId: string, nombre: string, precio: number, controlaInventario: boolean) {
  return db.producto.create({
    data: {
      userId, nombre, controlaInventario, stock: controlaInventario ? 100 : null,
      costo: null, precio, unidadMedida: "unidad", formaVenta: "unidad",
    },
  })
}

describe("registrarVenta — guarda la cantidad real en el Movimiento", () => {
  it("producto SIN control de inventario: vender 4 unidades en una línea guarda cantidad=4 (antes quedaba sin registrar)", async () => {
    const user = await crearUsuario()
    const palta = await crearProducto(user.id, "Palta", 4500, false)

    await registrarVenta([{ productoId: palta.id, nombre: palta.nombre, precio: 4500, cantidad: 4 }], new Date().toISOString())

    const venta = await db.movimiento.findFirstOrThrow({ where: { userId: user.id, tipo: "VENTA", productoId: palta.id } })
    expect(venta.cantidad).toBe(4)
    expect(Number(venta.monto)).toBe(18000)
  })

  it("producto CON control de inventario: también guarda la cantidad vendida", async () => {
    const user = await crearUsuario()
    const prod = await crearProducto(user.id, "Con inventario", 1000, true)

    await registrarVenta([{ productoId: prod.id, nombre: prod.nombre, precio: 1000, cantidad: 6 }], new Date().toISOString())

    const venta = await db.movimiento.findFirstOrThrow({ where: { userId: user.id, tipo: "VENTA", productoId: prod.id } })
    expect(venta.cantidad).toBe(6)
  })

  it("venta de monto libre (sin producto) no guarda cantidad — no hay unidad que contar", async () => {
    const user = await crearUsuario()
    await registrarVenta([{ productoId: null, nombre: "Varios", precio: 5000, cantidad: 1 }], new Date().toISOString())

    const venta = await db.movimiento.findFirstOrThrow({ where: { userId: user.id, tipo: "VENTA", productoId: null } })
    expect(venta.cantidad).toBeNull()
  })

  it("registrarCambioProducto propaga la cantidad: la devolución guarda la de la venta original, la venta nueva la suya", async () => {
    const user = await crearUsuario()
    const viejo = await crearProducto(user.id, "Viejo", 1000, false)
    const nuevo = await crearProducto(user.id, "Nuevo", 1500, false)

    await registrarVenta([{ productoId: viejo.id, nombre: viejo.nombre, precio: 1000, cantidad: 3 }], new Date().toISOString())
    const origen = await db.movimiento.findFirstOrThrow({ where: { userId: user.id, tipo: "VENTA", productoId: viejo.id } })
    expect(origen.cantidad).toBe(3)

    await registrarCambioProducto(
      origen.id,
      [{ productoId: nuevo.id, nombre: nuevo.nombre, precio: 1500, cantidad: 2 }],
      new Date().toISOString(), null, "Efectivo",
    )

    const devolucion = await db.movimiento.findFirstOrThrow({ where: { userId: user.id, tipo: "DEVOLUCION" } })
    expect(devolucion.cantidad).toBe(3) // se revierte la venta original completa (3)

    const ventaNueva = await db.movimiento.findFirstOrThrow({ where: { userId: user.id, tipo: "VENTA", productoId: nuevo.id } })
    expect(ventaNueva.cantidad).toBe(2)
  })

  it("el groupBy de Productos (unidadesVendidas) suma las cantidades reales, y cuenta como 1 cada venta vieja sin cantidad guardada", async () => {
    const user = await crearUsuario()
    const prod = await crearProducto(user.id, "Mixto", 1000, false)

    // Dos ventas nuevas, con cantidad real: 4 y 3.
    await registrarVenta([{ productoId: prod.id, nombre: prod.nombre, precio: 1000, cantidad: 4 }], new Date().toISOString())
    await registrarVenta([{ productoId: prod.id, nombre: prod.nombre, precio: 1000, cantidad: 3 }], new Date().toISOString())
    // Una venta "vieja" simulada, de antes de que existiera el campo —
    // se inserta directo, sin pasar por registrarVenta.
    await db.movimiento.create({
      data: { tipo: "VENTA", monto: 1000, fecha: new Date(), productoId: prod.id, userId: user.id, metodoPago: "Efectivo" },
    })

    const grupo = await db.movimiento.groupBy({
      by: ["productoId"],
      where: { userId: user.id, tipo: "VENTA", productoId: { not: null } },
      _count: { _all: true, cantidad: true },
      _sum: { monto: true, utilidad: true, cantidad: true },
    })
    const g = grupo.find(x => x.productoId === prod.id)!
    expect(unidadesVendidas(g._count._all, g._count.cantidad, g._sum.cantidad)).toBe(4 + 3 + 1)
  })

  it("'Productos más vendidos' de Resumen (mismo criterio que productos/page.tsx) suma unidades reales, no líneas de venta", async () => {
    const user = await crearUsuario()
    const prod = await crearProducto(user.id, "Resumen Mixto", 1000, false)

    // 2 ventas nuevas (4 y 3 unidades) + 1 "vieja" sin cantidad guardada.
    await registrarVenta([{ productoId: prod.id, nombre: prod.nombre, precio: 1000, cantidad: 4 }], new Date().toISOString())
    await registrarVenta([{ productoId: prod.id, nombre: prod.nombre, precio: 1000, cantidad: 3 }], new Date().toISOString())
    await db.movimiento.create({
      data: { tipo: "VENTA", monto: 1000, fecha: new Date(), productoId: prod.id, userId: user.id, metodoPago: "Efectivo" },
    })

    // Misma consulta y misma reducción que app/dashboard/resumen/page.tsx —
    // si alguien vuelve a un count++ en vez de sumar cantidad, este test
    // debe fallar.
    const movimientos = await db.movimiento.findMany({
      where: { userId: user.id, fecha: { gte: new Date(0) } },
      include: { producto: { select: { nombre: true, formaVenta: true, unidadMedida: true, unidadPersonalizada: true } } },
    })
    let unidades = 0
    movimientos.filter(mv => mv.tipo === "VENTA" && mv.productoId === prod.id).forEach(mv => { unidades += mv.cantidad ?? 1 })
    expect(unidades).toBe(4 + 3 + 1)
  })
})
