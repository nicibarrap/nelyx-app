"use client"
// Subida de imágenes desde el editor/formulario del blog (portada + imágenes
// insertadas en el cuerpo) — mismo patrón que lib/soporte-adjuntos-cliente.ts.
import { upload } from "@vercel/blob/client"

const TIPOS_PERMITIDOS = ["image/png", "image/jpeg", "image/webp", "image/gif"]
const TAMANO_MAXIMO_BYTES = 8 * 1024 * 1024

export function validarImagenBlog(file: File): string | null {
  if (!TIPOS_PERMITIDOS.includes(file.type)) return "Solo se pueden subir imágenes (PNG, JPG, WEBP o GIF)."
  if (file.size > TAMANO_MAXIMO_BYTES) return "La imagen es demasiado grande (máximo 8MB)."
  return null
}

export async function subirImagenBlog(file: File): Promise<string> {
  const error = validarImagenBlog(file)
  if (error) throw new Error(error)
  const blob = await upload(file.name, file, {
    access: "public",
    handleUploadUrl: "/api/blog/subir-imagen",
  })
  return blob.url
}
