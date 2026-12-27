import Link from "next/link"
import {
  ScanLine, UserCheck, Package, Scale, Calculator, AlertTriangle, Users, Search, Percent, Wallet,
} from "lucide-react"
import { formatCLP } from "@/lib/utils"
import { IconoWhatsApp } from "../iconos"
import { RUBROS, type Rubro } from "./datos-rubros"
import { ACENTOS } from "./acentos-rubros"

type Icono = React.ComponentType<{ className?: string; strokeWidth?: string | number }>

const ICONOS: Record<string, Icono> = {
  venta: ScanLine,
  fiado: UserCheck,
  stock: Package,
  caja: Scale,
  cuadratura: Calculator,
  permisos: Users,
  catalogo: Search,
  margen: Percent,
  cxc: Wallet,
  alertas: AlertTriangle,
}

// Offsets escalonados para el efecto de apilado en celular — mismo patrón
// que por-que-nelyx.tsx, con 4 tarjetas en vez de 5.
const STICKY_MOVIL = [
  "sticky top-20 z-10 md:static",
  "sticky top-24 z-20 md:static",
  "sticky top-28 z-30 md:static",
  "sticky top-32 z-40 md:static",
]

function Barra({ pct, color }: { pct: number; color: string }) {
  return (
    <div className="h-1.5 rounded-full bg-slate-200 overflow-hidden">
      <div className="h-full rounded-full" style={{ width: `${pct}%`, background: color }} />
    </div>
  )
}

function BadgeClaro({ children, tono }: { children: React.ReactNode; tono: "verde" | "ambar" | "rojo" | "sky" }) {
  const clases = {
    verde: "bg-emerald-100 text-emerald-700",
    ambar: "bg-amber-100 text-amber-700",
    rojo: "bg-red-100 text-red-700",
    sky: "bg-sky-100 text-sky-700",
  }[tono]
  return <span className={`text-[11px] font-semibold px-2 py-0.5 rounded-full tabular-nums shrink-0 ${clases}`}>{children}</span>
}

