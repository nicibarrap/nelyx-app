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

export type ImagenBlogSubida = { url: string; ancho: number; alto: number }

// Lee el tamaño real del archivo antes de subirlo — next/image lo necesita
// para reservar el espacio en la página sin esperar a que la imagen cargue
// (si no, la página "salta" al llegar la imagen).
function leerDimensiones(file: File): Promise<{ ancho: number; alto: number }> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file)
    const img = new window.Image()
    img.onload = () => {
      URL.revokeObjectURL(url)
      resolve({ ancho: img.naturalWidth, alto: img.naturalHeight })
    }
    img.onerror = () => {
      URL.revokeObjectURL(url)
      reject(new Error("No se pudo leer la imagen"))
    }
    img.src = url
  })
}

export async function subirImagenBlog(file: File): Promise<ImagenBlogSubida> {
  const error = validarImagenBlog(file)
  if (error) throw new Error(error)
  const [{ ancho, alto }, blob] = await Promise.all([
    leerDimensiones(file),
    upload(file.name, file, {
      access: "public",
      handleUploadUrl: "/api/blog/subir-imagen",
    }),
  ])
  return { url: blob.url, ancho, alto }
}
