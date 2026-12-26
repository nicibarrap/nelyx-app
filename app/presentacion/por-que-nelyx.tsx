import { CreditCard, ShieldCheck, CalendarClock, Bell, Send, CheckCircle2, TrendingUp, User } from "lucide-react"
import { formatCLP } from "@/lib/utils"
import { IconoWhatsApp } from "./iconos"

// Reemplaza las antiguas tarjetas de "Beneficios" + "Nuestra misión"/"Nuestra
// visión" (ninguna de las dos decía algo que esta sección no diga ya, mejor
// y con un mini-visual real en vez de solo texto). Mismo patrón de franja de
// ancho completo que "Cómo funciona" (ver vista-funciones.tsx), pero oscura
// — vuelve al tema base de la landing después del único quiebre claro
// deliberado de esa sección.
//
// Desktop/tablet: Bento grid (tarjeta 1 ocupa 2 columnas). Celular (<768px):
// las mismas 5 tarjetas se apilan con `position: sticky` y offsets
// escalonados — el efecto de "stacking cards" no necesita JS ni una
// librería de animación: es compositor-driven por definición, así que
// corre a 60fps solo y ya respeta prefers-reduced-motion (no hay ninguna
// animación nueva que anular, ver la regla global en globals.css).
//
// IMPORTANTE: `position: sticky` dejaba de funcionar acá porque el <div>
// raíz de page.tsx tenía `overflow: hidden` (se cambió a `overflow-x-clip`
// — contiene igual los destellos de FondoAnimado, que de todas formas es
// `position: fixed` y no depende de ese overflow).
const TARJETAS = [
  {
    id: "pagos",
    icon: CreditCard,
    color: "sky" as const,
    titulo: "Conecta tu máquina de pago",
    texto: "Cobra directo desde la venta sin tipear el monto dos veces ni cometer errores.",
  },
  {
    id: "permisos",
    icon: ShieldCheck,
    color: "sky" as const,
    titulo: "Permisos por empleado",
    texto: "Tú decides qué puede ver y hacer cada persona de tu equipo.",
  },
  {
    id: "costos",
    icon: CalendarClock,
    color: "sky" as const,
    titulo: "Costos fijos automáticos",
    texto: "Programa arriendo, servicios o sueldos y recibe alertas antes de vencer.",
  },
  {
    id: "cobranza",
    icon: IconoWhatsApp,
    color: "emerald" as const,
    titulo: "Cobranza por WhatsApp",
    texto: "Envía recordatorios con un clic y recupera tus cuentas por cobrar.",
  },
  {
    id: "utilidad",
    icon: TrendingUp,
    color: "emerald" as const,
    titulo: "Utilidad real al instante",
    texto: "Conoce cuánto ganas de verdad descontando costos y gastos del día.",
  },
]

// Offsets escalonados para el efecto de apilado en celular — considera el
// alto del navbar fijo superior para que ninguna tarjeta quede tapada.
const STICKY_MOVIL = [
  "sticky top-[84px] z-10 md:static md:z-auto",
  "sticky top-[98px] z-20 md:static md:z-auto",
  "sticky top-[112px] z-30 md:static md:z-auto",
  "sticky top-[126px] z-40 md:static md:z-auto",
  "sticky top-[140px] z-50 md:static md:z-auto",
]

type IconoTarjeta = React.ComponentType<{ className?: string; strokeWidth?: string | number }>

