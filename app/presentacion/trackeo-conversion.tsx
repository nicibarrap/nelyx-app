"use client"
import { useEffect } from "react"
import { track } from "@vercel/analytics"
import { sendGAEvent } from "@next/third-parties/google"

// Un solo listener delegado en vez de agregar onClick a cada <a
// href={linkWhatsApp()}> — hay varios puntos de entrada (hero, FAQ,
// precios, páginas por rubro, demo) y esto los cubre todos, incluyendo los
// que se agreguen a futuro, sin tocar esos archivos. Solo clicks reales de
// usuario (no fetch/prefetch), y queda dentro de /presentacion (ver
// layout.tsx) — no corre en /dashboard.
export function TrackeoConversion() {
  useEffect(() => {
    function onClick(e: MouseEvent) {
      const link = (e.target as HTMLElement)?.closest?.("a[href^='https://wa.me/']")
      if (link) {
        track("click_whatsapp", { pagina: window.location.pathname })
        if (process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID) {
          sendGAEvent("event", "click_whatsapp", { pagina: window.location.pathname })
        }
      }
    }
    document.addEventListener("click", onClick)
    return () => document.removeEventListener("click", onClick)
  }, [])

  return null
}