// Mini-previews de cada tarjeta — réplica del contenido mostrado en los 6
// mockups de referencia (sección "Diseñado para..."), no datos inventados
// nuevos: mismos ejemplos que ya se usan en el resto del sitio (fiado,
// cuadratura de caja, stock bajo, etc).
const VISUALES: Record<string, Record<string, () => React.JSX.Element>> = {
  almacenes: {
    venta: () => (
      <div className="space-y-2">
        <div className="flex items-center justify-between text-xs text-slate-500">
          <span>Venta actual · Ticket #348</span>
        </div>
        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-sm"><span className="text-slate-700">Pan de molde Bimbo</span><span className="tabular-nums text-slate-900 font-medium">1 un · {formatCLP(2400)}</span></div>
          <div className="flex items-center justify-between text-sm"><span className="text-slate-700">Leche Soprole 1L</span><span className="tabular-nums text-slate-900 font-medium">1 un · {formatCLP(1150)}</span></div>
        </div>
        <div className="flex items-center justify-between pt-2 border-t border-slate-200">
          <span className="text-sm font-semibold text-slate-900">Total</span>
          <span className="text-sm font-bold text-slate-900 tabular-nums">{formatCLP(3550)}</span>
        </div>
        <div className="flex gap-1.5 pt-1">
          <BadgeClaro tono="verde">Efectivo</BadgeClaro>
          <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full border border-slate-300 text-slate-600">Tarjeta</span>
          <BadgeClaro tono="ambar">Pendiente</BadgeClaro>
        </div>
      </div>
    ),
    fiado: () => (
      <div className="space-y-2.5">
        <div className="flex items-center justify-between">
          <span className="text-sm font-semibold text-slate-900">Sra. Carmen · Pasaje 2</span>
        </div>
        <div className="flex items-center justify-between text-xs text-slate-500">
          <span>Saldo pendiente: <span className="font-semibold text-slate-700 tabular-nums">{formatCLP(18500)}</span></span>
          <span>Límite: <span className="tabular-nums">{formatCLP(50000)}</span></span>
        </div>
        <Barra pct={37} color="#10B981" />
        <div className="flex items-center justify-between pt-1">
          <BadgeClaro tono="verde">Nivel 1 - Amistoso</BadgeClaro>
          <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-emerald-700">
            <IconoWhatsApp className="w-3.5 h-3.5" color="#047857" /> Enviar por WhatsApp
          </span>
        </div>
      </div>
    ),
    stock: () => (
      <div className="space-y-2">
        <div className="flex items-center justify-between text-sm"><span className="text-slate-700">Aceite Natura 900ml</span><span className="text-slate-500 tabular-nums">3 un</span><BadgeClaro tono="ambar">Bajo</BadgeClaro></div>
        <div className="flex items-center justify-between text-sm"><span className="text-slate-700">Leche Entera 1L</span><BadgeClaro tono="sky">Por vencer</BadgeClaro></div>
        <div className="flex items-center justify-between text-sm"><span className="text-slate-700">Arroz Grado 1</span><BadgeClaro tono="rojo">Sin stock</BadgeClaro></div>
        <Link href="/presentacion/demo/productos" className="text-xs font-semibold text-emerald-600 inline-block pt-1">Ver lista de reposición →</Link>
      </div>
    ),
    caja: () => (
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <span className="text-sm font-semibold text-slate-900">Caja 1</span>
          <BadgeClaro tono="verde">Cuadró exacto</BadgeClaro>
        </div>
        <div className="space-y-1 text-sm">
          <div className="flex justify-between"><span className="text-slate-600">Efectivo</span><span className="tabular-nums font-medium text-slate-900">{formatCLP(78400)}</span></div>
          <div className="flex justify-between"><span className="text-slate-600">Tarjeta</span><span className="tabular-nums font-medium text-slate-900">{formatCLP(64200)}</span></div>
          <div className="flex justify-between"><span className="text-slate-600">Transferencia</span><span className="tabular-nums font-medium text-slate-900">{formatCLP(12000)}</span></div>
        </div>
        <div className="flex justify-between pt-2 border-t border-slate-200">
          <span className="text-sm font-semibold text-slate-900">Total caja:</span>
          <span className="text-sm font-bold text-slate-900 tabular-nums">{formatCLP(154600)}</span>
        </div>
      </div>
    ),
  },
  botillerias: {
    venta: () => (
      <div className="space-y-2">
        <span className="text-xs text-slate-500">Ticket #512 · Venta en curso</span>
        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-sm"><span className="text-slate-700">Pack Pisco Mistral + Coca-Cola</span><span className="tabular-nums text-slate-900 font-medium">{formatCLP(11500)}</span></div>
          <div className="flex items-center justify-between text-sm"><span className="text-slate-700">Cerveza Corona 6 un</span><span className="tabular-nums text-slate-900 font-medium">{formatCLP(6800)}</span></div>
        </div>
        <div className="flex items-center justify-between pt-2 border-t border-slate-200">
          <span className="text-sm font-semibold text-slate-900">Total: {formatCLP(18300)}</span>
        </div>
        <div className="flex gap-1.5">
          <BadgeClaro tono="sky">Efectivo</BadgeClaro>
          <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full border border-slate-300 text-slate-600">Tarjeta</span>
          <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full border border-slate-300 text-slate-600">Transferencia</span>
        </div>
      </div>
    ),
    cuadratura: () => (
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <span className="text-sm font-semibold text-slate-900">Caja 1 · Turno Nocturno</span>
        </div>
        <div className="space-y-1 text-sm">
          <div className="flex justify-between"><span className="text-slate-600">Efectivo inicial</span><span className="tabular-nums font-medium text-slate-900">{formatCLP(50000)}</span></div>
          <div className="flex justify-between"><span className="text-slate-600">Debería haber</span><span className="tabular-nums font-medium text-slate-900">{formatCLP(265400)}</span></div>
        </div>
        <div className="flex items-center justify-between pt-2 border-t border-slate-200">
          <BadgeClaro tono="verde">Cuadró exacto</BadgeClaro>
          <span className="text-sm font-bold text-slate-900 tabular-nums">Ventas: {formatCLP(215400)}</span>
        </div>
      </div>
    ),
    stock: () => (
      <div className="space-y-2.5">
        <div className="flex flex-wrap gap-1.5">
          {["Cervezas", "Destilados", "Cigarros", "Hielo"].map((c) => (
            <span key={c} className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-slate-100 text-slate-600">{c}</span>
          ))}
        </div>
        <div className="flex items-center justify-between text-sm"><span className="text-slate-700">Corona Pack 6 un</span><span className="text-slate-500 tabular-nums">5 un</span><BadgeClaro tono="ambar">Bajo</BadgeClaro></div>
        <div className="flex items-center justify-between text-sm"><span className="text-slate-700">Hielo Cubo 2.5kg</span><span className="text-slate-500 tabular-nums">24 un</span><BadgeClaro tono="verde">Stock OK</BadgeClaro></div>
      </div>
    ),
    permisos: () => (
      <div className="space-y-2.5">
        <div className="flex items-center justify-between text-sm"><span className="text-slate-700">Dueño</span><span className="text-slate-500">Acceso total</span><BadgeClaro tono="verde">Admin</BadgeClaro></div>
        <div className="flex items-center justify-between text-sm"><span className="text-slate-700">Vendedor Nocturno</span><span className="text-slate-500">Solo ventas y caja</span><BadgeClaro tono="sky">Restringido</BadgeClaro></div>
      </div>
    ),
  },
  ferreterias: {
    catalogo: () => (
      <div className="space-y-2">
        <div className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs text-slate-500">Búsqueda: Taladro</div>
        <div className="flex items-center justify-between text-sm"><span className="text-slate-700">Taladro Percutor Bosch 650W</span><span className="text-slate-500 tabular-nums">12 un</span><BadgeClaro tono="verde">Stock OK</BadgeClaro></div>
        <div className="flex items-center justify-between text-sm"><span className="text-slate-700">Tornillo Autoperforante 10x3/4&quot;</span><span className="text-slate-500 tabular-nums">8 un</span><BadgeClaro tono="ambar">Bajo</BadgeClaro></div>
        <div className="flex items-center justify-between text-sm"><span className="text-slate-700">Cinta Métrica Stanley 5m</span><span className="text-slate-500 tabular-nums">18 un</span></div>
      </div>
    ),
    margen: () => (
      <div className="space-y-2">
        <span className="text-sm font-semibold text-slate-900">Taladro Percutor Bosch 650W</span>
        <p className="text-xs text-slate-500">Precio venta {formatCLP(64900)} · Costo {formatCLP(48500)}</p>
        <div className="inline-flex"><BadgeClaro tono="verde">Utilidad: {formatCLP(16400)} (25.3% margen)</BadgeClaro></div>
      </div>
    ),
    cxc: () => (
      <div className="space-y-2">
        <span className="text-sm font-semibold text-slate-900">Constructora Sur · Saldo pendiente {formatCLP(185000)}</span>
        <p className="text-xs font-medium text-amber-600">Vence en 3 días</p>
        <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold px-2.5 py-1 rounded-lg border border-slate-200 text-emerald-700">
          <IconoWhatsApp className="w-3.5 h-3.5" color="#047857" /> Recordatorio WhatsApp
        </span>
      </div>
    ),
    alertas: () => (
      <div className="space-y-2.5">
        <div className="flex items-center justify-between text-sm"><span className="text-slate-700">Adhesivo de Montaje 300g</span><span className="text-slate-500 tabular-nums">0 un</span><BadgeClaro tono="rojo">Sin stock</BadgeClaro></div>
        <div className="flex items-center justify-between text-sm"><span className="text-slate-700">Disco de Corte 4.5&quot;</span><span className="text-slate-500 tabular-nums">4 un</span><BadgeClaro tono="ambar">Bajo</BadgeClaro></div>
        <p className="text-xs text-slate-500 pt-1">Valor inventario: <span className="font-semibold text-slate-700 tabular-nums">{formatCLP(14280000)}</span></p>
      </div>
    ),
  },
}

