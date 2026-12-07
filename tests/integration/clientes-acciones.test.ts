import { describe, it, expect, vi } from "vitest"
import { db } from "@/lib/db"
import { crearCliente, actualizarCliente, toggleActivoCliente, registrarVenta, registrarCambioProducto } from "@/app/actions/acciones"
import { registrarMovimientoStock } from "@/lib/stock"

// Mismos stubs que productos-duplicados.test.ts / cambio-producto.test.ts.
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

async function crearProducto(userId: string, nombre: string, costo: number, precio: number) {
  return db.producto.create({
    data: { userId, nombre, controlaInventario: true, stock: 0, costo, precio, unidadMedida: "unidad", formaVenta: "unidad" },
  })
}

function formData(campos: Record<string, string>) {
  const fd = new FormData()
  for (const [k, v] of Object.entries(campos)) fd.set(k, v)
  return fd
}

describe("crearCliente — nombre duplicado", () => {
  it("no deja crear dos clientes activos con el mismo nombre+apellido (insensible a mayúsculas)", async () => {
    const user = await crearUsuario()
    await crearCliente(formData({ nombre: "Juan", apellido: "Pérez" }))

    const resultado = await crearCliente(formData({ nombre: "JUAN", apellido: "pérez" }))
    expect(resultado).toEqual({ ok: false, error: expect.stringMatching(/ya tienes un cliente llamado/i) })

    const clientes = await db.cliente.findMany({ where: { userId: user.id } })
    expect(clientes).toHaveLength(1)
  })

  it("no confunde a dos personas distintas que comparten solo el nombre de pila", async () => {
    await crearUsuario()
    await crearCliente(formData({ nombre: "Juan", apellido: "Pérez" }))

    await expect(crearCliente(formData({ nombre: "Juan", apellido: "Soto" }))).resolves.toEqual({ ok: true })
    await expect(crearCliente(formData({ nombre: "Juan" }))).resolves.toEqual({ ok: true })

    const clientes = await db.cliente.findMany({ where: { nombre: "Juan" } })
    expect(clientes).toHaveLength(3)
  })

  it("sí deja reusar el nombre de un cliente que ya se desactivó", async () => {
    await crearUsuario()
    await crearCliente(formData({ nombre: "Juan", apellido: "Pérez" }))
    const original = await db.cliente.findFirstOrThrow({ where: { nombre: "Juan" } })
    await toggleActivoCliente(original.id, false)

    await expect(crearCliente(formData({ nombre: "Juan", apellido: "Pérez" }))).resolves.toEqual({ ok: true })
    const activos = await db.cliente.findMany({ where: { userId: original.userId, activo: true } })
    expect(activos).toHaveLength(1)
  })
})

describe("actualizarCliente — nombre duplicado", () => {
  it("no deja renombrar un cliente para que choque con otro ya activo", async () => {
    await crearUsuario()
    await crearCliente(formData({ nombre: "Juan", apellido: "Pérez" }))
    await crearCliente(formData({ nombre: "María", apellido: "Soto" }))
    const maria = await db.cliente.findFirstOrThrow({ where: { nombre: "María" } })

    const resultado = await actualizarCliente(maria.id, formData({ nombre: "JUAN", apellido: "PÉREZ" }))
    expect(resultado).toEqual({ ok: false, error: expect.stringMatching(/no puedes dejar dos con el mismo nombre/i) })
  })

  it("deja guardar un cliente sin tocarle el nombre (no choca consigo mismo)", async () => {
    await crearUsuario()
    await crearCliente(formData({ nombre: "Juan", apellido: "Pérez" }))
    const juan = await db.cliente.findFirstOrThrow({ where: { nombre: "Juan" } })

    await expect(actualizarCliente(juan.id, formData({ nombre: "Juan", apellido: "Pérez", telefono: "+56912345678" }))).resolves.toEqual({ ok: true })
    const actualizado = await db.cliente.findUniqueOrThrow({ where: { id: juan.id } })
    expect(actualizado.telefono).toBe("+56912345678")
  })
})

