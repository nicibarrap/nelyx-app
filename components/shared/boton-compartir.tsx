"use client"
import { toast } from "sonner"

// Compartido entre /presentacion (para que quien escaneó el QR pueda
// reenviarle el link a otra persona — ej. un ayudante de feria que se lo
// manda al dueño del local) y /admin/presentacion (para que el dueño de
// Nelyx lo comparta desde su cuenta). navigator.share abre la hoja nativa
// del sistema (WhatsApp, Instagram, Mensajes, Correo — lo que tenga
// instalado quien toque el botón) en vez de armar un link por cada red
// social a mano. Solo existe en navegadores con soporte (Chrome/Safari de
// celular, no todos los de escritorio), así que cae a copiar el enlace
// si no está disponible.
export function BotonCompartir({
  url,
  texto,
  titulo = "Nelyx",
  className,
  children = "↗ Compartir",
}: {
  url: string
  texto: string
  titulo?: string
  className: string
  children?: React.ReactNode
}) {
  async function compartir() {
    if (navigator.share) {
      try {
        await navigator.share({ title: titulo, text: texto, url })
      } catch {
        // AbortError si la persona cierra la hoja de compartir sin elegir
        // nada — no es un error real, no hace falta avisar nada.
      }
    } else {
      try {
        await navigator.clipboard.writeText(url)
        toast.success("Enlace copiado")
      } catch {
        toast.error("No se pudo copiar — copialo manualmente")
      }
    }
  }

  return (
    <button onClick={compartir} className={className}>
      {children}
    </button>
  )
}
