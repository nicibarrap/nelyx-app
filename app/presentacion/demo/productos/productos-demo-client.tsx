"use client"
import { formatCLP } from "@/lib/utils"
import { PRODUCTOS_DEMO } from "../datos-demo"
import { useAvisoDemo } from "../aviso-demo"

export function ProductosDemoClient() {
  const mostrarAviso = useAvisoDemo()

  return (
    <div className="max-w-4xl mx-auto space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-lg font-bold text-white">Productos</h1>
        <button
          onClick={() => mostrarAviso()}
          className="px-3 py-2 rounded-xl text-sm font-semibold text-white"
          style={{ background: "var(--c-primary)" }}
        >
          + Nuevo producto
        </button>
      </div>

      <div className="rounded-2xl border overflow-hidden" style={{ background: "var(--c-card)", borderColor: "var(--c-border)" }}>
        {PRODUCTOS_DEMO.map((p, i) => (
          <button
            key={p.id}
            onClick={() => mostrarAviso("Esto es una demo: editar o sacar stock acá no queda guardado.")}
            className="w-full flex items-center justify-between gap-3 px-4 py-3 text-left transition-colors hover:bg-[var(--c-hover)]"
            style={{ borderTop: i === 0 ? "none" : "1px solid var(--c-border2)" }}
          >
            <div className="flex items-center gap-3 min-w-0">
              <span className="text-xl shrink-0">{p.emoji}</span>
              <div className="min-w-0">
                <p className="text-sm text-white truncate">{p.nombre}</p>
                <p className="text-xs" style={{ color: "var(--c-text4)" }}>{p.categoria}</p>
              </div>
            </div>
            <div className="text-right shrink-0">
              <p className="text-sm font-semibold text-white">{formatCLP(p.precio)}</p>
              <p className="text-xs" style={{ color: p.stock <= 5 ? "var(--c-warning)" : "var(--c-text4)" }}>
                {p.stock <= 5 ? "⚠ " : ""}{p.stock} en stock
              </p>
            </div>
          </button>
        ))}
      </div>
    </div>
  )
}
