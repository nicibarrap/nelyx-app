import type { Metadata } from "next"
import { formatCLP } from "@/lib/utils"
import { RESUMEN_DEMO, VENTAS_HOY_DEMO, NEGOCIO_DEMO } from "../datos-demo"

export const metadata: Metadata = { title: "Resumen — Demo Nelyx" }

function Tarjeta({ label, valor, color }: { label: string; valor: string; color: string }) {
  return (
    <div className="rounded-2xl border p-4" style={{ background: "var(--c-card)", borderColor: "var(--c-border)" }}>
      <p className="text-xs" style={{ color: "var(--c-text3)" }}>{label}</p>
      <p className="text-2xl font-bold mt-1" style={{ color }}>{valor}</p>
    </div>
  )
}

export default function ResumenDemoPage() {
  return (
    <div className="max-w-5xl mx-auto space-y-5">
      <div>
        <h1 className="text-xl font-bold text-white">Hola, {NEGOCIO_DEMO} 👋</h1>
        <p className="text-sm" style={{ color: "var(--c-text3)" }}>Así se ve tu negocio en Nelyx, al instante.</p>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <Tarjeta label="Ventas de hoy" valor={formatCLP(RESUMEN_DEMO.ventasHoy)} color="var(--c-success)" />
        <Tarjeta label="Cantidad de ventas" valor={String(RESUMEN_DEMO.cantidadVentasHoy)} color="var(--c-primary)" />
        <Tarjeta label="Productos con poco stock" valor={String(RESUMEN_DEMO.productosStockBajo)} color="var(--c-warning)" />
        <Tarjeta label="Clientes con deuda" valor={String(RESUMEN_DEMO.clientesConDeuda)} color="var(--c-destructive)" />
      </div>

      <div className="rounded-2xl border p-4" style={{ background: "var(--c-card)", borderColor: "var(--c-border)" }}>
        <p className="text-sm font-semibold text-white mb-3">Ventas de hoy</p>
        <div className="space-y-2">
          {VENTAS_HOY_DEMO.map((v) => (
            <div key={v.id} className="flex items-center justify-between text-sm py-2 border-b last:border-0" style={{ borderColor: "var(--c-border2)" }}>
              <div className="min-w-0">
                <p className="text-white truncate">{v.cliente}</p>
                <p className="text-xs" style={{ color: "var(--c-text4)" }}>{v.hora} · {v.metodoPago}</p>
              </div>
              <p className="font-semibold text-white shrink-0">{formatCLP(v.total)}</p>
            </div>
          ))}
        </div>
      </div>

      <p className="text-xs text-center" style={{ color: "var(--c-text4)" }}>
        Esta pantalla usa datos de ejemplo. Explora Venta, Caja, Productos y Clientes en el menú.
      </p>
    </div>
  )
}
