"use client"
import { useEffect, useState } from "react"
import { feedbackHabilitado, setFeedbackHabilitado, dispararFeedbackAccion } from "@/lib/feedback-accion"

/**
 * Preferencia puramente de este dispositivo (localStorage, no la cuenta)
 * — como el tema claro/oscuro: no hay nada que sincronizar entre
 * dispositivos ni razón para que viva en la base de datos.
 */
export function FeedbackAccionClient() {
  const [activo, setActivo] = useState(true)

  useEffect(() => {
    setActivo(feedbackHabilitado())
  }, [])

  function toggle() {
    const nuevo = !activo
    setFeedbackHabilitado(nuevo)
    setActivo(nuevo)
    if (nuevo) dispararFeedbackAccion()
  }

  return (
    <div className="bg-[var(--c-card)] border border-[var(--c-border)] rounded-2xl overflow-hidden">
      <div className="px-5 py-4 border-b border-[var(--c-border)]">
        <p className="text-sm font-bold text-[var(--c-text)]">Sonido y vibración</p>
        <p className="text-xs text-[var(--c-text3)] mt-0.5">Una vibración y un sonido breve al tocar botones como Guardar, Registrar, Cobrar o Eliminar, y al escribir montos — para notar que la acción se hizo.</p>
      </div>
      <div className="flex items-center justify-between px-5 py-3.5">
        <div className="flex items-center gap-3">
          <span className="text-base">{activo ? "🔔" : "🔕"}</span>
          <span className="text-sm text-[var(--c-text2)] font-medium">Vibración y sonido al tocar</span>
        </div>
        <button onClick={toggle}
          className={`w-10 h-6 rounded-full relative transition-all flex-shrink-0 ${activo ? "bg-sky-500" : "bg-[var(--c-card2)] border border-[var(--c-border)]"}`}>
          <span className={`absolute top-0.5 left-0.5 w-5 h-5 rounded-full bg-white shadow transition-all ${activo ? "translate-x-4" : ""}`} />
        </button>
      </div>
    </div>
  )
}
