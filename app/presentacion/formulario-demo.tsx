"use client"
import { useState, useTransition } from "react"
import { sendGAEvent } from "@next/third-parties/google"
import { solicitarDemo } from "@/app/actions/presentacion-acciones"

const inp =
  "w-full h-11 px-3.5 rounded-xl text-sm outline-none transition-colors"

export function FormularioDemo() {
  const [nombre, setNombre] = useState("")
  const [local, setLocal] = useState("")
  const [telefono, setTelefono] = useState("")
  const [correo, setCorreo] = useState("")
  const [resultado, setResultado] = useState<{ ok: boolean; mensaje: string } | null>(null)
  const [isPending, startTransition] = useTransition()

  function enviar(e: React.FormEvent) {
    e.preventDefault()
    startTransition(async () => {
      const r = await solicitarDemo({ nombre, local, telefono, correo })
      setResultado(r)
      if (r.ok) {
        setNombre(""); setLocal(""); setTelefono(""); setCorreo("")
        if (process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID) sendGAEvent("event", "submit_demo_form")
      }
    })
  }

  if (resultado?.ok) {
    return (
      <div className="rounded-2xl border p-5 text-center" style={{ background: "rgba(52,211,153,0.08)", borderColor: "rgba(52,211,153,0.25)" }}>
        <p className="text-2xl mb-1">✅</p>
        <p className="text-sm font-semibold text-white">{resultado.mensaje}</p>
      </div>
    )
  }

  return (
    <form onSubmit={enviar} className="rounded-2xl border p-5 space-y-3" style={{ background: "rgba(255,255,255,0.04)", borderColor: "rgba(255,255,255,0.12)" }}>
      <p className="text-sm font-semibold text-white mb-1">¿Prefieres que te contactemos nosotros?</p>
      <p className="text-xs mb-3" style={{ color: "#94A3B8" }}>Déjanos tus datos y te escribimos para coordinar tu demo.</p>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        <input required value={nombre} onChange={(e) => setNombre(e.target.value)} placeholder="Tu nombre" className={inp} style={{ background: "rgba(255,255,255,0.06)", border: "1px solid rgba(255,255,255,0.14)", color: "white" }} />
        <input required value={local} onChange={(e) => setLocal(e.target.value)} placeholder="Nombre de tu local" className={inp} style={{ background: "rgba(255,255,255,0.06)", border: "1px solid rgba(255,255,255,0.14)", color: "white" }} />
        <input required value={telefono} onChange={(e) => setTelefono(e.target.value)} placeholder="Tu teléfono" className={inp} style={{ background: "rgba(255,255,255,0.06)", border: "1px solid rgba(255,255,255,0.14)", color: "white" }} />
        <input required type="email" value={correo} onChange={(e) => setCorreo(e.target.value)} placeholder="Tu correo" className={inp} style={{ background: "rgba(255,255,255,0.06)", border: "1px solid rgba(255,255,255,0.14)", color: "white" }} />
      </div>
      {resultado && !resultado.ok && (
        <p className="text-xs text-red-400">{resultado.mensaje}</p>
      )}
      <button
        type="submit"
        disabled={isPending}
        className="w-full h-11 rounded-xl font-semibold text-white text-sm disabled:opacity-50 transition-transform active:scale-[0.98]"
        style={{ background: "#0ea5e9" }}
      >
        {isPending ? "Enviando..." : "Quiero que me contacten"}
      </button>
    </form>
  )
}