describe("Clientes — Total comprado neteando DEVOLUCION (mismo criterio que app/dashboard/clientes/page.tsx)", () => {
  // Replica exactamente la reducción de totalContado de clientes/page.tsx:
  // VENTA y DEVOLUCION entran al total (la DEVOLUCION ya viene con monto
  // negativo), pero solo VENTA cuenta como "compra".
  function totalCompradoDesdeMovimientos(movs: Array<{ tipo: string; monto: unknown }>) {
    return movs.filter(m => m.tipo === "VENTA" || m.tipo === "DEVOLUCION").reduce((a, m) => a + Number(m.monto), 0)
  }

  it("un Cambio de producto no infla el total comprado del cliente — debe quedar en el monto neto (el precio del producto final), no en venta+devolución sumadas sin netear", async () => {
    const user = await crearUsuario()
    const cliente = await db.cliente.create({ data: { userId: user.id, nombre: "Ana", apellido: "Rojas" } })
    const vinoChico = await crearProducto(user.id, "Vino chico", 5000, 15000)
    const vinoGrande = await crearProducto(user.id, "Vino grande", 8000, 35000)
    await registrarMovimientoStock({ productoId: vinoChico.id, userId: user.id, tipo: "reposicion", cantidad: 5, fechaVencimiento: new Date("2026-12-01") })
    await registrarMovimientoStock({ productoId: vinoGrande.id, userId: user.id, tipo: "reposicion", cantidad: 5, fechaVencimiento: new Date("2026-12-01") })

    await registrarVenta([{ productoId: vinoChico.id, nombre: vinoChico.nombre, precio: 15000, cantidad: 1 }], new Date().toISOString(), undefined, cliente.id)
    const ventaOriginal = await db.movimiento.findFirstOrThrow({ where: { userId: user.id, tipo: "VENTA", productoId: vinoChico.id } })

    // El cliente cambia el vino chico ($15.000) por el grande ($35.000). La
    // devolución (-$15.000) cancela exactamente la venta original, así que
    // lo que le queda en el bolsillo al cliente — y lo único que debe
    // contar como "comprado" — es el precio del producto final: $35.000.
    // Sin el fix, la DEVOLUCION se excluía del todo y el total quedaba en
    // $50.000 (venta original + venta nueva, ambas sumadas sin netear).
    const resultadoCambio = await registrarCambioProducto(
      ventaOriginal.id,
      [{ productoId: vinoGrande.id, nombre: vinoGrande.nombre, precio: 35000, cantidad: 1 }],
      new Date().toISOString(), cliente.id, "Efectivo",
    )
    expect(resultadoCambio.ok).toBe(true)

    const movs = await db.movimiento.findMany({ where: { clienteId: cliente.id }, select: { tipo: true, monto: true } })
    expect(totalCompradoDesdeMovimientos(movs)).toBe(35000)

    // Sin el fix (filtrando solo "VENTA", sin netear la devolución), el
    // mismo historial habría dado $50.000 — queda documentado el contraste.
    const totalSinFix = movs.filter(m => m.tipo === "VENTA").reduce((a, m) => a + Number(m.monto), 0)
    expect(totalSinFix).toBe(50000)
  })

  it("el KPI global 'Ventas este mes' tampoco se infla con un Cambio de producto — mismo bug, misma página", async () => {
    const user = await crearUsuario()
    const cliente = await db.cliente.create({ data: { userId: user.id, nombre: "Luis", apellido: "Vera" } })
    const vinoChico = await crearProducto(user.id, "Vino chico", 5000, 15000)
    const vinoGrande = await crearProducto(user.id, "Vino grande", 8000, 35000)
    await registrarMovimientoStock({ productoId: vinoChico.id, userId: user.id, tipo: "reposicion", cantidad: 5, fechaVencimiento: new Date("2026-12-01") })
    await registrarMovimientoStock({ productoId: vinoGrande.id, userId: user.id, tipo: "reposicion", cantidad: 5, fechaVencimiento: new Date("2026-12-01") })

    await registrarVenta([{ productoId: vinoChico.id, nombre: vinoChico.nombre, precio: 15000, cantidad: 1 }], new Date().toISOString(), undefined, cliente.id)
    const ventaOriginal = await db.movimiento.findFirstOrThrow({ where: { userId: user.id, tipo: "VENTA", productoId: vinoChico.id } })
    await registrarCambioProducto(
      ventaOriginal.id,
      [{ productoId: vinoGrande.id, nombre: vinoGrande.nombre, precio: 35000, cantidad: 1 }],
      new Date().toISOString(), cliente.id, "Efectivo",
    )

    // Replica exactamente la query + reducción de "Ventas este mes" en
    // clientes/page.tsx (movsMes / totalVentasMes).
    const hoy = new Date()
    const inicioMes = new Date(hoy.getFullYear(), hoy.getMonth(), 1)
    const movsMes = await db.movimiento.findMany({
      where: { userId: user.id, tipo: { in: ["VENTA", "DEVOLUCION"] }, fecha: { gte: inicioMes }, clienteId: { not: null } },
      select: { monto: true },
    })
    const totalVentasMes = movsMes.reduce((a, m) => a + Number(m.monto), 0)
    expect(totalVentasMes).toBe(35000)
  })
})
