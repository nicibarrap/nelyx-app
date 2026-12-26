"use client"
import { CupSoda, Milk, Sandwich, Beer, ChevronDown, Clock, Check, Banknote, CreditCard, Wallet } from "lucide-react"
import { formatCLP } from "@/lib/utils"
import { PRODUCTOS_DEMO, CLIENTES_DEMO, CAJA_DEMO } from "./demo/datos-demo"

// Tarjetas de la sección "Cómo funciona" (fondo claro, estilo SaaS financiera)
// — a propósito separadas de vista-previa-tabs.tsx (fondo oscuro, se usa en
// la demo navegable): misma idea de "vistazo real con datos de ejemplo" pero
// con su propia paleta clara, para no mezclar temas claro/oscuro en un mismo
// componente compartido. Reusa PRODUCTOS_DEMO/CLIENTES_DEMO/CAJA_DEMO donde
// calzan exacto con los mockups; el resto (KPIs "de hoy", vencimientos,
// método Transferencia) es un recorte ilustrativo propio de esta tarjeta,
// mismo patrón que ya usa VistaPreviaVenta al mostrar solo 3 de 8 productos.

function CardShell({ children }: { children: React.ReactNode }) {
  // min-h-[380px] en todos los tamaños: evita que la tarjeta salte de alto
  // al cambiar de pestaña con un click (escritorio) y, en celular, hace que
  // las 5 pestañas del carrusel se vean a la misma altura al deslizar entre
  // ellas (pedido explícito — se probó solo en lg: una ronda antes, pero
  // dejaba a cada pestaña con su propia altura natural y se sentía
  // inconsistente al swipear). Ver Resumen (como-funciona-cards.tsx) para
  // cómo se acotó el contenido más largo en vez de inflar los demás.
  return (
    <div className="bg-white border border-[#E2E8F0] shadow-sm rounded-2xl p-6 min-h-[380px] flex flex-col justify-between">
      {children}
    </div>
  )
}

function EnVivo() {
  return (
    <span className="flex items-center gap-1.5 text-[11px] font-medium text-emerald-600">
      <span className="relative flex w-1.5 h-1.5">
        <span className="absolute inline-flex w-full h-full rounded-full bg-emerald-500 opacity-75 animate-ping" />
        <span className="relative inline-flex w-1.5 h-1.5 rounded-full bg-emerald-500" />
      </span>
      En vivo
    </span>
  )
}

function CardHeader({ titulo, pill }: { titulo: string; pill: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between mb-4">
      <div className="flex items-center gap-2">
        <span className="text-sm font-semibold text-[#0F172A]">{titulo}</span>
        <EnVivo />
      </div>
      <span className="flex items-center gap-1 text-xs font-medium text-[#475569] border border-[#E2E8F0] rounded-lg px-2.5 py-1">{pill}</span>
    </div>
  )
}

const ICONO_PRODUCTO: Record<string, { icon: typeof CupSoda; bg: string; color: string }> = {
  p1: { icon: CupSoda, bg: "bg-sky-50", color: "text-sky-600" },
  p2: { icon: Sandwich, bg: "bg-amber-50", color: "text-amber-600" },
  p3: { icon: Milk, bg: "bg-blue-50", color: "text-blue-600" },
  p4: { icon: Beer, bg: "bg-orange-50", color: "text-orange-600" },
}

