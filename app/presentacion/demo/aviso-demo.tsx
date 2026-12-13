"use client"
import { useState, useCallback, createContext, useContext } from "react"

// Toast compartido por toda la demo pública: se dispara cada vez que se
// toca un botón que en la app real escribiría algo (vender, crear
// producto, crear cliente, cerrar caja, subir una imagen). Nunca llama a
// una Server Action — solo muestra el aviso.
type AvisoDemoContextType = { mostrar: (mensaje?: string) => void }
const AvisoDemoContext = createContext<AvisoDemoContextType | null>(null)

const MENSAJE_DEFAULT = "Esto es una demo pública — no guarda cambios de verdad. Escríbenos para crear tu cuenta real."

export function AvisoDemoProvider({ children }: { children: React.ReactNode }) {
  const [mensaje, setMensaje] = useState<string | null>(null)

  const mostrar = useCallback((m?: string) => {
    setMensaje(m ?? MENSAJE_DEFAULT)
    window.clearTimeout((window as any).__avisoDemoTimeout)
    ;(window as any).__avisoDemoTimeout = window.setTimeout(() => setMensaje(null), 3200)
  }, [])

  return (
    <AvisoDemoContext.Provider value={{ mostrar }}>
      {children}
      <div
        className="fixed bottom-5 left-1/2 -translate-x-1/2 z-[100] px-4 py-3 rounded-xl border text-sm font-medium text-center max-w-[90vw] transition-all duration-300"
        style={{
          background: "var(--c-card2)",
          borderColor: "var(--c-border2)",
          color: "var(--c-text)",
          opacity: mensaje ? 1 : 0,
          transform: mensaje ? "translate(-50%, 0)" : "translate(-50%, 12px)",
          pointerEvents: "none",
          boxShadow: "0 8px 24px rgba(0,0,0,0.4)",
        }}
      >
        🔒 {mensaje ?? MENSAJE_DEFAULT}
      </div>
    </AvisoDemoContext.Provider>
  )
}

export function useAvisoDemo() {
  const ctx = useContext(AvisoDemoContext)
  if (!ctx) throw new Error("useAvisoDemo debe usarse dentro de AvisoDemoProvider")
  return ctx.mostrar
}
