import { formatCLP } from "@/lib/utils"
import { VistaPreviaResumen } from "./vista-previa-resumen"
import { VENTAS_POR_DIA_DEMO } from "./demo/datos-demo"

// Un solo laptop (no laptop + celular aparte) con un sidebar lateral que
// replica el menú real del dashboard (mismos labels e íconos que
// components/dashboard/sidebar.tsx) junto al panel real de resumen — para
// que se vea como una captura genuina de la app, no una ilustración
// inventada. Atrás, la misma marca geométrica de dos líneas en X que ya usa
// el fondo de app/auth/login/page.tsx (ahí documentada como "eco abstracto
// del logo"), recoloreada a los acentos de la landing.
const SIDEBAR_NELYX = [
  { icon: "◈", label: "Resumen", activo: true },
  { icon: "🛒", label: "Venta" },
  { icon: "▤", label: "Caja" },
  { icon: "▣", label: "Productos" },
  { icon: "◎", label: "Deudas" },
  { icon: "▦", label: "Reportes" },
  { icon: "⚙️", label: "Configuración" },
]

// KPIs del celular — mismos montos que usa VistaPreviaResumen (1.250.000 /
// 870.000, +18%/-8%), no cifras nuevas: es una segunda vista del mismo panel
// demo, tiene que coincidir con lo que muestra el laptop al lado.
const KPIS_CELULAR = [
  { label: "Ventas del mes", valor: formatCLP(1250000), pct: "+18%", color: "#4ADE80" },
  { label: "Gastos del mes", valor: formatCLP(870000), pct: "-8%", color: "#F87171" },
]

// Mockup de celular superpuesto en la esquina inferior izquierda del laptop
// (pedido explícito, replicando el mockup de referencia) — vista estática
// (sin el ticker "en vivo" del laptop) para no tener que sincronizar dos
// temporizadores independientes mostrando montos distintos a la vez.
// Oculto bajo lg: superpuesto sobre un laptop ya angosto en tablet/celular
// se ve amontonado, no da espacio para que respire.
function MockupCelular() {
  return (
    <div className="hidden lg:block absolute z-20 pointer-events-none" style={{ left: "-9%", bottom: "-9%", width: "32%", maxWidth: 190 }}>
      <div className="rounded-[1.5rem] border-[6px] shadow-2xl overflow-hidden" style={{ borderColor: "#1E2A44", background: "#0B1220" }}>
        {/* Barra de estado */}
        <div className="flex items-center justify-between px-3 pt-2 pb-1">
          <span className="text-[9px] font-semibold text-white">9:41</span>
          <div className="flex items-center gap-1">
            <div className="flex items-end gap-[1.5px] h-[7px]">
              <span className="w-[2px] rounded-sm bg-white" style={{ height: "40%" }} />
              <span className="w-[2px] rounded-sm bg-white" style={{ height: "65%" }} />
              <span className="w-[2px] rounded-sm bg-white" style={{ height: "85%" }} />
              <span className="w-[2px] rounded-sm bg-white" style={{ height: "100%" }} />
            </div>
            <div className="w-3 h-[7px] rounded-[2px] border border-white relative shrink-0">
              <span className="absolute inset-[1px] bg-white rounded-[1px]" style={{ right: "25%" }} />
            </div>
          </div>
        </div>

        {/* Header */}
        <div className="flex items-center justify-between px-3 pt-1 pb-2">
          <span className="text-[10px] font-semibold text-white">Resumen general</span>
          <span className="w-4 h-4 rounded-full flex items-center justify-center text-[9px]" style={{ background: "rgba(255,255,255,0.08)", color: "#94A3B8" }}>+</span>
        </div>

        {/* KPIs */}
        <div className="grid grid-cols-2 gap-1.5 px-3">
          {KPIS_CELULAR.map((k) => (
            <div key={k.label} className="rounded-lg p-1.5" style={{ background: "rgba(255,255,255,0.04)" }}>
              <p className="text-[7px] truncate" style={{ color: "#64748B" }}>{k.label}</p>
              <p className="text-[10px] font-bold text-white truncate tabular-nums">{k.valor}</p>
              <p className="text-[7px] font-semibold tabular-nums" style={{ color: k.color }}>{k.pct}</p>
            </div>
          ))}
        </div>

        {/* Pestañas rápidas */}
        <div className="flex gap-1 px-3 mt-1.5">
          {["Resumen", "Detalles", "Productos"].map((t, i) => (
            <span
              key={t}
              className="flex-1 text-center text-[6px] font-medium py-1 rounded-md truncate"
              style={i === 0 ? { background: "rgba(56,189,248,0.15)", color: "#38BDF8" } : { color: "#64748B" }}
            >
              {t}
            </span>
          ))}
        </div>

        {/* Mini gráfico — mismo dato real (VENTAS_POR_DIA_DEMO) que usa la
            sección "Cuándo vendes más" del panel completo, no barras inventadas. */}
        <div className="px-3 pt-2.5">
          <p className="text-[7px] mb-1" style={{ color: "#94A3B8" }}>Evolución de ventas y gastos</p>
          <div className="flex items-end gap-[3px] h-9">
            {VENTAS_POR_DIA_DEMO.map((d) => (
              <div key={d.dia} className="flex-1 h-full flex items-end">
                <div className="w-full rounded-[1px]" style={{ height: `${d.pct}%`, background: "#38BDF8" }} />
              </div>
            ))}
          </div>
        </div>

        {/* Franja cortada por el borde del teléfono — a propósito, replica
            el recorte del mockup de referencia en vez de agregar contenido
            nuevo que nunca se termina de ver. */}
        <div className="px-3 pt-2.5 pb-6 overflow-hidden" style={{ maxHeight: 22 }}>
          <p className="text-[7px]" style={{ color: "#64748B" }}>Gastos del mes</p>
        </div>

        {/* Home indicator */}
        <div className="flex justify-center pb-1.5">
          <div className="w-8 h-[3px] rounded-full" style={{ background: "rgba(255,255,255,0.3)" }} />
        </div>
      </div>
    </div>
  )
}

