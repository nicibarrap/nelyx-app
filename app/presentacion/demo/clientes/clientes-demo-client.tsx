"use client"
import { formatCLP } from "@/lib/utils"
import { CLIENTES_DEMO } from "../datos-demo"
import { useAvisoDemo } from "../aviso-demo"

// Mismos 8 colores y la misma fórmula de hash que components/clientes
// usa de verdad (AVATAR_COLORS + getAvatarColor) — para que el avatar se
// sienta igual, no una aproximación inventada.
const AVATAR_COLORS = ["bg-sky-500", "bg-emerald-500", "bg-violet-500", "bg-amber-500", "bg-red-500", "bg-pink-500", "bg-teal-500", "bg-orange-500"]
function getAvatarColor(nombre: string): string {
  const code = (nombre.charCodeAt(0) || 0) + (nombre.charCodeAt(1) || 0)
  return AVATAR_COLORS[code % AVATAR_COLORS.length]
}
function getIniciales(nombre: string): string {
  const partes = nombre.split(" ")
  return ((partes[0]?.[0] ?? "") + (partes[1]?.[0] ?? "")).toUpperCase()
}

export function ClientesDemoClient() {
  const mostrarAviso = useAvisoDemo()
  const conDeuda = CLIENTES_DEMO.filter((c) => c.deuda > 0).length

  return (
    <div className="max-w-4xl mx-auto space-y-4 animate-fade-up">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold tracking-tight" style={{ color: "var(--c-text)" }}>Clientes</h1>
        <button
          onClick={() => mostrarAviso()}
          className="h-9 px-4 bg-sky-500 hover:bg-sky-400 text-white text-sm font-bold rounded-xl transition-all"
        >
          + Nuevo cliente
        </button>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div className="border rounded-2xl p-4 card-hover" style={{ background: "var(--c-card)", borderColor: "var(--c-border)" }}>
          <p className="text-[11px]" style={{ color: "var(--c-text3)" }}>Total clientes</p>
          <p className="text-2xl font-bold mt-1" style={{ color: "var(--c-text)" }}>{CLIENTES_DEMO.length}</p>
        </div>
        <div className="border rounded-2xl p-4 card-hover" style={{ background: "var(--c-card)", borderColor: "rgba(248,113,113,0.15)" }}>
          <p className="text-[11px]" style={{ color: "var(--c-text3)" }}>Con deuda</p>
          <p className="text-2xl font-bold mt-1 text-red-400">{conDeuda}</p>
        </div>
      </div>

      <div className="border rounded-2xl overflow-hidden" style={{ background: "var(--c-card)", borderColor: "var(--c-border)" }}>
        {CLIENTES_DEMO.map((c, i) => (
          <button
            key={c.id}
            onClick={() => mostrarAviso()}
            className="w-full flex items-center gap-3 px-4 py-3 text-left transition-colors hover:bg-[var(--c-hover)]"
            style={{ borderTop: i === 0 ? "none" : "1px solid var(--c-border2)" }}
          >
            <div className={`w-10 h-10 rounded-2xl ${getAvatarColor(c.nombre)} flex items-center justify-center font-bold text-white shrink-0`}>
              {getIniciales(c.nombre)}
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-sm truncate" style={{ color: "var(--c-text)" }}>{c.nombre}</p>
              <p className="text-xs" style={{ color: "var(--c-text4)" }}>{c.telefono}</p>
            </div>
            <div className="text-right shrink-0">
              <p className="text-sm font-semibold" style={{ color: "var(--c-text)" }}>{formatCLP(c.totalComprado)}</p>
              {c.deuda > 0 ? (
                <p className="text-xs text-red-400">Debe {formatCLP(c.deuda)}</p>
              ) : (
                <p className="text-xs" style={{ color: "var(--c-text4)" }}>Al día</p>
              )}
            </div>
          </button>
        ))}
      </div>
    </div>
  )
}
