import { describe, it, expect, vi } from "vitest"
import { db } from "@/lib/db"
import { crearProducto, actualizarProducto, importarProductosMasivo } from "@/app/actions/acciones"
import { crearLoteCarga, escanearItemLoteCarga, actualizarItemLoteCarga, actualizarEntradaLoteCarga, confirmarLoteCarga } from "@/app/actions/lote-carga-acciones"
import { obtenerProductoGlobal } from "@/lib/catalogo-global"

// Confirma que cada camino real por el que un producto puede quedar
// creado/nombrado (wizard, edición, importación masiva, carga
// colaborativa) alimenta el catálogo global — ver el comentario de
// CatalogoProducto en schema.prisma. Mismos stubs que
// productos-duplicados.test.ts / lote-carga-acciones.test.ts.
let sesionActual: { user: { id: string; esEmpleado: boolean; name: string } } | null = null
vi.mock("@/lib/auth", () => ({ auth: vi.fn(() => Promise.resolve(sesionActual)) }))
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }))

// confirmarLoteCarga llama a escanearItemLoteCarga, que sin esto golpearía
// APIs externas reales (Open Food Facts, UPCitemdb, Wikidata) por cada
// código de prueba — el nombre real lo pone actualizarItemLoteCarga antes
// de confirmar, así que el resultado de la búsqueda externa no importa.
vi.stubGlobal("fetch", vi.fn(() => Promise.resolve({ ok: false } as Response)))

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

describe("el catálogo global se alimenta desde cada flujo real de creación/edición", () => {
  it("crearProducto (wizard manual) con código de barras queda en el catálogo global", async () => {
    await crearUsuario()
    await crearProducto(formData({ nombre: "Desodorante Axe", precio: "2000", costo: "1200", categoria: "Limpieza", codigoBarras: "7850000000001" }))
    expect(await obtenerProductoGlobal("7850000000001")).toEqual({ nombre: "Desodorante Axe", categoria: "Limpieza", emoji: expect.any(String) })
  })

  it("crearProducto SIN código de barras no crea ninguna fila (nada que indexar)", async () => {
    await crearUsuario()
    const antes = await db.catalogoProducto.count()
    await crearProducto(formData({ nombre: "Producto sin código", precio: "1000", costo: "500" }))
    expect(await db.catalogoProducto.count()).toBe(antes)
  })

  it("actualizarProducto: agregarle un código de barras después de creado también lo suma al catálogo global", async () => {
    await crearUsuario()
    await crearProducto(formData({ nombre: "Shampoo Head & Shoulders", precio: "3000", costo: "1800" }))
    const prod = await db.producto.findFirstOrThrow({ where: { nombre: "Shampoo Head & Shoulders" } })
    expect(await obtenerProductoGlobal("7850000000002")).toBeNull()

    await actualizarProducto(prod.id, formData({
      nombre: "Shampoo Head & Shoulders", precio: "3000", costo: "1800",
      inventarioActivo: "1", codigoBarras: "7850000000002", unidadMedida: "unidad", formaVenta: "unidad",
    }))

    expect((await obtenerProductoGlobal("7850000000002"))?.nombre).toBe("Shampoo Head & Shoulders")
  })

  it("importarProductosMasivo (Excel) también alimenta el catálogo global por cada fila con código", async () => {
    await crearUsuario()
    await importarProductosMasivo([
      { nombre: "Jabón Dove", categoria: "Limpieza", sku: null, codigoBarras: "7850000000003", precio: 1500, costo: 900, formaVenta: "unidad", stock: 0, stockMinimo: 0, descripcion: null },
    ])
    expect((await obtenerProductoGlobal("7850000000003"))?.nombre).toBe("Jabón Dove")
  })

  it("confirmarLoteCarga (carga colaborativa) alimenta el catálogo global al crear el producto real", async () => {
    await crearUsuario()
    const loteId = await crearLoteCarga()
    const item = await escanearItemLoteCarga(loteId, "7850000000004")
    await actualizarItemLoteCarga(item.id, { nombre: "Cloro Clorinda", categoria: "Limpieza" })
    await actualizarEntradaLoteCarga(item.id, 0, { cantidad: 10, costo: 800 })

    await confirmarLoteCarga(loteId)

    expect((await obtenerProductoGlobal("7850000000004"))?.nombre).toBe("Cloro Clorinda")
  })
})