export function SeccionBeneficiosRubro({ rubro }: { rubro: Rubro }) {
  const a = ACENTOS[rubro.acento]
  const otrosRubros = RUBROS.filter((r) => r.slug !== rubro.slug)
  const visuales = VISUALES[rubro.slug]

  return (
    <section
      className="py-20 md:py-28 px-4 sm:px-6"
      style={{ width: "100vw", marginInline: "calc(50% - 50vw)", background: "#F8FAFC" }}
    >
      <div className="max-w-3xl mx-auto text-center mb-12 md:mb-16">
        <span className={`inline-block text-[11px] font-semibold tracking-wider uppercase px-3 py-1 rounded-full ${a.badge}`}>
          {rubro.beneficiosBadge}
        </span>
        <h2 className="font-heading text-3xl md:text-4xl font-bold text-[#0F172A] tracking-tight mt-3">{rubro.beneficiosTitulo}</h2>
        <p className="text-slate-600 mt-3">{rubro.beneficiosSubtitulo}</p>
      </div>

      <div className="flex flex-col gap-6 px-0 md:grid md:grid-cols-2 md:gap-6 max-w-5xl mx-auto">
        {rubro.tarjetas.map((t, idx) => {
          const Icon = ICONOS[t.id]
          const Visual = visuales[t.id]
          return (
            <div
              key={t.id}
              className={[
                STICKY_MOVIL[idx],
                "rounded-2xl bg-white p-6 border shadow-lg md:shadow-sm",
                idx === 0 ? a.tarjetaDestacada : "border-slate-200",
              ].join(" ")}
            >
              <div className="flex items-center gap-3">
                <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${a.iconoCabecera}`}>
                  <Icon className="w-5 h-5 text-white" strokeWidth={1.75} />
                </div>
                <h3 className="font-heading font-bold text-lg text-[#0F172A]">{t.titulo}</h3>
              </div>
              <p className="text-sm text-slate-600 mt-2 mb-5">{t.texto}</p>
              <div className="bg-[#F8FAFC] border border-slate-200/80 rounded-xl p-4 text-xs">
                <Visual />
              </div>
            </div>
          )
        })}
      </div>

      <div className="mt-14 text-center">
        <p className="text-sm text-slate-500 mb-4">¿Tienes otro tipo de negocio?</p>
        <div className="inline-flex flex-wrap justify-center gap-3">
          {otrosRubros.map((r) => (
            <Link
              key={r.slug}
              href={`/presentacion/para/${r.slug}`}
              className="bg-white border border-slate-200 hover:border-slate-300 text-slate-700 font-medium text-sm px-5 py-2.5 rounded-full shadow-xs transition-all"
            >
              Ver para {r.slug === "almacenes" ? "Almacenes" : r.slug === "botillerias" ? "Botillerías" : "Ferreterías"} →
            </Link>
          ))}
        </div>
      </div>
    </section>
  )
}
