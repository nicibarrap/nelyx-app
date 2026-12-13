"use client"
import { formatCLP } from "@/lib/utils"
import { CLIENTES_DEMO } from "../datos-demo"
import { useAvisoDemo } from "../aviso-demo"

export function ClientesDemoClient() {
  const mostrarAviso = useAvisoDemo()

  return (
    <div className="max-w-4xl mx-auto space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-lg font-bold text-white">Clientes</h1>
        <button
          onClick={() => mostrarAviso()}
          className="px-3 py-2 rounded-xl text-sm font-semibold text-white"
          style={{ background: "var(--c-primary)" }}
        >
          + Nuevo cliente
        </button>
      </div>

      <div className="rounded-2xl border overflow-hidden" style={{ background: "var(--c-card)", borderColor: "var(--c-border)" }}>
        {CLIENTES_DEMO.map((c, i) => (
          <button
            key={c.id}
            onClick={() => mostrarAviso()}
            className="w-full flex items-center justify-between gap-3 px-4 py-3 text-left transition-colors hover:bg-[var(--c-hover)]"
            style={{ borderTop: i === 0 ? "none" : "1px solid var(--c-border2)" }}
          >
            <div className="min-w-0">
              <p className="text-sm text-white truncate">{c.nombre}</p>
              <p className="text-xs" style={{ color: "var(--c-text4)" }}>{c.telefono}</p>
            </div>
            <div className="text-right shrink-0">
              <p className="text-sm font-semibold text-white">{formatCLP(c.totalComprado)} comprado</p>
              {c.deuda > 0 && (
                <p className="text-xs" style={{ color: "var(--c-destructive)" }}>Debe {formatCLP(c.deuda)}</p>
              )}
            </div>
          </button>
        ))}
      </div>
    </div>
  )
}
