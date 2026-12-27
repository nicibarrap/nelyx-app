import type { MetadataRoute } from "next"

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: ["/", "/presentacion", "/legal/", "/blog"],
      // Todo lo que requiere sesión no aporta nada indexado (y es contenido
      // privado de cada cuenta) — se lo excluye explícitamente en vez de
      // confiar en que el rastreador respete el redirect a /auth/login.
      disallow: ["/dashboard/", "/admin/", "/api/", "/auth/"],
    },
    // nelyx.cl es el dominio de marketing (ver middleware.ts) — mismo
    // criterio que el sitemap y el `canonical` de /presentacion.
    sitemap: "https://nelyx.cl/sitemap.xml",
  }
}
