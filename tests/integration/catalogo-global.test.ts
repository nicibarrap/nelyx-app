import { describe, it, expect } from "vitest"
import { db } from "@/lib/db"
import { registrarProductoGlobal, obtenerProductoGlobal } from "@/lib/catalogo-global"

describe("registrarProductoGlobal / obtenerProductoGlobal", () => {
  it("guarda un código nuevo con su emoji calculado por palabra clave", async () => {
    await registrarProductoGlobal("7801111111111", "Desodorante Rexona Men", "Limpieza")
    const fila = await obtenerProductoGlobal("7801111111111")
    expect(fila).toEqual({ nombre: "Desodorante Rexona Men", categoria: "Limpieza", emoji: expect.any(String) })
  })

  it("guarda null de emoji cuando ninguna palabra clave acierta (nunca el 📦 genérico)", async () => {
    await registrarProductoGlobal("7801111111112", "Xyzqq Producto Rarísimo", null)
    const fila = await obtenerProductoGlobal("7801111111112")
    expect(fila?.emoji).toBeNull()
  })

  it('"primero en escribir, gana" — un segundo registro con nombre distinto NO pisa el primero', async () => {
    await registrarProductoGlobal("7802222222222", "Yogurt Colun Frutilla", "Lácteos")
    await registrarProductoGlobal("7802222222222", "Yogur Colún Frutilla Mal Escrito", "Otros")

    const fila = await obtenerProductoGlobal("7802222222222")
    expect(fila?.nombre).toBe("Yogurt Colun Frutilla")
    expect(fila?.categoria).toBe("Lácteos")
  })

  it("no hace nada (ni lanza) si falta el código de barras o el nombre", async () => {
    await expect(registrarProductoGlobal(null, "Algo", null)).resolves.toBeUndefined()
    await expect(registrarProductoGlobal("", "Algo", null)).resolves.toBeUndefined()
    await expect(registrarProductoGlobal("7803333333333", "   ", null)).resolves.toBeUndefined()
    expect(await obtenerProductoGlobal("7803333333333")).toBeNull()
  })

  it("obtenerProductoGlobal devuelve null para un código que nunca se registró", async () => {
    expect(await obtenerProductoGlobal("7804444444444")).toBeNull()
  })

  it("no es una tabla por cuenta — dos cuentas distintas comparten la misma fila", async () => {
    const duenoA = await db.user.create({ data: { nombre: "Negocio A", email: `a-${Math.random()}@nelyx.cl`, password: "x", rol: "USER" } })
    const duenoB = await db.user.create({ data: { nombre: "Negocio B", email: `b-${Math.random()}@nelyx.cl`, password: "x", rol: "USER" } })
    await registrarProductoGlobal("7805555555555", "Jabón Dove", "Limpieza")
    // Nada de lo que pasa acá depende de qué cuenta llamó — es información
    // del producto, no del negocio.
    expect(await obtenerProductoGlobal("7805555555555")).toEqual({ nombre: "Jabón Dove", categoria: "Limpieza", emoji: expect.any(String) })
    await db.user.deleteMany({ where: { id: { in: [duenoA.id, duenoB.id] } } })
  })
})
