import { describe, it, expect, vi, afterEach } from "vitest"
import { db } from "@/lib/db"
import { buscarProductoPorCodigoBarras } from "@/app/actions/openfoodfacts-acciones"
import { registrarProductoGlobal, obtenerProductoGlobal } from "@/lib/catalogo-global"

let sesionActual: { user: { id: string; esEmpleado: boolean; name: string } } | null = null
vi.mock("@/lib/auth", () => ({ auth: vi.fn(() => Promise.resolve(sesionActual)) }))

async function crearDueno() {
  const user = await db.user.create({
    data: { nombre: "Negocio de prueba", email: `user-${Math.random()}@nelyx.cl`, password: "x", rol: "USER" },
  })
  sesionActual = { user: { id: user.id, esEmpleado: false, name: user.nombre } }
  return user
}

afterEach(() => { vi.unstubAllGlobals() })

describe("buscarProductoPorCodigoBarras", () => {
  it("exige una sesión activa", async () => {
    sesionActual = null
    await expect(buscarProductoPorCodigoBarras("7801234567890")).rejects.toThrow(/no autorizado/i)
  })

  it("si el código ya está en el catálogo global, lo devuelve SIN llamar a ninguna fuente externa", async () => {
    await crearDueno()
    await registrarProductoGlobal("7811111111111", "Desodorante Rexona Men", "Limpieza")
    const fetchMock = vi.fn()
    vi.stubGlobal("fetch", fetchMock)

    const resultado = await buscarProductoPorCodigoBarras("7811111111111")

    expect(resultado?.nombre).toBe("Desodorante Rexona Men")
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it("si Open Food Facts lo reconoce, el resultado queda guardado en el catálogo global para la próxima vez", async () => {
    await crearDueno()
    vi.stubGlobal("fetch", vi.fn((url: string) => {
      if (url.includes("openfoodfacts.org")) {
        return Promise.resolve({
          ok: true,
          json: () => Promise.resolve({
            status: 1,
            product: { product_name_es: "Leche Entera 1L", brands: "Soprole", categories_tags: ["en:dairies", "en:milks"] },
          }),
        } as Response)
      }
      return Promise.resolve({ ok: false } as Response)
    }))

    const resultado = await buscarProductoPorCodigoBarras("7822222222222")
    expect(resultado?.nombre).toBe("Soprole Leche Entera 1L")

    const guardado = await obtenerProductoGlobal("7822222222222")
    expect(guardado?.nombre).toBe("Soprole Leche Entera 1L")
  })

  it("si ninguna fuente de Open Facts reconoce el código, cae a UPCitemdb", async () => {
    await crearDueno()
    vi.stubGlobal("fetch", vi.fn((url: string) => {
      if (url.includes("openfoodfacts.org") || url.includes("openbeautyfacts.org") || url.includes("openproductsfacts.org")) {
        return Promise.resolve({ ok: true, json: () => Promise.resolve({ status: 0 }) } as Response)
      }
      if (url.includes("upcitemdb.com")) {
        return Promise.resolve({ ok: true, json: () => Promise.resolve({ items: [{ title: "Producto Genérico UPC" }] }) } as Response)
      }
      return Promise.resolve({ ok: false } as Response)
    }))

    const resultado = await buscarProductoPorCodigoBarras("7833333333333")
    expect(resultado?.nombre).toBe("Producto Genérico UPC")
    expect((await obtenerProductoGlobal("7833333333333"))?.nombre).toBe("Producto Genérico UPC")
  })

  it("si ninguna fuente reconoce nada, devuelve null y no guarda nada en el catálogo global", async () => {
    await crearDueno()
    vi.stubGlobal("fetch", vi.fn(() => Promise.resolve({ ok: false } as Response)))

    const resultado = await buscarProductoPorCodigoBarras("7844444444444")
    expect(resultado).toBeNull()
    expect(await obtenerProductoGlobal("7844444444444")).toBeNull()
  })
})
