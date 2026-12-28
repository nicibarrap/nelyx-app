import { handleUpload, type HandleUploadBody } from "@vercel/blob/client"
import { NextResponse } from "next/server"
import { auth } from "@/lib/auth"

// Mismo patrón que app/api/soporte/subir-adjunto/route.ts — solo que acá el
// resultado (portada o imagen insertada en el cuerpo) se sirve públicamente
// en /blog, así que el gateo está solo en quién puede SUBIR, no en quién
// puede verla después.
const TIPOS_PERMITIDOS = ["image/png", "image/jpeg", "image/webp", "image/gif"]
const TAMANO_MAXIMO_BYTES = 8 * 1024 * 1024

export async function POST(request: Request): Promise<NextResponse> {
  const body = (await request.json()) as HandleUploadBody

  try {
    const jsonResponse = await handleUpload({
      body,
      request,
      onBeforeGenerateToken: async () => {
        const session = await auth()
        if (!session || session.user.role !== "ADMIN" || session.user.esEmpleado) throw new Error("No autorizado")

        return {
          allowedContentTypes: TIPOS_PERMITIDOS,
          maximumSizeInBytes: TAMANO_MAXIMO_BYTES,
          addRandomSuffix: true,
        }
      },
      onUploadCompleted: async () => {},
    })

    return NextResponse.json(jsonResponse)
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "No se pudo subir el archivo" }, { status: 400 })
  }
}
