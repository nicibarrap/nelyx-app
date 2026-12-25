import type { MetadataRoute } from "next"
import { MARKETING_URL } from "./presentacion/constantes"

export default function sitemap(): MetadataRoute.Sitemap {
  const ahora = new Date()
  // Todas estas páginas son públicas y viven en el dominio de marketing
  // (nelyx.cl) — usar BASE_URL (app.nelyx.cl) acá era un bug: el sitemap
  // terminaba promocionando el dominio privado de la app en vez del público.
  return [
    { url: `${MARKETING_URL}/`, lastModified: ahora, changeFrequency: "weekly", priority: 1 },
    // /presentacion/demo solo redirige a /demo/resumen — se lista el destino
    // real en vez del redirect, para no hacerle dar un salto extra al rastreador.
    { url: `${MARKETING_URL}/presentacion/demo/resumen`, lastModified: ahora, changeFrequency: "monthly", priority: 0.7 },
    { url: `${MARKETING_URL}/presentacion/demo/venta`, lastModified: ahora, changeFrequency: "monthly", priority: 0.6 },
    { url: `${MARKETING_URL}/presentacion/demo/caja`, lastModified: ahora, changeFrequency: "monthly", priority: 0.6 },
    { url: `${MARKETING_URL}/presentacion/demo/productos`, lastModified: ahora, changeFrequency: "monthly", priority: 0.6 },
    { url: `${MARKETING_URL}/presentacion/demo/clientes`, lastModified: ahora, changeFrequency: "monthly", priority: 0.6 },
    { url: `${MARKETING_URL}/presentacion/para/almacenes`, lastModified: ahora, changeFrequency: "monthly", priority: 0.7 },
    { url: `${MARKETING_URL}/presentacion/para/botillerias`, lastModified: ahora, changeFrequency: "monthly", priority: 0.7 },
    { url: `${MARKETING_URL}/presentacion/para/ferreterias`, lastModified: ahora, changeFrequency: "monthly", priority: 0.7 },
    { url: `${MARKETING_URL}/presentacion/precios`, lastModified: ahora, changeFrequency: "monthly", priority: 0.7 },
    { url: `${MARKETING_URL}/legal/privacidad`, lastModified: ahora, changeFrequency: "yearly", priority: 0.2 },
    { url: `${MARKETING_URL}/legal/terminos`, lastModified: ahora, changeFrequency: "yearly", priority: 0.2 },
  ]
}
