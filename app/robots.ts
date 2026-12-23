import type { MetadataRoute } from "next"

const BASE_URL = process.env.NEXT_PUBLIC_APP_URL || "https://app.nelyx.cl"

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: ["/", "/presentacion", "/legal/"],
      // Todo lo que requiere sesión no aporta nada indexado (y es contenido
      // privado de cada cuenta) — se lo excluye explícitamente en vez de
      // confiar en que el rastreador respete el redirect a /auth/login.
      disallow: ["/dashboard/", "/admin/", "/api/", "/auth/"],
    },
    sitemap: `${BASE_URL}/sitemap.xml`,
  }
}
