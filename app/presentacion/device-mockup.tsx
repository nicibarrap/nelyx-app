import { VistaPreviaResumen } from "./vista-previa-resumen"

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
          <div className="hidden sm:flex flex-col w-[120px] md:w-[140px] shrink-0 border-r p-3 gap-0.5" style={{ borderColor: "#1E2A44" }}>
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
    </div>
  )
}
