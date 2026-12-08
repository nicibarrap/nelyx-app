"use client"
import { useEffect } from "react"
import { dispararFeedbackAccion } from "@/lib/feedback-accion"

/**
 * Dispara vibración/sonido al tocar un botón de acción o escribir en un
 * campo numérico de monto/cantidad — un solo listener delegado en el
 * documento, en vez de tocar cada botón de cada módulo:
 * - Cualquier <button type="submit"> no deshabilitado: ya es el patrón
 *   usado en toda la app para Guardar/Registrar/Crear/Actualizar (28
 *   botones en 17 módulos), así que queda cubierto automáticamente.
 * - Cualquier elemento marcado a mano con data-feedback, para la acción
 *   principal de pantallas que no usan un <form> nativo (ej. "Registrar
 *   venta" en Venta).
 * - Cualquier <input inputMode="numeric"> al escribir (monto/cantidad en
 *   Venta, Movimientos, Costos Fijos, Deudas, Caja...), para que "tocar
 *   números" se sienta igual que tocar un botón.
 *
 * No renderiza nada — vive montado una sola vez en los layouts de
 * /dashboard y /admin (mismo lugar que ActualizacionDisponible).
 */
export function FeedbackAcciones() {
  useEffect(() => {
    function alTocar(e: MouseEvent) {
      const target = e.target as HTMLElement | null
      const elemento = target?.closest('button[type="submit"]:not(:disabled), [data-feedback]:not(:disabled)')
      if (elemento) dispararFeedbackAccion()
    }
    function alEscribir(e: Event) {
      const target = e.target as HTMLElement | null
      if (target?.matches?.('input[inputmode="numeric"]')) dispararFeedbackAccion()
    }
    // Captura (no burbuja): algún onClick de la app podría llamar
    // stopPropagation antes de que esto llegue en fase de burbuja.
    document.addEventListener("click", alTocar, true)
    document.addEventListener("input", alEscribir, true)
    return () => {
      document.removeEventListener("click", alTocar, true)
      document.removeEventListener("input", alEscribir, true)
    }
  }, [])

  return null
}
