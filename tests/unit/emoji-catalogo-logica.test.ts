import { describe, it, expect } from "vitest"
import { CATALOGO_EMOJI, buscarEnCatalogoEmoji } from "@/lib/emoji-catalogo"

describe("CATALOGO_EMOJI (selector manual)", () => {
  it("no tiene ningún emoji repetido entre categorías", () => {
    const vistos = new Set<string>()
    const repetidos: string[] = []
    for (const entrada of CATALOGO_EMOJI) {
      if (vistos.has(entrada.emoji)) repetidos.push(entrada.emoji)
      vistos.add(entrada.emoji)
    }
    expect(repetidos).toEqual([])
  })

  it("cada entrada tiene al menos una palabra clave", () => {
    expect(CATALOGO_EMOJI.every(e => e.palabras.length > 0)).toBe(true)
  })

  it("tiene un tamaño razonable (ni vacío ni todo el estándar Unicode)", () => {
    expect(CATALOGO_EMOJI.length).toBeGreaterThan(100)
    expect(CATALOGO_EMOJI.length).toBeLessThan(500)
  })
})

describe("buscarEnCatalogoEmoji", () => {
  it("encuentra por palabra exacta", () => {
    const resultados = buscarEnCatalogoEmoji("ropa")
    expect(resultados.map(r => r.emoji)).toContain("👕")
  })

  it("ignora acentos y mayúsculas", () => {
    expect(buscarEnCatalogoEmoji("PANTALÓN").map(r => r.emoji)).toContain("👖")
    expect(buscarEnCatalogoEmoji("pantalon").map(r => r.emoji)).toContain("👖")
  })

  it("encuentra por substring parcial (sin exigir borde de palabra)", () => {
    expect(buscarEnCatalogoEmoji("manz").map(r => r.emoji)).toContain("🍎")
  })

  it("sin búsqueda, devuelve todo (o todo lo de la categoría filtrada)", () => {
    expect(buscarEnCatalogoEmoji("").length).toBe(CATALOGO_EMOJI.length)
    const soloRopa = buscarEnCatalogoEmoji("", "Ropa y calzado")
    expect(soloRopa.length).toBeGreaterThan(0)
    expect(soloRopa.every(e => e.categoria === "Ropa y calzado")).toBe(true)
  })

  it("una palabra sin coincidencias devuelve una lista vacía", () => {
    expect(buscarEnCatalogoEmoji("xyzqwerty123")).toEqual([])
  })

  // Regresión: buscar el nombre de una categoría (lo más natural cuando no
  // se conoce una palabra más específica) no debe devolver "sin resultados".
  it("buscar el nombre de una categoría trae todos sus emojis", () => {
    const resultados = buscarEnCatalogoEmoji("limpieza")
    expect(resultados.length).toBeGreaterThan(0)
    expect(resultados.every(e => e.categoria === "Limpieza y hogar")).toBe(true)
  })
})
