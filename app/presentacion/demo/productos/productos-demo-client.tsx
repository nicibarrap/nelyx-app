"use client"
import { formatCLP } from "@/lib/utils"
import { getColorCategoria } from "@/lib/categorias"
import { PRODUCTOS_DEMO } from "../datos-demo"
import { useAvisoDemo } from "../aviso-demo"

function CategoriaBadge({ categoria }: { categoria: string }) {
  const color = getColorCategoria(categoria)
  return (
    <span
      className="text-[10px] font-semibold px-2 py-0.5 rounded-full shrink-0"
      style={{ color, backgroundColor: `${color}1a`, border: `1px solid ${color}33` }}
    >
      {categoria}
    </span>
  )
}

export function ProductosDemoClient() {
  const mostrarAviso = useAvisoDemo()
  const total = PRODUCTOS_DEMO.length
  const stockBajo = PRODUCTOS_DEMO.filter((p) => p.stock > 0 && p.stock <= 5).length
  const agotados = PRODUCTOS_DEMO.filter((p) => p.stock === 0).length

  return (
    <div className="max-w-4xl mx-auto space-y-4 animate-fade-up">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold tracking-tight" style={{ color: "var(--c-text)" }}>Productos</h1>
        <button
          onClick={() => mostrarAviso()}
          className="h-9 px-4 bg-sky-500 hover:bg-sky-400 text-white text-sm font-bold rounded-xl transition-all"
        >
          + Nuevo producto
        </button>
      </div>

      <div className="grid grid-cols-3 gap-3">
        <div className="border rounded-2xl p-4 card-hover" style={{ background: "var(--c-card)", borderColor: "var(--c-border)" }}>
          <p className="text-[11px]" style={{ color: "var(--c-text3)" }}>Total productos</p>
          <p className="text-2xl font-bold mt-1" style={{ color: "var(--c-text)" }}>{total}</p>
        </div>
        <div className="border rounded-2xl p-4 card-hover" style={{ background: "var(--c-card)", borderColor: "rgba(251,191,36,0.15)" }}>
          <p className="text-[11px]" style={{ color: "var(--c-text3)" }}>Stock bajo</p>
          <p className="text-2xl font-bold mt-1 text-[var(--c-warning)]">{stockBajo}</p>
        </div>
        <div className="border rounded-2xl p-4 card-hover" style={{ background: "var(--c-card)", borderColor: "rgba(248,113,113,0.15)" }}>
          <p className="text-[11px]" style={{ color: "var(--c-text3)" }}>Agotados</p>
          <p className="text-2xl font-bold mt-1 text-red-400">{agotados}</p>
        </div>
      </div>

      <div className="border rounded-2xl overflow-hidden" style={{ background: "var(--c-card)", borderColor: "var(--c-border)" }}>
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
                <p className="text-sm truncate" style={{ color: "var(--c-text)" }}>{p.nombre}</p>
                <div className="mt-1"><CategoriaBadge categoria={p.categoria} /></div>
              </div>
            </div>
            <div className="text-right shrink-0">
              <p className="text-sm font-semibold" style={{ color: "var(--c-text)" }}>{formatCLP(p.precio)}</p>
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
