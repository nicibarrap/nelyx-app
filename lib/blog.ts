import sanitizeHtml from "sanitize-html"

// Único punto de sanitización del HTML que produce el editor del blog
// (Tiptap) — se usa tanto al guardar (app/actions/blog-acciones.ts) como al
// renderizar en la página pública (app/blog/[slug]/page.tsx), en defensa en
// profundidad: si algún día el contenido llega a la DB por otra vía (script,
// import manual), igual se sanitiza antes de mostrarse.
const TAGS_PERMITIDOS = [
  "p", "br", "strong", "em", "s", "u",
  "h2", "h3", "h4",
  "ul", "ol", "li",
  "a", "img",
  "blockquote", "code", "pre",
]
const ATRIBUTOS_PERMITIDOS = ["href", "src", "alt", "title", "target", "rel"]

export function sanitizarHtmlBlog(html: string): string {
  return sanitizeHtml(html, {
    allowedTags: TAGS_PERMITIDOS,
    allowedAttributes: { "*": ATRIBUTOS_PERMITIDOS },
  })
}

/** Igual criterio de slug que el resto de la app: minúsculas, guiones, sin acentos. */
export function generarSlugBlog(titulo: string): string {
  return titulo
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "")
}
