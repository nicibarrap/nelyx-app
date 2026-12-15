import { describe, it, expect, vi } from "vitest"
import { db } from "@/lib/db"
import { crearProducto, actualizarProducto, importarProductosMasivo } from "@/app/actions/acciones"

// Confirma que el emoji de un producto queda guardado (y no solo
// recalculado en vivo cada vez) por los tres caminos de creación/edición —
// ver el comentario de crearProducto en acciones.ts sobre por qué antes
// solo la categoría quedaba guardada. Mismos stubs que
// productos-duplicados.test.ts.
let sesionActual: { user: { id: string; esEmpleado: boolean; name: string } } | null = null
vi.mock("@/lib/auth", () => ({ auth: vi.fn(() => Promise.resolve(sesionActual)) }))
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }))

async function crearUsuario() {
  const user = await db.user.create({
    data: { nombre: "Negocio de prueba", email: `user-${Math.random()}@nelyx.cl`, password: "x", rol: "USER" },
  })
  sesionActual = { user: { id: user.id, esEmpleado: false, name: user.nombre } }
  return user
}

function formData(campos: Record<string, string>) {
  const fd = new FormData()
  for (const [k, v] of Object.entries(campos)) fd.set(k, v)
  return fd
}

describe("crearProducto guarda el emoji", () => {
  it("usa el emoji enviado desde el formulario, no uno genérico por categoría", async () => {
    await crearUsuario()
    await crearProducto(formData({ nombre: "Producto raro XYZ", precio: "1000", costo: "500", categoria: "Otros", emoji: "🦄" }))
    const producto = await db.producto.findFirstOrThrow({ where: { nombre: "Producto raro XYZ" } })
    expect(producto.emoji).toBe("🦄")
  })

  it("si no llega emoji desde el formulario, lo calcula por palabra clave del nombre", async () => {
    await crearUsuario()
    await crearProducto(formData({ nombre: "Leche Entera Soprole", precio: "1200", costo: "800" }))
    const producto = await db.producto.findFirstOrThrow({ where: { nombre: "Leche Entera Soprole" } })
    expect(producto.emoji).toBe("🥛")
  })
})

describe("actualizarProducto permite cambiar el emoji", () => {
  it("guarda el nuevo emoji al editar", async () => {
    await crearUsuario()
    await crearProducto(formData({ nombre: "Producto editable", precio: "1000", costo: "500" }))
    const prod = await db.producto.findFirstOrThrow({ where: { nombre: "Producto editable" } })

    await actualizarProducto(prod.id, formData({ nombre: "Producto editable", precio: "1000", costo: "500", emoji: "🐙" }))

    const actualizado = await db.producto.findUniqueOrThrow({ where: { id: prod.id } })
    expect(actualizado.emoji).toBe("🐙")
  })
})

describe("importarProductosMasivo guarda el emoji por fila", () => {
  it("usa el emoji de la fila cuando viene en el Excel", async () => {
    await crearUsuario()
    await importarProductosMasivo([
      { nombre: "Producto importado con emoji", categoria: null, sku: null, codigoBarras: null, precio: 1000, costo: 500, formaVenta: "unidad", stock: 0, stockMinimo: 0, descripcion: null, emoji: "🎈" },
    ])
    const producto = await db.producto.findFirstOrThrow({ where: { nombre: "Producto importado con emoji" } })
    expect(producto.emoji).toBe("🎈")
  })

  it("si la fila no trae emoji, lo calcula igual que la creación manual", async () => {
    await crearUsuario()
    await importarProductosMasivo([
      { nombre: "Manzanas Royal Gala", categoria: null, sku: null, codigoBarras: null, precio: 1000, costo: 500, formaVenta: "unidad", stock: 0, stockMinimo: 0, descripcion: null },
    ])
    const producto = await db.producto.findFirstOrThrow({ where: { nombre: "Manzanas Royal Gala" } })
    expect(producto.emoji).toBe("🍎")
  })
})
