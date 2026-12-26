"use client"
import { useState, useTransition } from "react"
import { CheckCircle2 } from "lucide-react"
import { sendGAEvent } from "@next/third-parties/google"
import { solicitarDemo } from "@/app/actions/presentacion-acciones"

const inp =
  "w-full h-11 px-3.5 rounded-xl text-sm bg-white/[0.04] border border-white/10 text-white placeholder:text-slate-500 outline-none focus:border-sky-400 focus:ring-1 focus:ring-sky-400 transition-colors font-sans"

// `variante="tarjeta"` (default, usado en app/presentacion/para/pagina-rubro.tsx):
// el formulario trae su propio título, subtítulo y tarjeta con borde/fondo —
// standalone. `variante="incrustado"` (usado en cierre-contacto.tsx) omite
// todo eso porque el título/subtítulo y la tarjeta ya los pone el bloque
// que lo envuelve; acá solo van los campos y el botón.
export function FormularioDemo({ variante = "tarjeta" }: { variante?: "tarjeta" | "incrustado" }) {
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
      <div className="rounded-2xl border p-5 flex items-center justify-center gap-2 text-center" style={{ background: "rgba(52,211,153,0.08)", borderColor: "rgba(52,211,153,0.25)" }}>
        <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" strokeWidth={1.75} />
        <p className="text-sm font-semibold text-white font-sans">{resultado.mensaje}</p>
      </div>
    )
  }

  const campos = (
    <>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
        <input required value={nombre} onChange={(e) => setNombre(e.target.value)} placeholder="Tu nombre" className={inp} />
        <input required value={local} onChange={(e) => setLocal(e.target.value)} placeholder="Nombre de tu local" className={inp} />
        <input required value={telefono} onChange={(e) => setTelefono(e.target.value)} placeholder="Tu teléfono" className={inp} />
        <input required type="email" value={correo} onChange={(e) => setCorreo(e.target.value)} placeholder="Tu correo" className={inp} />
      </div>
      {resultado && !resultado.ok && (
        <p className="text-xs text-red-400 font-sans">{resultado.mensaje}</p>
      )}
      <button
        type="submit"
        disabled={isPending}
        className="w-full h-11 rounded-xl font-semibold text-white text-sm font-sans disabled:opacity-50 transition-colors bg-sky-500 hover:bg-sky-400"
      >
        {isPending ? "Enviando..." : "Quiero que me contacten"}
      </button>
    </>
  )

  if (variante === "incrustado") {
    return <form onSubmit={enviar} className="space-y-3.5">{campos}</form>
  }

  return (
    <form onSubmit={enviar} className="rounded-2xl border p-5 space-y-3" style={{ background: "rgba(255,255,255,0.04)", borderColor: "rgba(255,255,255,0.12)" }}>
      <p className="text-sm font-semibold text-white mb-1 font-sans">¿Prefieres que te contactemos nosotros?</p>
      <p className="text-xs mb-3 text-slate-400 font-sans">Déjanos tus datos y te escribimos para coordinar tu demo.</p>
      {campos}
    </form>
  )
}
