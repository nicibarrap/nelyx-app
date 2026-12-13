import type { Metadata } from "next"
import { formatCLP } from "@/lib/utils"
import { RESUMEN_DEMO, VENTAS_HOY_DEMO, NEGOCIO_DEMO } from "../datos-demo"

export const metadata: Metadata = { title: "Resumen — Demo Nelyx" }

const CARDS = [
  { label: "Ventas de hoy", valor: formatCLP(RESUMEN_DEMO.ventasHoy), icon: "💰", color: "text-emerald-400", bg: "bg-emerald-500/10" },
  { label: "Cantidad de ventas", valor: String(RESUMEN_DEMO.cantidadVentasHoy), icon: "🛍️", color: "text-violet-400", bg: "bg-violet-500/10" },
  { label: "Productos con poco stock", valor: String(RESUMEN_DEMO.productosStockBajo), icon: "📦", color: "text-[var(--c-warning)]", bg: "bg-amber-500/10" },
  { label: "Clientes con deuda", valor: String(RESUMEN_DEMO.clientesConDeuda), icon: "📋", color: "text-red-400", bg: "bg-red-500/10" },
]

export default function ResumenDemoPage() {
  return (
    <div className="max-w-5xl mx-auto space-y-5 animate-fade-up">
      {/* Header — mismo patrón que /dashboard/resumen: título + subtítulo */}
      <div>
        <h1 className="text-2xl font-bold tracking-tight" style={{ color: "var(--c-text)" }}>Hola, {NEGOCIO_DEMO} 👋</h1>
        <p className="text-sm mt-0.5" style={{ color: "var(--c-text3)" }}>Así se ve tu negocio en Nelyx, al instante.</p>
      </div>

      {/* Tarjetas KPI — mismo formato que el real: chip de ícono arriba a la derecha */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {CARDS.map((c) => (
          <div key={c.label} className="border rounded-2xl p-4 card-hover" style={{ background: "var(--c-card)", borderColor: "var(--c-border)" }}>
            <div className="flex items-center justify-between mb-3">
              <span className="text-[11px]" style={{ color: "var(--c-text3)" }}>{c.label}</span>
              <span className={`w-7 h-7 rounded-lg ${c.bg} flex items-center justify-center text-sm`}>{c.icon}</span>
            </div>
            <p className={`text-xl font-bold leading-none ${c.color}`}>{c.valor}</p>
          </div>
        ))}
      </div>

      {/* Ventas de hoy — filas con chip de ícono, mismo patrón que "Resumen del día" */}
      <div className="border rounded-2xl p-5" style={{ background: "var(--c-card)", borderColor: "var(--c-border)" }}>
        <h3 className="text-sm font-semibold mb-1" style={{ color: "var(--c-text)" }}>Ventas de hoy</h3>
        <p className="text-[11px] mb-4" style={{ color: "var(--c-text4)" }}>Actualizado al instante, sin recargar la página.</p>
        <div className="space-y-1">
          {VENTAS_HOY_DEMO.map((v) => (
            <div key={v.id} className="flex items-center justify-between py-2.5 border-b last:border-0" style={{ borderColor: "var(--c-border2)" }}>
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-8 h-8 rounded-xl bg-emerald-500/10 flex items-center justify-center text-sm shrink-0">💵</div>
                <div className="min-w-0">
                  <p className="text-xs truncate" style={{ color: "var(--c-text2)" }}>{v.cliente}</p>
                  <p className="text-[10px]" style={{ color: "var(--c-text4)" }}>{v.hora} · {v.metodoPago}</p>
                </div>
              </div>
              <span className="text-sm font-bold shrink-0 ml-2" style={{ color: "var(--c-text)" }}>{formatCLP(v.total)}</span>
            </div>
          ))}
        </div>
      </div>

      <p className="text-xs text-center" style={{ color: "var(--c-text4)" }}>
        Esta pantalla usa datos de ejemplo. Explorá Venta, Caja, Productos y Clientes en el menú.
      </p>
    </div>
  )
}