export function DispositivosMockup() {
  return (
    <div className="relative w-full">
      {/* Marca X de fondo */}
      <svg
        className="absolute -z-10 top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[140%] h-[140%] opacity-[0.16] pointer-events-none"
        viewBox="0 0 400 400" fill="none" aria-hidden="true"
      >
        <defs>
          <linearGradient id="xbrand-landing" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#38BDF8" stopOpacity="0" />
            <stop offset="50%" stopColor="#38BDF8" stopOpacity="1" />
            <stop offset="100%" stopColor="#4ADE80" stopOpacity="0" />
          </linearGradient>
        </defs>
        <line x1="0" y1="0" x2="400" y2="400" stroke="url(#xbrand-landing)" strokeWidth="3" />
        <line x1="400" y1="0" x2="0" y2="400" stroke="url(#xbrand-landing)" strokeWidth="3" />
      </svg>

      {/* Laptop */}
      <div className="rounded-xl border-[8px] sm:border-[10px] shadow-2xl" style={{ borderColor: "#1E2A44", background: "#0B1220" }}>
        {/* Barra de navegador — deja claro que es un sitio real, no una app genérica */}
        <div className="flex items-center gap-2 px-3 py-2" style={{ background: "#0F1B38" }}>
          <span className="w-2.5 h-2.5 rounded-full" style={{ background: "#F87171" }} />
          <span className="w-2.5 h-2.5 rounded-full" style={{ background: "#FBBF24" }} />
          <span className="w-2.5 h-2.5 rounded-full" style={{ background: "#4ADE80" }} />
          <span className="ml-2 px-3 py-0.5 rounded-md text-[10px] truncate" style={{ background: "rgba(255,255,255,0.06)", color: "#64748B" }}>
            app.nelyx.cl
          </span>
        </div>

        <div className="flex" style={{ background: "#0B1220" }}>
          {/* Sidebar — mismos módulos reales del dashboard, versión en miniatura */}
          <div className="hidden sm:flex flex-col w-[96px] md:w-[120px] shrink-0 border-r p-2 md:p-3 gap-0.5" style={{ borderColor: "#1E2A44" }}>
            <div className="flex items-center gap-1.5 px-1 pb-3 mb-1 border-b" style={{ borderColor: "#1E2A44" }}>
              <span className="text-[11px] font-bold tracking-wide" style={{ color: "#38BDF8" }}>NELYX</span>
            </div>
            {SIDEBAR_NELYX.map((m) => (
              <div
                key={m.label}
                className="flex items-center gap-2 px-2 py-1.5 rounded-lg text-[10px] md:text-[11px]"
                style={m.activo ? { background: "rgba(56,189,248,0.12)", color: "#38BDF8" } : { color: "#64748B" }}
              >
                <span className="w-3 text-center shrink-0">{m.icon}</span>
                <span className="truncate">{m.label}</span>
              </div>
            ))}
          </div>

          {/* Panel real — KPIs + gráfico, sin "Resumen del día" para no repetir
              el mismo contenido que ya se ve más abajo en "Cómo funciona →
              Resumen" (ahí sí con su lista completa). */}
          <div className="flex-1 min-w-0 p-2 sm:p-3">
            <VistaPreviaResumen compact sinResumenDia />
          </div>
        </div>
      </div>

      {/* Base del laptop */}
      <div className="h-3 sm:h-4 mx-auto rounded-b-2xl" style={{ width: "92%", background: "linear-gradient(180deg, #1E2A44, #0B1220)" }} />
      <div className="h-1.5 mx-auto rounded-full mt-1" style={{ width: "28%", background: "#334155" }} />

      <MockupCelular />
    </div>
  )
}
