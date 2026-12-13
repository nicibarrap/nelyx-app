"use client"
import { useState } from "react"
import { toast } from "sonner"

const URL_PRESENTACION = "https://app.nelyx.cl/presentacion"
const TEXTO_COMPARTIR = "Mirá Nelyx: registra ventas, controla tu caja y tu stock desde el celular. Primer mes gratis 👇"

export function PresentacionAdminClient({ qrDataUrl }: { qrDataUrl: string }) {
  const [copiando, setCopiando] = useState(false)

  async function copiarEnlace() {
    try {
      await navigator.clipboard.writeText(URL_PRESENTACION)
      setCopiando(true)
      toast.success("Enlace copiado")
      setTimeout(() => setCopiando(false), 1500)
    } catch {
      toast.error("No se pudo copiar — copialo manualmente")
    }
  }

  async function compartir() {
    // navigator.share abre la hoja nativa del sistema (WhatsApp, Instagram,
    // Mensajes, Correo, lo que tenga instalado el celular) — no hace falta
    // armar un link por red social. Solo existe en navegadores con soporte
    // (Chrome/Safari en celular, no en todos los de escritorio), así que se
    // cae a copiar el enlace si no está disponible.
    if (navigator.share) {
      try {
        await navigator.share({ title: "Nelyx", text: TEXTO_COMPARTIR, url: URL_PRESENTACION })
      } catch {
        // AbortError si la persona cierra la hoja de compartir sin elegir
        // nada — no es un error real, no hace falta avisar nada.
      }
    } else {
      copiarEnlace()
    }
  }

  return (
    <div className="space-y-5">
      <div className="border rounded-2xl p-6 flex flex-col items-center text-center" style={{ background: "var(--c-card)", borderColor: "var(--c-border)" }}>
        <img
          src={qrDataUrl}
          alt="Código QR de la página de presentación de Nelyx"
          className="w-56 h-56 rounded-2xl border"
          style={{ borderColor: "var(--c-border)" }}
        />
        <p className="text-xs mt-3 max-w-xs" style={{ color: "var(--c-text3)" }}>
          Mostralo en tu celular o imprimilo — al escanearlo, la persona llega directo a tu página de presentación.
        </p>
        <a
          href={qrDataUrl}
          download="qr-nelyx-presentacion.png"
          className="mt-4 h-10 px-4 border rounded-xl text-sm font-semibold flex items-center gap-2 transition-all hover:bg-[var(--c-hover)]"
          style={{ borderColor: "var(--c-border)", color: "var(--c-text2)" }}
        >
          ⬇ Descargar QR
        </a>
      </div>

      <div className="border rounded-2xl p-5" style={{ background: "var(--c-card)", borderColor: "var(--c-border)" }}>
        <p className="text-sm font-semibold mb-3" style={{ color: "var(--c-text)" }}>Tu enlace público</p>
        <div className="flex items-center gap-2 mb-4">
          <code
            className="flex-1 text-xs px-3 py-2.5 rounded-xl border truncate"
            style={{ background: "var(--c-card2)", borderColor: "var(--c-border)", color: "var(--c-text2)" }}
          >
            {URL_PRESENTACION}
          </code>
          <button
            onClick={copiarEnlace}
            className="h-9 px-3 border rounded-xl text-xs font-semibold shrink-0 transition-all hover:bg-[var(--c-hover)]"
            style={{ borderColor: "var(--c-border)", color: "var(--c-text2)" }}
          >
            {copiando ? "✓ Copiado" : "Copiar"}
          </button>
        </div>

        <button
          onClick={compartir}
          className="w-full h-11 bg-sky-500 hover:bg-sky-400 text-white text-sm font-bold rounded-xl transition-all flex items-center justify-center gap-2"
        >
          ↗ Compartir
        </button>
        <p className="text-[11px] mt-2 text-center" style={{ color: "var(--c-text4)" }}>
          Abre WhatsApp, Instagram u otra app para compartir, según lo que tengas instalado en el celular.
        </p>
      </div>
    </div>
  )
}
