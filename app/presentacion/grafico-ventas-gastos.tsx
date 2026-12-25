"use client"
import { useMemo } from "react"
import { ComposedChart, Bar, Line, XAxis, Tooltip, ResponsiveContainer } from "recharts"
import { formatCLP } from "@/lib/utils"
import { GRAFICO_MENSUAL_DEMO } from "./demo/datos-demo"

// Aislado en su propio archivo para que `recharts` (113 KiB sin usar según
// Lighthouse) se cargue en un chunk aparte, cargado solo cuando este gráfico
// realmente se renderiza (ver next/dynamic en vista-previa-resumen.tsx) —
// antes se importaba recharts en el bundle inicial de /presentacion aunque
// el hero (modo `minimal`) nunca muestra ningún gráfico.
function TooltipChart({ active, payload, label }: any) {
  if (!active || !payload?.length) return null
  const d = payload[0]?.payload
  if (!d) return null
  return (
    <div className="rounded-xl border px-3 py-2 text-xs" style={{ background: "var(--c-card2)", borderColor: "var(--c-border)" }}>
      <p className="font-semibold mb-1" style={{ color: "var(--c-text)" }}>Día {label}</p>
      <p style={{ color: "#4ade80" }}>Ventas: {formatCLP(d.ventas)}</p>
      <p style={{ color: "#f87171" }}>Gastos: {formatCLP(d.gastos)}</p>
    </div>
  )
}

// El último punto ("29", el día más reciente) se puede pisar con los montos
// que están ticando en vivo arriba, para que el gráfico se mueva junto con
// las tarjetas de KPI en vez de quedar desincronizado y estático.
export default function GraficoVentasGastos({ ventasActual, gastosActual }: { ventasActual?: number; gastosActual?: number } = {}) {
  const data = useMemo(() => {
    if (ventasActual == null && gastosActual == null) return GRAFICO_MENSUAL_DEMO
    const ultimo = GRAFICO_MENSUAL_DEMO[GRAFICO_MENSUAL_DEMO.length - 1]
    return [
      ...GRAFICO_MENSUAL_DEMO.slice(0, -1),
      { ...ultimo, ventas: ventasActual ?? ultimo.ventas, gastos: gastosActual ?? ultimo.gastos },
    ]
  }, [ventasActual, gastosActual])

  return (
    <div style={{ width: "100%", height: 160 }}>
      <ResponsiveContainer>
        <ComposedChart data={data} margin={{ top: 4, right: 4, left: 4, bottom: 0 }}>
          <XAxis dataKey="dia" tick={{ fontSize: 10, fill: "var(--c-text4)" }} axisLine={false} tickLine={false} />
          <Tooltip content={<TooltipChart />} />
          <Bar dataKey="ventas" fill="#38bdf8" radius={[4, 4, 0, 0]} maxBarSize={28} />
          <Line type="monotone" dataKey="gastos" stroke="#f87171" strokeWidth={2} dot={false} />
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  )
}
