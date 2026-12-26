"use client"
import dynamic from "next/dynamic"
import { useEffect, useRef, useState } from "react"
import { formatCLP } from "@/lib/utils"
import {
  RESUMEN_DEMO, GASTOS_MAYORES_DEMO,
  PRODUCTOS_MAS_VENDIDOS_DEMO, VENTAS_POR_DIA_DEMO, CUANDO_VENDES_MAS_DEMO, EVENTOS_CALENDARIO_DEMO,
} from "./demo/datos-demo"

// Cargado solo del lado del cliente y en su propio chunk, aparte del bundle
// inicial — ver el comentario en grafico-ventas-gastos.tsx.
const GraficoVentasGastos = dynamic(() => import("./grafico-ventas-gastos"), {
  ssr: false,
  loading: () => <div style={{ width: "100%", height: 160 }} />,
})

// Vista previa del Resumen real — se usa tanto en la landing (/presentacion,
// modo `compact`) como en la demo navegable (/presentacion/demo/resumen,
// completa). Un solo componente para no mantener dos copias del mismo
// contenido. A propósito NO depende de sesión ni de AvisoDemoProvider: es
// puramente de lectura, no tiene ningún botón que "cree" o "guarde" algo —
// por eso no necesita el aviso de demo.
//
// Grid de KPIs en 2 columnas en celular (no 4): con 4 columnas fijas el
// texto se salía de su casilla en pantallas angostas reales (confirmado
// con una captura real de celular) — mismo patrón "grid-cols-2 lg:grid-cols-4"
// que ya usa /dashboard/resumen de verdad.
const VENTAS_DEL_MES_BASE = 1250000
const GASTOS_DEL_MES_BASE = 870000
const DISPONIBLE_BASE = 380000

// Utilidad neta siempre se deriva de ventas y gastos (no es un cuarto valor
// independiente) — si se le diera su propio incremento al azar podía
// desincronizarse de los otros dos y mostrar una utilidad que no cuadra con
// "ventas - gastos" a simple vista.
function tarjetas(ventasDelMes: number, gastosDelMes: number, disponible: number) {
  const utilidadNeta = ventasDelMes - gastosDelMes
  return [
    { label: "Ventas del mes", valor: formatCLP(ventasDelMes), pct: "+18%", up: true, color: "#4ade80" },
    { label: "Gastos del mes", valor: formatCLP(gastosDelMes), pct: "-8%", up: false, color: "#f87171" },
    { label: "Utilidad neta", valor: formatCLP(utilidadNeta), pct: "+12%", up: true, color: "#60a5fa" },
    { label: "Disponible", valor: formatCLP(disponible), pct: "Efectivo disponible", up: null, color: "#3b82f6" },
  ]
}

// Mismo patrón que la lista "Resumen del día" de /dashboard/resumen de
// verdad: chip de ícono + label + valor, no una lista de transacciones.
const utilidadHoy = RESUMEN_DEMO.ventasHoy - RESUMEN_DEMO.gastosHoy
const FILAS_RESUMEN_DIA = [
  { icon: "💰", label: "Ventas hoy", valor: formatCLP(RESUMEN_DEMO.ventasHoy), color: "text-emerald-400", bg: "bg-emerald-500/10" },
  { icon: "🛒", label: "Gastos hoy", valor: formatCLP(RESUMEN_DEMO.gastosHoy), color: "text-red-400", bg: "bg-red-500/10" },
  { icon: "✅", label: "Utilidad hoy", valor: formatCLP(utilidadHoy), color: utilidadHoy >= 0 ? "text-sky-400" : "text-red-400", bg: "bg-sky-500/10" },
  { icon: "🛍️", label: "Ventas realizadas", valor: String(RESUMEN_DEMO.cantidadVentasHoy), color: "text-violet-400", bg: "bg-violet-500/10" },
  { icon: "💵", label: "Cobros recibidos", valor: formatCLP(RESUMEN_DEMO.cobrosHoy), color: "text-emerald-400", bg: "bg-emerald-500/10" },
  { icon: "📦", label: "Movimientos", valor: String(RESUMEN_DEMO.movimientosHoy), color: "text-violet-400", bg: "bg-violet-500/10" },
  { icon: "📋", label: "Cuentas por cobrar creadas", valor: String(RESUMEN_DEMO.cxcCreadasHoy), color: "text-[var(--c-warning)]", bg: "bg-amber-500/10" },
  { icon: "🔔", label: "Alertas pendientes", valor: String(RESUMEN_DEMO.alertasPendientes), color: RESUMEN_DEMO.alertasPendientes > 0 ? "text-red-400" : "text-emerald-400", bg: "bg-red-500/10" },
]

