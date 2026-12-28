import { describe, it, expect } from "vitest"
import { sanitizarHtmlBlog, generarSlugBlog } from "@/lib/blog"

describe("sanitizarHtmlBlog", () => {
  it("elimina tags de script completos (XSS)", () => {
    const resultado = sanitizarHtmlBlog("<p>Hola</p><script>alert('xss')</script>")
    expect(resultado).not.toContain("<script")
    expect(resultado).not.toContain("alert")
    expect(resultado).toContain("<p>Hola</p>")
  })

  it("elimina atributos de evento inline (onerror, onclick)", () => {
    const resultado = sanitizarHtmlBlog('<img src="x" onerror="alert(1)">')
    expect(resultado).not.toContain("onerror")
  })

  it("elimina un link javascript: en vez de dejarlo pasar", () => {
    const resultado = sanitizarHtmlBlog('<a href="javascript:alert(1)">click</a>')
    expect(resultado).not.toContain("javascript:")
  })

  it("conserva el formato normal del editor (títulos, negrita, listas, imágenes)", () => {
    const html = '<h2>Título</h2><p><strong>Negrita</strong></p><ul><li>Item</li></ul><img src="https://x.com/a.png" alt="foto">'
    const resultado = sanitizarHtmlBlog(html)
    expect(resultado).toContain("<h2>Título</h2>")
    expect(resultado).toContain("<strong>Negrita</strong>")
    expect(resultado).toContain("<li>Item</li>")
    expect(resultado).toContain('src="https://x.com/a.png"')
  })
})

describe("generarSlugBlog", () => {
  it("convierte a minúsculas, saca acentos y reemplaza espacios por guiones", () => {
    expect(generarSlugBlog("5 Errores Comunes al Llevar tu Negocio")).toBe("5-errores-comunes-al-llevar-tu-negocio")
    expect(generarSlugBlog("¿Cómo controlar tu caja?")).toBe("como-controlar-tu-caja")
  })

  it("saca caracteres que no son letras, números, espacios o guiones", () => {
    expect(generarSlugBlog("Stock: ¡al día! (guía 2026)")).toBe("stock-al-dia-guia-2026")
  })

  it("devuelve string vacío si el título no tiene nada usable (ej. solo emojis)", () => {
    expect(generarSlugBlog("🎉🎊")).toBe("")
  })
})
