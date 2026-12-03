"use client"
import { useEffect, useRef } from "react"
import { signOut } from "next-auth/react"
import { toast } from "sonner"

// Un mostrador físico con un empleado logueado por PIN, dejado sin
// atención, queda expuesto a que cualquiera use esa sesión — el dueño
// nunca queda afectado (solo se activa para esEmpleado), y el tiempo es
// deliberadamente generoso para no interrumpir una venta lenta o una
// pausa corta.
const INACTIVIDAD_MS = 10 * 60 * 1000
const AVISO_ANTES_MS = 60 * 1000

export function AutoLogoutEmpleado({ esEmpleado }: { esEmpleado?: boolean }) {
  const timerLogout = useRef<ReturnType<typeof setTimeout> | null>(null)
  const timerAviso = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => {
    if (!esEmpleado) return

    function limpiar() {
      if (timerLogout.current) clearTimeout(timerLogout.current)
      if (timerAviso.current) clearTimeout(timerAviso.current)
    }

    function reiniciar() {
      limpiar()
      timerAviso.current = setTimeout(() => {
        toast.warning("Tu sesión se cerrará en 1 minuto por inactividad", { duration: 10000 })
      }, INACTIVIDAD_MS - AVISO_ANTES_MS)
      timerLogout.current = setTimeout(() => {
        signOut({ callbackUrl: "/auth/login" })
      }, INACTIVIDAD_MS)
    }

    // Con la pestaña oculta (celular bloqueado, cambio de app, otra
    // pestaña) el navegador frena o directamente pausa los setTimeout —
    // al volver, el de "aviso" y el de "cierre" podían haber vencido casi
    // juntos, mostrando el aviso sin tiempo real de leerlo antes de que la
    // sesión ya se hubiera cerrado (reportado en producción: el celular
    // se bloqueó solo, y a los 10-15 minutos, al volver, el aviso y el
    // cierre llegaron casi pegados). Acá se pausa el conteo mientras está
    // oculta — nadie puede estar exponiendo una sesión que no se ve — y se
    // reinicia la ventana completa al volver a mirarla, igual que
    // cualquier otra interacción (mismo patrón de visibilitychange que ya
    // usa AutoRevalidarPermisos). Esto no afloja la protección real: el
    // riesgo que este timer corta es el de una pantalla ABIERTA Y VISIBLE
    // sin tocar en un mostrador, y eso sigue cerrando sesión a los 10
    // minutos exactos que antes.
    function alCambiarVisibilidad() {
      if (document.visibilityState === "hidden") limpiar()
      else reiniciar()
    }

    const eventos = ["mousedown", "keydown", "touchstart", "scroll"] as const
    eventos.forEach(e => window.addEventListener(e, reiniciar, { passive: true }))
    document.addEventListener("visibilitychange", alCambiarVisibilidad)
    reiniciar()

    return () => {
      eventos.forEach(e => window.removeEventListener(e, reiniciar))
      document.removeEventListener("visibilitychange", alCambiarVisibilidad)
      limpiar()
    }
  }, [esEmpleado])

  return null
}