export function VistaPreviaResumen({ compact = false, minimal = false, sinResumenDia = false }: { compact?: boolean; minimal?: boolean; sinResumenDia?: boolean }) {
  const filasResumenDia = compact ? FILAS_RESUMEN_DIA.slice(0, 4) : FILAS_RESUMEN_DIA

  // Las tarjetas suben de a poco, de a una por vez (no las 4 juntas) — se
  // elige al azar cuál se mueve en cada tick, con un "+$X" que aparece y se
  // apaga, para que el badge "En vivo" de arriba se sienta real en vez de
  // decorativo. Utilidad neta no tiene su propio tick: siempre se deriva de
  // ventas y gastos, así que su chip acompaña al de cualquiera de esos dos
  // (con el signo que corresponda) pero no al de Disponible, que no la afecta.
  // Tope de ticks: en una sesión larga abierta no queda creciendo para
  // siempre. El tick solo corre mientras el panel está en pantalla — el
  // IntersectionObserver de abajo lo pausa del todo al salir de vista (no
  // solo le borra los valores) para que no siga sumando de fondo mientras
  // no se ve, y lo reinicia desde cero la próxima vez que vuelve a verse.
  const [ventasDelMes, setVentasDelMes] = useState(VENTAS_DEL_MES_BASE)
  const [gastosDelMes, setGastosDelMes] = useState(GASTOS_DEL_MES_BASE)
  const [disponible, setDisponible] = useState(DISPONIBLE_BASE)
  const [incrementos, setIncrementos] = useState<Record<string, number>>({})
  const rootRef = useRef<HTMLDivElement>(null)
  const ticksRef = useRef(0)

  useEffect(() => {
    const el = rootRef.current
    if (!el) return
    let intervalo: ReturnType<typeof setInterval> | null = null

    function tick() {
      if (ticksRef.current >= 12) return
      ticksRef.current++
      const metricas = ["ventas", "gastos", "disponible"] as const
      const metrica = metricas[Math.floor(Math.random() * metricas.length)]
      if (metrica === "ventas") {
        const monto = 1000 + Math.round((Math.random() * 4000) / 100) * 100
        setVentasDelMes((v) => v + monto)
        setIncrementos({ "Ventas del mes": monto, "Utilidad neta": monto })
      } else if (metrica === "gastos") {
        const monto = 300 + Math.round((Math.random() * 1200) / 100) * 100
        setGastosDelMes((g) => g + monto)
        setIncrementos({ "Gastos del mes": monto, "Utilidad neta": -monto })
      } else {
        const monto = 500 + Math.round((Math.random() * 2000) / 100) * 100
        setDisponible((d) => d + monto)
        setIncrementos({ "Disponible": monto })
      }
      setTimeout(() => setIncrementos({}), 1800)
    }

    function iniciar() {
      if (intervalo) return
      intervalo = setInterval(tick, 2500)
    }
    function pausarYReiniciar() {
      if (intervalo) {
        clearInterval(intervalo)
        intervalo = null
      }
      ticksRef.current = 0
      setVentasDelMes(VENTAS_DEL_MES_BASE)
      setGastosDelMes(GASTOS_DEL_MES_BASE)
      setDisponible(DISPONIBLE_BASE)
      setIncrementos({})
    }

    if (typeof IntersectionObserver === "undefined") {
      iniciar()
      return () => { if (intervalo) clearInterval(intervalo) }
    }

    const observer = new IntersectionObserver(
      ([entry]) => { entry.isIntersecting ? iniciar() : pausarYReiniciar() },
      { threshold: 0 }
    )
    observer.observe(el)
    return () => {
      observer.disconnect()
      if (intervalo) clearInterval(intervalo)
    }
  }, [])

  const CARDS = tarjetas(ventasDelMes, gastosDelMes, disponible)

  return (
    <div ref={rootRef} className="rounded-2xl border overflow-hidden" style={{ background: "rgba(5,12,35,0.9)", borderColor: "var(--c-border)" }}>
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-2.5 border-b" style={{ borderColor: "var(--c-border2)" }}>
        <div className="flex items-center gap-2">
          <span className="text-xs font-semibold" style={{ color: "var(--c-text2)" }}>Resumen general</span>
          <span className="hidden sm:flex items-center gap-1.5 text-[10px] font-medium text-emerald-400">
            <span className="relative flex w-1.5 h-1.5">
              <span className="absolute inline-flex w-full h-full rounded-full bg-emerald-400 opacity-75 animate-ping" />
              <span className="relative inline-flex w-1.5 h-1.5 rounded-full bg-emerald-400" />
            </span>
            En vivo
          </span>
        </div>
        <span className="text-[11px] border rounded-lg px-3 py-1" style={{ color: "var(--c-text4)", borderColor: "var(--c-border)" }}>Este mes</span>
      </div>

      {/* KPIs — 2 columnas en celular, 4 desde sm. En modo compact (mockup del
          hero, columna más angosta) la tipografía es un escalón más chica
          para que los 4 montos quepan sin cortarse. */}
      <div className="grid grid-cols-2 sm:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x" style={{ borderColor: "var(--c-border2)" }}>
        {CARDS.map((c) => (
          <div key={c.label} className={compact ? "p-2.5" : "p-3"}>
            <div className="flex items-start justify-between gap-1">
              <p className="text-[11px] truncate" style={{ color: "var(--c-text4)" }}>{c.label}</p>
              {incrementos[c.label] != null && (
                <span className="animate-fade-up shrink-0 text-[10px] font-bold px-1.5 py-0.5 rounded-md tabular-nums" style={{ background: "rgba(255,255,255,0.08)", color: c.color }}>
                  {incrementos[c.label] >= 0 ? "+" : ""}
                  {formatCLP(incrementos[c.label])}
                </span>
              )}
            </div>
            <p className={`${compact ? "text-sm sm:text-base" : "text-base sm:text-lg"} font-bold mt-0.5 truncate tabular-nums`} style={{ color: "var(--c-text)" }}>{c.valor}</p>
            {c.up !== null ? (
              <p className="text-[11px] font-semibold mt-0.5 tabular-nums" style={{ color: c.color }}>{c.up ? "↑" : "↓"} {c.pct}</p>
            ) : (
              <p className="text-[10px] mt-0.5" style={{ color: "var(--c-text4)" }}>{c.pct}</p>
            )}
          </div>
        ))}
      </div>

      {!minimal && (
        <>
          {/* Gráfico ingresos vs gastos */}
          <div className="p-4 border-b" style={{ borderColor: "var(--c-border2)" }}>
            <p className="text-xs mb-2" style={{ color: "var(--c-text3)" }}>Evolución de ventas y gastos</p>
            <GraficoVentasGastos ventasActual={ventasDelMes} gastosActual={gastosDelMes} />
          </div>

          {!sinResumenDia && (
            <div className={`p-4 ${compact ? "" : "border-b"}`} style={{ borderColor: "var(--c-border2)" }}>
              <p className="text-sm font-semibold mb-2" style={{ color: "var(--c-text)" }}>Resumen del día</p>
              <div className="space-y-0.5">
                {filasResumenDia.map((f) => (
                  <div key={f.label} className="flex items-center justify-between py-2 border-b last:border-0" style={{ borderColor: "var(--c-border2)" }}>
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className={`w-8 h-8 rounded-xl ${f.bg} flex items-center justify-center text-sm shrink-0`}>{f.icon}</div>
                      <span className="text-xs truncate" style={{ color: "var(--c-text2)" }}>{f.label}</span>
                    </div>
                    <span className={`text-sm font-bold shrink-0 ml-2 tabular-nums ${f.color}`}>{f.valor}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </>
      )}

      {!compact && !minimal && (
        <>
          {/* Mayores gastos + Productos más vendidos */}
          <div className="grid grid-cols-1 sm:grid-cols-2 divide-y sm:divide-y-0 sm:divide-x" style={{ borderColor: "var(--c-border2)" }}>
            <div className="p-4">
              <p className="text-sm font-semibold mb-3" style={{ color: "var(--c-text)" }}>Mayores gastos</p>
              <div className="space-y-2.5">
                {GASTOS_MAYORES_DEMO.map((g) => {
                  const max = GASTOS_MAYORES_DEMO[0].monto
                  const pct = Math.round((g.monto / max) * 100)
                  return (
                    <div key={g.categoria}>
                      <div className="flex items-center justify-between mb-1 text-xs">
                        <span style={{ color: "var(--c-text3)" }}>{g.categoria}</span>
                        <span className="font-semibold tabular-nums" style={{ color: "var(--c-text)" }}>{formatCLP(g.monto)}</span>
                      </div>
                      <div className="h-1.5 rounded-full overflow-hidden" style={{ background: "var(--c-card2)" }}>
                        <div className="h-full rounded-full bg-red-400" style={{ width: `${pct}%` }} />
                      </div>
                    </div>
                  )
                })}
              </div>
            </div>
            <div className="p-4">
              <p className="text-sm font-semibold mb-3" style={{ color: "var(--c-text)" }}>Productos más vendidos</p>
              <div className="space-y-2.5">
                {PRODUCTOS_MAS_VENDIDOS_DEMO.map((p) => (
                  <div key={p.nombre}>
                    <div className="flex items-center justify-between mb-1 text-xs gap-2">
                      <span className="truncate" style={{ color: "var(--c-text3)" }}>{p.emoji} {p.nombre}</span>
                      <span className="font-semibold shrink-0 tabular-nums" style={{ color: "var(--c-text)" }}>{p.pct}%</span>
                    </div>
                    <div className="h-1.5 rounded-full overflow-hidden" style={{ background: "var(--c-card2)" }}>
                      <div className="h-full rounded-full bg-sky-400" style={{ width: `${p.pct}%` }} />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Cuándo vendes más + Calendario y tareas */}
          <div className="grid grid-cols-1 sm:grid-cols-2 divide-y sm:divide-y-0 sm:divide-x" style={{ borderColor: "var(--c-border2)" }}>
            <div className="p-4">
              <p className="text-sm font-semibold mb-3" style={{ color: "var(--c-text)" }}>📈 Cuándo vendes más</p>
              {/* Barras + etiquetas en filas separadas (no anidadas en la misma
                  columna): una altura en % necesita que su padre directo tenga
                  una altura definida — si el label comparte esa misma columna
                  flex, el padre pasa a medirse por contenido y el % de la
                  barra se resuelve a 0. Mismo patrón que ya usa el gráfico de
                  barras de auth/mini-dashboard.tsx. */}
              <div className="flex items-end gap-1.5 h-16">
                {VENTAS_POR_DIA_DEMO.map((d) => (
                  <div key={d.dia} className="flex-1 h-full flex items-end">
                    <div className="w-full rounded-sm" style={{ height: `${d.pct}%`, background: d.dia === "Vie" ? "#38bdf8" : "rgba(56,189,248,0.4)" }} />
                  </div>
                ))}
              </div>
              <div className="flex gap-1.5 mt-1 mb-2">
                {VENTAS_POR_DIA_DEMO.map((d) => (
                  <span key={d.dia} className="flex-1 text-center text-[9px]" style={{ color: "var(--c-text4)" }}>{d.dia}</span>
                ))}
              </div>
              <p className="text-xs" style={{ color: "var(--c-text2)" }}>
                Pico los <span className="font-semibold text-sky-400">{CUANDO_VENDES_MAS_DEMO.diaTop}</span>, entre las <span className="font-semibold text-sky-400">{CUANDO_VENDES_MAS_DEMO.horaTop}</span>.
              </p>
              <p className="text-[11px] mt-1" style={{ color: "var(--c-text4)" }}>{CUANDO_VENDES_MAS_DEMO.nota}</p>
            </div>
            <div className="p-4">
              <p className="text-sm font-semibold mb-3" style={{ color: "var(--c-text)" }}>📅 Calendario y tareas</p>
              <div className="space-y-2">
                {EVENTOS_CALENDARIO_DEMO.map((e) => (
                  <div key={e.titulo} className="flex items-center justify-between gap-2 text-xs">
                    <div className="min-w-0">
                      <p className="truncate" style={{ color: "var(--c-text2)" }}>{e.titulo}</p>
                      <p className="text-[10px]" style={{ color: "var(--c-text4)" }}>{e.tipo} · {e.fecha}</p>
                    </div>
                    {e.monto && <span className="font-semibold text-red-400 shrink-0 tabular-nums">{formatCLP(e.monto)}</span>}
                  </div>
                ))}
              </div>
              <p className="text-[11px] text-sky-400 mt-2">Ver calendario completo →</p>
            </div>
          </div>
        </>
      )}
    </div>
  )
}
