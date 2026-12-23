import type { MetadataRoute } from "next"

const BASE_URL = process.env.NEXT_PUBLIC_APP_URL || "https://app.nelyx.cl"

export default function sitemap(): MetadataRoute.Sitemap {
  const ahora = new Date()
  return [
    { url: `${BASE_URL}/presentacion`, lastModified: ahora, changeFrequency: "weekly", priority: 1 },
    { url: `${BASE_URL}/presentacion/demo`, lastModified: ahora, changeFrequency: "monthly", priority: 0.7 },
    { url: `${BASE_URL}/legal/privacidad`, lastModified: ahora, changeFrequency: "yearly", priority: 0.2 },
    { url: `${BASE_URL}/legal/terminos`, lastModified: ahora, changeFrequency: "yearly", priority: 0.2 },
  ]
}