function IconoProducto({ id }: { id: string }) {
  const cfg = ICONO_PRODUCTO[id]
  if (!cfg) return null
  const Icon = cfg.icon
  return (
    <span className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${cfg.bg}`}>
      <Icon className={`w-4 h-4 ${cfg.color}`} />
    </span>
  )
}

// ── Resumen ──────────────────────────────────────────────────────────────

const KPIS_HOY = [
  { label: "Ventas hoy", valor: 127500, pct: "+14%", positivo: true },
  { label: "Gastos hoy", valor: 38200, pct: "-5%", positivo: false },
  { label: "Utilidad hoy", valor: 89300, pct: "+18%", positivo: true },
]

const PRODUCTOS_MAS_VENDIDOS_HOY = [
  { nombre: "Coca-Cola 1.5L", unidades: 34, pct: 85 },
  { nombre: "Pan de molde", unidades: 21, pct: 55 },
  { nombre: "Leche entera 1L", unidades: 16, pct: 40 },
]

const PROXIMOS_VENCIMIENTOS = [
  { titulo: "Sueldo Nicolás", fecha: "Mañana", monto: 20000, estado: "Programado" as const },
  { titulo: "Arriendo Local", fecha: "4 Nov", monto: 150000, estado: "Pendiente" as const },
  { titulo: "Internet Fibra", fecha: "15 Nov", monto: 35000, estado: "Programado" as const },
]

const ESTADO_BADGE = {
  Programado: "bg-blue-50 text-blue-600",
  Pendiente: "bg-amber-50 text-amber-600",
}

export function TarjetaResumen() {
  return (
    <CardShell>
      <div>
        <CardHeader titulo="Resumen del día" pill={<>Hoy <ChevronDown className="w-3 h-3" /></>} />
        <div className="grid grid-cols-3 gap-3 pb-4 mb-4 border-b border-[#E2E8F0]">
          {KPIS_HOY.map((k) => (
            <div key={k.label}>
              <p className="text-[11px] text-[#64748B]">{k.label}</p>
              <p className="text-sm sm:text-base font-bold text-[#0F172A] mt-0.5 tabular-nums">{formatCLP(k.valor)}</p>
              <p className={`text-[11px] font-semibold mt-0.5 tabular-nums ${k.positivo ? "text-emerald-600" : "text-red-500"}`}>{k.pct}</p>
            </div>
          ))}
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
          <div>
            <p className="text-xs font-semibold text-[#0F172A] mb-2.5">Productos más vendidos</p>
            <div className="space-y-2.5">
              {PRODUCTOS_MAS_VENDIDOS_HOY.map((p) => (
                <div key={p.nombre}>
                  <div className="flex items-center justify-between text-xs mb-1">
                    <span className="text-[#475569] truncate">{p.nombre}</span>
                    <span className="font-semibold text-[#0F172A] shrink-0 ml-2">{p.unidades} un.</span>
                  </div>
                  <div className="h-1.5 rounded-full bg-[#F1F5F9] overflow-hidden">
                    <div className="h-full rounded-full bg-blue-500" style={{ width: `${p.pct}%` }} />
                  </div>
                </div>
              ))}
            </div>
          </div>
          <div>
            <p className="text-xs font-semibold text-[#0F172A] mb-2.5">Próximos vencimientos</p>
            <div className="space-y-2.5">
              {PROXIMOS_VENCIMIENTOS.map((e, idx) => (
                // El 3er vencimiento solo se ve desde lg: en celular esta
                // pestaña (Resumen) ya era la más larga de las 5 del
                // carrusel — con 2 alcanza para mostrar la idea sin ser la
                // que fuerza la altura pareja de todas (pedido explícito;
                // en escritorio se mantienen los 3).
                <div
                  key={e.titulo}
                  className={`flex items-center justify-between gap-2 text-xs ${idx === 2 ? "hidden lg:flex" : ""}`}
                >
                  <div className="min-w-0">
                    <p className="text-[#0F172A] font-medium truncate">{e.titulo}</p>
                    <p className="text-[#64748B] tabular-nums">{e.fecha} · {formatCLP(e.monto)}</p>
                  </div>
                  <span className={`shrink-0 text-[10px] font-semibold px-2 py-0.5 rounded-full ${ESTADO_BADGE[e.estado]}`}>{e.estado}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </CardShell>
  )
}

// ── Venta ────────────────────────────────────────────────────────────────

const PRODUCTOS_VENTA = PRODUCTOS_DEMO.slice(0, 3)
const TOTAL_VENTA = PRODUCTOS_VENTA.reduce((s, p) => s + p.precio, 0)
const METODOS_PAGO = [
  { id: "efectivo", label: "Efectivo", icon: Banknote },
  { id: "tarjeta", label: "Tarjeta", icon: CreditCard },
  { id: "transferencia", label: "Transferencia", icon: Wallet },
]

export function TarjetaVenta() {
  return (
    <CardShell>
      <div>
        <CardHeader titulo="Nueva venta" pill={`${PRODUCTOS_VENTA.length} ítems`} />
        <div className="space-y-3">
          {PRODUCTOS_VENTA.map((p) => (
            <div key={p.id} className="flex items-center justify-between text-xs">
              <span className="flex items-center gap-2.5 min-w-0 text-[#475569]">
                <IconoProducto id={p.id} />
                <span className="truncate">{p.nombre} <span className="text-[#94A3B8]">· 1 un.</span></span>
              </span>
              <span className="font-semibold text-[#0F172A] shrink-0 ml-2 tabular-nums">{formatCLP(p.precio)}</span>
            </div>
          ))}
        </div>
        <div className="flex items-center justify-between pt-3 mt-3 border-t border-[#E2E8F0]">
          <span className="text-sm font-semibold text-[#0F172A]">Total</span>
          <span className="text-lg font-bold text-blue-600 tabular-nums">{formatCLP(TOTAL_VENTA)}</span>
        </div>
      </div>
      <div>
        <div className="grid grid-cols-3 gap-2 mb-4">
          {METODOS_PAGO.map((m) => {
            const Icon = m.icon
            const activo = m.id === "efectivo"
            return (
              <div
                key={m.id}
                className={`flex flex-col items-center gap-1 py-2.5 rounded-xl border text-[11px] font-medium ${
                  activo ? "border-blue-500 bg-blue-50 text-blue-600" : "border-[#E2E8F0] text-[#64748B]"
                }`}
              >
                <Icon className="w-4 h-4" />
                {m.label}
              </div>
            )
          })}
        </div>
        <button type="button" className="w-full h-11 rounded-xl bg-blue-600 text-white text-sm font-semibold">
          Confirmar venta
        </button>
      </div>
    </CardShell>
  )
}

// ── Caja ─────────────────────────────────────────────────────────────────

const VENTAS_TURNO = [
  { metodo: "Efectivo", monto: CAJA_DEMO.ventasEfectivo, icon: Banknote },
  { metodo: "Tarjeta", monto: CAJA_DEMO.ventasTarjeta, icon: CreditCard },
  { metodo: "Transferencia", monto: 8500, icon: Wallet },
]

export function TarjetaCaja() {
  const deberiaHaber = CAJA_DEMO.montoApertura + CAJA_DEMO.ventasEfectivo
  return (
    <CardShell>
      <div>
        <CardHeader titulo="Caja abierta" pill={<><Clock className="w-3 h-3" /> {CAJA_DEMO.horaApertura}</>} />
        <div className="grid grid-cols-2 gap-3 pb-4 mb-4 border-b border-[#E2E8F0]">
          <div>
            <p className="text-[11px] text-[#64748B]">Efectivo inicial</p>
            <p className="text-base font-bold text-[#0F172A] mt-0.5 tabular-nums">{formatCLP(CAJA_DEMO.montoApertura)}</p>
          </div>
          <div>
            <p className="text-[11px] text-[#64748B]">Debería haber ahora</p>
            <p className="text-base font-bold text-emerald-600 mt-0.5 tabular-nums">{formatCLP(deberiaHaber)}</p>
          </div>
        </div>
        <p className="text-xs font-semibold text-[#0F172A] mb-2.5">Ventas de este turno</p>
        <div className="space-y-2.5">
          {VENTAS_TURNO.map((v) => (
            <div key={v.metodo} className="flex items-center justify-between text-xs">
              <span className="flex items-center gap-2.5 text-[#475569]">
                <span className="w-8 h-8 rounded-lg bg-[#F1F5F9] flex items-center justify-center">
                  <v.icon className="w-4 h-4 text-[#475569]" />
                </span>
                {v.metodo}
              </span>
              <span className="font-semibold text-[#0F172A] tabular-nums">{formatCLP(v.monto)}</span>
            </div>
          ))}
        </div>
      </div>
      <div className="flex items-center justify-between pt-4 mt-4 border-t border-[#E2E8F0]">
        <span className="flex items-center gap-1.5 text-xs font-semibold text-emerald-600">
          <Check className="w-3.5 h-3.5" /> Cuadratura al día
        </span>
        <button type="button" className="text-xs font-semibold text-[#475569] border border-[#E2E8F0] rounded-lg px-3 py-1.5">
          Cerrar turno
        </button>
      </div>
    </CardShell>
  )
}

// ── Productos ────────────────────────────────────────────────────────────

const PRODUCTOS_TAB = PRODUCTOS_DEMO.slice(0, 4)
const STOCK_BAJO_TOTAL = PRODUCTOS_DEMO.filter((p) => p.stock <= 5).length

export function TarjetaProductos() {
  return (
    <CardShell>
      <div>
        <CardHeader titulo="Productos" pill={`${PRODUCTOS_DEMO.length} en total`} />
        <div className="grid grid-cols-2 gap-3 pb-4 mb-4 border-b border-[#E2E8F0]">
          <div>
            <p className="text-[11px] text-[#64748B]">Stock bajo</p>
            <p className="text-base font-bold text-amber-600 mt-0.5 tabular-nums">{STOCK_BAJO_TOTAL}</p>
          </div>
          <div>
            <p className="text-[11px] text-[#64748B]">Total productos</p>
            <p className="text-base font-bold text-[#0F172A] mt-0.5 tabular-nums">{PRODUCTOS_DEMO.length}</p>
          </div>
        </div>
        <div className="space-y-3">
          {PRODUCTOS_TAB.map((p) => (
            <div key={p.id} className="flex items-center justify-between text-xs gap-2">
              <span className="flex items-center gap-2.5 min-w-0 text-[#475569]">
                <IconoProducto id={p.id} />
                <span className="truncate">{p.nombre}</span>
              </span>
              <span className="text-right shrink-0">
                <span className="block font-semibold text-[#0F172A] tabular-nums">{formatCLP(p.precio)}</span>
                <span className={`flex items-center gap-1 justify-end text-[10px] tabular-nums ${p.stock <= 5 ? "text-amber-600 font-semibold" : "text-[#94A3B8]"}`}>
                  {p.stock} en stock
                </span>
              </span>
            </div>
          ))}
        </div>
      </div>
    </CardShell>
  )
}

// ── Clientes ─────────────────────────────────────────────────────────────

export function TarjetaClientes() {
  const conDeuda = CLIENTES_DEMO.filter((c) => c.deuda > 0).length
  return (
    <CardShell>
      <div>
        <CardHeader titulo="Clientes" pill={`${CLIENTES_DEMO.length} en total`} />
        <div className="grid grid-cols-2 gap-3 pb-4 mb-4 border-b border-[#E2E8F0]">
          <div>
            <p className="text-[11px] text-[#64748B]">Total clientes</p>
            <p className="text-base font-bold text-[#0F172A] mt-0.5 tabular-nums">{CLIENTES_DEMO.length}</p>
          </div>
          <div>
            <p className="text-[11px] text-[#64748B]">Con deuda</p>
            <p className="text-base font-bold text-red-500 mt-0.5 tabular-nums">{conDeuda}</p>
          </div>
        </div>
        <div className="space-y-3">
          {CLIENTES_DEMO.map((c) => (
            <div key={c.id} className="flex items-center justify-between text-xs gap-2">
              <span className="flex items-center gap-2.5 min-w-0 text-[#475569]">
                <span className="w-8 h-8 rounded-full bg-blue-600 flex items-center justify-center shrink-0 text-[10px] font-bold text-white">
                  {c.nombre.split(" ").map((w) => w[0]).join("").slice(0, 2)}
                </span>
                <span className="truncate">{c.nombre}</span>
              </span>
              <span className="text-right shrink-0">
                <span className="block font-semibold text-[#0F172A] tabular-nums">{formatCLP(c.totalComprado)}</span>
                <span className={`block text-[10px] tabular-nums ${c.deuda > 0 ? "text-red-500 font-semibold" : "text-emerald-600"}`}>
                  {c.deuda > 0 ? `Debe ${formatCLP(c.deuda)}` : "Al día"}
                </span>
              </span>
            </div>
          ))}
        </div>
      </div>
    </CardShell>
  )
}