function Encabezado({ icon: Icon, color }: { icon: IconoTarjeta; color: "sky" | "emerald" }) {
  const tonos = color === "sky" ? "bg-sky-400/10 text-sky-400" : "bg-emerald-400/10 text-emerald-400"
  return (
    <div className="flex items-center gap-3">
      <div className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 ${tonos}`}>
        <Icon className="w-5 h-5" strokeWidth={1.75} />
      </div>
    </div>
  )
}

function BadgePago({ label, dot }: { label: string; dot: string }) {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/5 px-2.5 py-1 text-[11px] font-medium text-slate-300">
      <span className="w-1.5 h-1.5 rounded-full shrink-0" style={{ background: dot }} />
      {label}
    </span>
  )
}

// Terminal POS en línea (no hay ícono de "terminal de pago" en lucide-react)
// — cuerpo + pantalla + teclado numérico, igual de genérico que el resto de
// los íconos de línea del set, sin calcar el logo de ningún proveedor real.
function IconoTerminal({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <rect x="4" y="2" width="16" height="20" rx="2.5" stroke="currentColor" strokeWidth="1.5" />
      <rect x="7" y="5" width="10" height="6.5" rx="1" stroke="currentColor" strokeWidth="1.5" />
      <circle cx="8.5" cy="16" r="1" fill="currentColor" />
      <circle cx="12" cy="16" r="1" fill="currentColor" />
      <circle cx="15.5" cy="16" r="1" fill="currentColor" />
      <circle cx="8.5" cy="19" r="1" fill="currentColor" />
      <circle cx="12" cy="19" r="1" fill="currentColor" />
      <circle cx="15.5" cy="19" r="1" fill="currentColor" />
    </svg>
  )
}

// Línea punteada con 3 nodos (círculos) entre los medios de pago y el
// terminal — el "flujo" del mockup de referencia, adaptado a una franja
// horizontal para que se sostenga igual en una tarjeta angosta (celular)
// que en una ancha (escritorio), sin un SVG en zigzag que se rompería en
// los anchos intermedios.
function LineaConexion() {
  return (
    <div className="flex items-center gap-1.5 my-2.5 px-1" aria-hidden="true">
      <span className="flex-1 border-t border-dashed border-white/15" />
      <span className="w-1.5 h-1.5 rounded-full bg-white/25 shrink-0" />
      <span className="flex-1 border-t border-dashed border-white/15" />
      <span className="w-1.5 h-1.5 rounded-full bg-white/25 shrink-0" />
      <span className="flex-1 border-t border-dashed border-white/15" />
    </div>
  )
}

// Solo los 3 proveedores realmente integrados hoy (ver lib/pagos/) — se
// sacó Transbank del mockup de referencia porque todavía no está conectado.
function VisualPagos() {
  return (
    <div className="mt-4 rounded-xl border border-white/10 bg-black/20 p-3.5">
      <div className="flex flex-wrap items-center gap-2">
        <BadgePago label="Mercado Pago" dot="#2563EB" />
        <BadgePago label="TUU" dot="#A855F7" />
        <BadgePago label="SumUp" dot="#F97316" />
      </div>
      <LineaConexion />
      <div className="flex items-center justify-center gap-3 rounded-lg bg-white/5 border border-white/10 px-3 py-2.5">
        <IconoTerminal className="w-6 h-6 text-sky-400 shrink-0" />
        <CreditCard className="w-5 h-5 text-slate-400 shrink-0" strokeWidth={1.5} />
        <span className="text-sm font-semibold text-white tabular-nums font-sans">{formatCLP(15000)}</span>
      </div>
    </div>
  )
}

function FilaPermiso({ nombre, detalle, badge, tonoBadge }: { nombre: string; detalle: string; badge: string; tonoBadge: "emerald" | "sky" }) {
  const badgeClass = tonoBadge === "emerald" ? "bg-emerald-400/15 text-emerald-400" : "bg-sky-400/15 text-sky-400"
  return (
    <div className="flex items-center gap-3 rounded-xl border border-white/10 bg-black/20 px-3 py-2.5">
      <div className="w-8 h-8 rounded-full bg-sky-400/15 flex items-center justify-center text-sky-300 shrink-0">
        <User className="w-4 h-4" strokeWidth={1.75} />
      </div>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold text-white truncate font-sans">{nombre}</p>
        <p className="text-xs text-slate-400 truncate font-sans">{detalle}</p>
      </div>
      <span className={`shrink-0 rounded-full text-[11px] font-semibold px-2.5 py-1 font-sans ${badgeClass}`}>{badge}</span>
    </div>
  )
}

function VisualPermisos() {
  return (
    <div className="mt-4 space-y-2">
      <FilaPermiso nombre="Dueño" detalle="Acceso total" badge="Admin" tonoBadge="emerald" />
      <FilaPermiso nombre="Vendedor" detalle="Solo ventas y caja" badge="Restringido" tonoBadge="sky" />
    </div>
  )
}

function VisualCostos() {
  return (
    <div className="mt-4 rounded-xl border border-white/10 bg-black/20 p-3.5">
      <div className="flex items-center gap-2.5">
        <Bell className="w-4 h-4 text-sky-400 shrink-0" strokeWidth={1.75} />
        <p className="text-sm font-medium text-white font-sans">Arriendo <span className="text-slate-400 font-normal">· Vence en 3 días</span></p>
      </div>
      <div className="mt-2.5 h-1.5 rounded-full bg-white/10 overflow-hidden">
        <div className="h-full rounded-full bg-sky-400" style={{ width: "70%" }} />
      </div>
    </div>
  )
}

function VisualCobranza() {
  return (
    <div className="mt-4 flex items-center gap-3 rounded-xl bg-emerald-500/10 border border-emerald-400/20 px-3.5 py-3">
      <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" strokeWidth={1.75} />
      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold text-emerald-400 font-sans">Recordatorio enviado</p>
        <p className="text-xs text-slate-400 truncate font-sans">Hola María, tu saldo pendiente de...</p>
      </div>
      <div className="w-7 h-7 rounded-lg flex items-center justify-center shrink-0" style={{ background: "#25D366" }}>
        <Send className="w-3.5 h-3.5 text-white" strokeWidth={2} />
      </div>
    </div>
  )
}

function VisualUtilidad() {
  return (
    <div className="mt-4 flex flex-wrap items-center justify-between gap-y-2 gap-x-3 rounded-xl border border-white/10 bg-black/20 px-3.5 py-3">
      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-400/15 text-emerald-400 text-xs font-semibold px-2.5 py-1 tabular-nums font-sans">+24% margen neto</span>
      <svg width="64" height="24" viewBox="0 0 64 24" fill="none" className="shrink-0" aria-hidden="true">
        <polyline points="2,20 14,16 26,18 38,10 50,12 62,4" stroke="#34D399" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      <span className="text-sm font-bold text-white tabular-nums font-sans shrink-0">{formatCLP(380000)}</span>
    </div>
  )
}

const VISUALES: Record<string, () => React.JSX.Element> = {
  pagos: VisualPagos,
  permisos: VisualPermisos,
  costos: VisualCostos,
  cobranza: VisualCobranza,
  utilidad: VisualUtilidad,
}

export function PorQueNelyx() {
  return (
    <section
      id="por-que-nelyx"
      className="scroll-mt-24 py-20 md:py-28 px-5 relative overflow-x-clip"
      style={{ width: "100vw", marginInline: "calc(50% - 50vw)", background: "#070B14" }}
    >
      {/* Grilla sutil + destellos ambientales, igual que el resto de
          secciones oscuras de la landing (ver fondo-animado.tsx) pero
          estáticos y locales a esta sección, no fijos al viewport — acá no
          hace falta que se muevan, solo diferenciar del blanco de "Cómo
          funciona" de arriba. */}
      <div className="absolute inset-0 pointer-events-none" aria-hidden="true" style={{
        backgroundImage:
          "linear-gradient(rgba(148,197,255,0.05) 1px, transparent 1px), linear-gradient(90deg, rgba(148,197,255,0.05) 1px, transparent 1px)",
        backgroundSize: "42px 42px",
        maskImage: "radial-gradient(ellipse 80% 60% at 50% 0%, black 30%, transparent 85%)",
        WebkitMaskImage: "radial-gradient(ellipse 80% 60% at 50% 0%, black 30%, transparent 85%)",
      }} />
      <div className="absolute rounded-full pointer-events-none" aria-hidden="true" style={{
        width: 420, height: 420, top: "-10%", left: "-8%",
        background: "radial-gradient(circle, rgba(56,189,248,0.18), transparent 70%)", filter: "blur(70px)",
      }} />
      <div className="absolute rounded-full pointer-events-none" aria-hidden="true" style={{
        width: 380, height: 380, bottom: "-12%", right: "-6%",
        background: "radial-gradient(circle, rgba(52,211,153,0.14), transparent 70%)", filter: "blur(70px)",
      }} />

      <div className="relative max-w-6xl mx-auto">
        <div className="text-center max-w-2xl mx-auto">
          <p className="text-xs font-semibold tracking-wider uppercase text-sky-400 font-sans">Por qué Nelyx</p>
          <h2 className="font-heading text-3xl md:text-5xl font-bold text-white tracking-tight mt-3">Hecho para que tu negocio crezca sin enredos</h2>
          <p className="text-slate-400 mt-4 font-sans">Herramientas reales diseñadas para la operación diaria de pymes.</p>
        </div>

        <div className="mt-12 flex flex-col gap-6 pb-8 md:grid md:grid-cols-2 lg:grid-cols-3 md:gap-6 md:pb-0">
          {TARJETAS.map((t, idx) => {
            const Visual = VISUALES[t.id]
            const esAncha = idx === 0
            return (
              <div
                key={t.id}
                className={[
                  STICKY_MOVIL[idx],
                  esAncha ? "md:col-span-2" : "",
                  "flex flex-col justify-between max-h-[65vh] md:max-h-none",
                  "rounded-2xl p-5 md:p-6 lg:p-8",
                  "bg-[#0E1525] md:bg-white/[0.03] md:backdrop-blur-sm",
                  "border border-white/10 md:hover:border-white/20 transition-colors",
                  "shadow-[0_-12px_32px_rgba(0,0,0,0.65)] md:shadow-none",
                ].join(" ")}
              >
                <div>
                  <Encabezado icon={t.icon} color={t.color} />
                  <h3 className="font-heading text-lg md:text-xl font-semibold text-white tracking-tight mt-4">{t.titulo}</h3>
                  <p className="text-sm text-slate-400 mt-1.5 font-sans">{t.texto}</p>
                </div>
                <Visual />
              </div>
            )
          })}
        </div>
      </div>
    </section>
  )
}
