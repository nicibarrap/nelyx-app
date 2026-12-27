import {
  LayoutGrid, ShoppingCart, ArrowLeftRight, Archive, ClipboardList, Users, FileText,
  Wallet, Settings, Search, ScanLine, X, Plus,
} from "lucide-react"
import { formatCLP } from "@/lib/utils"
import { IconoWhatsApp } from "../iconos"
import type { AcentoRubro } from "./datos-rubros"
import { ACENTOS } from "./acentos-rubros"

// Marco de ventana de navegador compartido por los 3 mockups de Hero (uno
// por rubro) — mismo lenguaje visual que device-mockup.tsx (barra de 3
// puntos + URL), pero sin el bisel de laptop: acá la ventana va directo
// sobre el glow ambiental del color del rubro, como en los mockups de
// referencia. `overflow-x-auto` en vez de recortar contenido: en pantallas
// angostas de escritorio (no celular, que ya esconde columnas/paneles)
// alcanza con poder scrollear la ventana en vez de romper el layout.
export function VentanaApp({ acento, url, children }: { acento: AcentoRubro; url: string; children: React.ReactNode }) {
  const a = ACENTOS[acento]
  return (
    <div className="relative">
      <div className={`absolute inset-0 -z-10 rounded-full blur-[100px] ${a.glow}`} aria-hidden="true" />
      <div className={`relative rounded-2xl bg-[#0B1120] border overflow-hidden shadow-2xl ${a.ventana}`}>
        <div className="flex items-center gap-2 px-4 py-2.5" style={{ background: "#0F1B38" }}>
          <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ background: "#F87171" }} />
          <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ background: "#FBBF24" }} />
          <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ background: "#4ADE80" }} />
          <span className="ml-2 px-3 py-1 rounded-md text-[11px] truncate text-slate-400 bg-white/5 font-sans">{url}</span>
        </div>
        <div className="flex overflow-x-auto no-scrollbar">{children}</div>
      </div>
    </div>
  )
}

type Icono = React.ComponentType<{ className?: string; strokeWidth?: string | number }>
const RIEL: { icon: Icono }[] = [
  { icon: LayoutGrid }, { icon: ShoppingCart }, { icon: ArrowLeftRight }, { icon: Archive },
  { icon: ClipboardList }, { icon: ArrowLeftRight }, { icon: Users }, { icon: FileText }, { icon: Wallet },
]

// Riel angosto de solo íconos — mismos módulos del dashboard real
// (device-mockup.tsx usa la versión con label; acá va sin texto, como en los
// mockups de referencia, con el ícono del módulo activo resaltado en el
// color del rubro). Oculto en celular (hidden sm:flex): en una ventana ya
// angosta no entra sin forzar scroll horizontal feo.
function RielIconos({ acento, activo }: { acento: AcentoRubro; activo: number }) {
  const a = ACENTOS[acento]
  return (
    <div className="hidden sm:flex flex-col items-center shrink-0 w-11 py-3 gap-1 border-r border-white/10">
      {RIEL.map((item, i) => (
        <div
          key={i}
          className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
            i === activo ? `${a.iconoCabecera} text-white` : "text-slate-500"
          }`}
        >
          <item.icon className="w-4 h-4" strokeWidth={1.75} />
        </div>
      ))}
      <div className="flex-1" />
      <div className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0 text-slate-500">
        <Settings className="w-4 h-4" strokeWidth={1.75} />
      </div>
    </div>
  )
}

function Badge({ children, tono }: { children: React.ReactNode; tono: "verde" | "rojo" | "ambar" }) {
  const clases =
    tono === "verde" ? "bg-emerald-500/15 text-emerald-400"
    : tono === "rojo" ? "bg-red-500/15 text-red-400"
    : "bg-amber-500/15 text-amber-400"
  return <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full tabular-nums font-sans shrink-0 ${clases}`}>{children}</span>
}

function Kpi({ label, valor, detalle, color }: { label: string; valor: string; detalle: string; color?: string }) {
  return (
    // min-w-0: sin esto el grid de KPIs (grid-cols-4/5) no deja encoger la
    // celda por debajo del ancho mínimo del texto de su label — el truncate
    // de abajo queda sin efecto y el label se superpone con la columna
    // siguiente en vez de cortarse con "...".
    <div className="min-w-0">
      <p className="text-[10px] uppercase tracking-wide text-slate-500 font-sans truncate">{label}</p>
      <p className="text-base font-bold text-white tabular-nums mt-0.5 truncate">{valor}</p>
      <p className="text-[10px] font-sans mt-0.5 truncate" style={{ color: color ?? "#64748B" }}>{detalle}</p>
    </div>
  )
}

// Almacenes — app.nelyx.cl/dashboard/cuentas-cobrar: tabla de fiado +
// panel lateral de una venta a crédito abierta (replica el mockup de
// referencia). Panel lateral oculto bajo lg: en celular/tablet ya no entra
// junto a la tabla sin scroll horizontal.
export function MockupCuentasPorCobrar() {
  const filas = [
    { cliente: "Maximiliano", doc: "Venta #124", venc: "28 dic 2026", monto: "$12.400", saldo: "$12.400", estado: "Pendiente" as const, dias: "1d" },
    { cliente: "Carlos Soto", doc: "Venta #118", venc: "24 dic 2026", monto: "$8.500", saldo: "$8.500", estado: "Vencida" as const, dias: "4d" },
    { cliente: "Carmen Luz", doc: "Venta #115", venc: "20 dic 2026", monto: "$16.000", saldo: "$0", estado: "Pagada" as const, dias: "✓" },
    { cliente: "Nicolás Ibarra", doc: "Venta #110", venc: "25 sept 2026", monto: "$25.000", saldo: "$0", estado: "Pagada" as const, dias: "✓" },
  ]
  return (
    <>
      <RielIconos acento="emerald" activo={8} />
      <div className="flex-1 min-w-[560px] lg:min-w-0 flex">
        <div className="flex-1 min-w-0 p-3 sm:p-4">
          <p className="text-sm font-semibold text-white font-sans">Cuentas por cobrar</p>
          <p className="text-[11px] text-slate-500 font-sans">Gestiona y controla las ventas a crédito</p>

          <div className="grid grid-cols-4 gap-2 mt-3">
            <Kpi label="Total por cobrar" valor={formatCLP(142600)} detalle="8 pendientes" />
            <Kpi label="Vencidas" valor={formatCLP(24500)} detalle="2 cuentas" color="#F87171" />
            <Kpi label="Por vencer (7 días)" valor={formatCLP(48200)} detalle="4 próximas" color="#FBBF24" />
            <Kpi label="Cobrado este mes" valor={formatCLP(96400)} detalle="Recuperado" color="#4ADE80" />
          </div>

          <div className="mt-3 flex items-center gap-2 rounded-lg border border-white/10 bg-white/5 px-2.5 py-1.5">
            <Search className="w-3.5 h-3.5 text-slate-500 shrink-0" />
            <span className="text-[11px] text-slate-500 font-sans">Buscar por cliente o número...</span>
          </div>

          <table className="w-full mt-3 text-left">
            <thead>
              <tr className="text-[10px] uppercase text-slate-500 font-sans">
                <th className="font-medium pb-1.5">Cliente</th>
                <th className="font-medium pb-1.5 hidden sm:table-cell">Vencimiento</th>
                <th className="font-medium pb-1.5">Saldo</th>
                <th className="font-medium pb-1.5">Estado</th>
              </tr>
            </thead>
            <tbody>
              {filas.map((f) => (
                <tr key={f.cliente} className="border-t border-white/5">
                  <td className="py-2 text-xs text-white font-sans">
                    <span className="inline-flex items-center gap-1.5">
                      <span className="w-5 h-5 rounded-full bg-emerald-500/20 text-emerald-300 text-[9px] font-semibold flex items-center justify-center shrink-0">
                        {f.cliente[0]}
                      </span>
                      <span className="truncate">{f.cliente}</span>
                    </span>
                  </td>
                  <td className="py-2 text-xs text-slate-400 font-sans hidden sm:table-cell tabular-nums">{f.venc}</td>
                  <td className="py-2 text-xs font-semibold tabular-nums font-sans" style={{ color: f.saldo === "$0" ? "#64748B" : "#F87171" }}>{f.saldo}</td>
                  <td className="py-2">
                    <Badge tono={f.estado === "Pagada" ? "verde" : f.estado === "Vencida" ? "rojo" : "ambar"}>{f.estado}</Badge>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="hidden lg:block w-[220px] shrink-0 border-l border-white/10 p-3.5">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold text-white font-sans">Venta #124</p>
              <p className="text-[10px] text-slate-500 font-sans">Maximiliano (Vecino)</p>
            </div>
            <X className="w-3.5 h-3.5 text-slate-500 shrink-0" />
          </div>
          <div className="mt-3 space-y-2 text-[11px] font-sans">
            <div className="flex justify-between"><span className="text-slate-500">Monto total</span><span className="text-white font-semibold tabular-nums">$12.400</span></div>
            <div className="flex justify-between"><span className="text-slate-500">Saldo pendiente</span><span className="text-red-400 font-semibold tabular-nums">$12.400</span></div>
            <div className="flex justify-between items-center"><span className="text-slate-500">Estado</span><Badge tono="ambar">Pendiente</Badge></div>
          </div>
          <div className="mt-3 rounded-lg bg-emerald-500/10 border border-emerald-400/20 px-2.5 py-1.5 text-[10px] text-emerald-400 font-sans text-center">
            Excelente pagador
          </div>
          <button type="button" className="mt-3 w-full rounded-lg bg-emerald-500 text-white text-[11px] font-semibold py-2 flex items-center justify-center gap-1.5 font-sans">
            <Plus className="w-3.5 h-3.5" /> Registrar pago
          </button>
          <div className="mt-4 pt-3 border-t border-white/10">
            <p className="text-[11px] font-semibold text-white font-sans">Centro de cobranza</p>
            <p className="text-[10px] text-slate-500 mt-1 font-sans leading-relaxed">Selecciona el nivel de mensaje y contacta a tu cliente por WhatsApp.</p>
            <button type="button" className="mt-2.5 w-full rounded-lg bg-[#25D366] text-white text-[11px] font-semibold py-2 flex items-center justify-center gap-1.5 font-sans">
              <IconoWhatsApp className="w-3.5 h-3.5" color="#fff" /> Enviar recordatorio
            </button>
          </div>
        </div>
      </div>
    </>
  )
}

// Botillerías — app.nelyx.cl/dashboard/venta: formulario de venta con
// productos típicos de botillería + método de pago.
export function MockupVenta() {
  const productos = [
    { nombre: "Pack Pisco Mistral 35° + Coca-Cola 1.5L + Hielo", detalle: "Unidad · Stock: 14 unidades", precio: "$11.500", cant: 1 },
    { nombre: "Cerveza Corona Extra (Pack 6 un)", detalle: "Unidad · Stock: 22 unidades", precio: "$6.800", cant: 1 },
    { nombre: "Bolsa de Hielo Cubo 2.5kg", detalle: "Unidad · Stock: 24 unidades", precio: "$1.800", cant: 1 },
  ]
  return (
    <>
      <RielIconos acento="violet" activo={1} />
      <div className="flex-1 min-w-[560px] lg:min-w-0 flex">
        <div className="flex-1 min-w-0 p-3 sm:p-4">
          <p className="text-sm font-semibold text-white font-sans">Venta</p>
          <p className="text-[11px] text-slate-500 font-sans">27-12-2026 · 12:22 a.m.</p>

          <div className="mt-3 flex items-center gap-2 rounded-lg border border-white/10 bg-white/5 px-2.5 py-1.5">
            <ScanLine className="w-3.5 h-3.5 text-slate-500 shrink-0" />
            <span className="text-[11px] text-slate-500 font-sans flex-1">Buscar producto por nombre, SKU o código...</span>
          </div>

          <div className="mt-3 space-y-2">
            {productos.map((p) => (
              <div key={p.nombre} className="rounded-lg border border-white/10 bg-white/[0.03] px-3 py-2">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-xs text-white font-sans truncate">{p.nombre}</p>
                    <p className="text-[10px] text-slate-500 font-sans">{p.detalle}</p>
                  </div>
                  <span className="text-xs font-semibold text-white tabular-nums font-sans shrink-0">{p.precio}</span>
                </div>
              </div>
            ))}
          </div>

          <div className="mt-3 pt-3 border-t border-white/10 flex items-center justify-between">
            <span className="text-xs text-slate-400 font-sans">Total de productos (3)</span>
            <span className="text-base font-bold text-white tabular-nums font-sans">$20.100</span>
          </div>
          <p className="text-[10px] text-emerald-400 font-sans text-right">Utilidad estimada: $6.450</p>
        </div>

        <div className="hidden lg:block w-[220px] shrink-0 border-l border-white/10 p-3.5">
          <p className="text-[11px] font-semibold text-white font-sans">Método de pago</p>
          <div className="mt-2 grid grid-cols-2 gap-1.5">
            <div className="rounded-lg border border-sky-400/60 bg-sky-500/10 text-sky-300 text-[10px] font-semibold py-2 text-center font-sans">Efectivo</div>
            <div className="rounded-lg border border-white/10 text-slate-400 text-[10px] font-semibold py-2 text-center font-sans">Tarjeta</div>
            <div className="rounded-lg border border-white/10 text-slate-400 text-[10px] font-semibold py-2 text-center font-sans">Transferencia</div>
            <div className="rounded-lg border border-white/10 text-slate-400 text-[10px] font-semibold py-2 text-center font-sans">Pendiente</div>
          </div>
          <p className="text-[11px] font-semibold text-white font-sans mt-4">Cliente (opcional)</p>
          <div className="mt-2 rounded-lg border border-white/10 bg-white/5 px-2.5 py-1.5 text-[10px] text-slate-500 font-sans">Buscar cliente...</div>
          <button type="button" className="mt-4 w-full rounded-lg bg-violet-600 text-white text-[11px] font-semibold py-2.5 font-sans">
            Registrar venta
          </button>
        </div>
      </div>
    </>
  )
}

// Ferreterías — app.nelyx.cl/dashboard/productos: tabla de catálogo con
// costo/margen por producto.
export function MockupProductos() {
  const productos = [
    { nombre: "Taladro Percutor Bosch 650W", cat: "Herramientas", precio: "$64.900", costo: "$48.500", stock: "12 unidades", estado: "Stock OK" as const, utilidad: "$16.400", pct: "25.3%" },
    { nombre: "Disco de Corte Diamantado 4.5\"", cat: "Accesorios", precio: "$3.500", costo: "$2.100", stock: "4 unidades", estado: "Bajo" as const, utilidad: "$1.400", pct: "40.0%" },
    { nombre: "Tornillo Autoperforante 10x3/4\" (x100)", cat: "Fijaciones", precio: "$4.200", costo: "$2.500", stock: "8 unidades", estado: "Bajo" as const, utilidad: "$1.700", pct: "40.5%" },
    { nombre: "Cinta Métrica Stanley 5m", cat: "Herramientas", precio: "$8.900", costo: "$5.800", stock: "18 unidades", estado: "Stock OK" as const, utilidad: "$3.100", pct: "34.8%" },
  ]
  return (
    <>
      <RielIconos acento="amber" activo={3} />
      <div className="flex-1 min-w-[640px] lg:min-w-0 p-3 sm:p-4">
        <div className="flex items-start justify-between gap-2">
          <div>
            <p className="text-sm font-semibold text-white font-sans">Productos</p>
            <p className="text-[11px] text-slate-500 font-sans">Gestiona tu catálogo y controla tu inventario</p>
          </div>
          <span className="shrink-0 inline-flex items-center gap-1.5 text-[10px] text-emerald-400 font-sans">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" /> Control de inventario: Activado
          </span>
        </div>

        <div className="grid grid-cols-3 sm:grid-cols-5 gap-2 mt-3">
          <Kpi label="Total productos" valor="1.480" detalle="Activos" />
          <Kpi label="Valor inventario" valor={formatCLP(14280000)} detalle="Costo total" />
          <Kpi label="Bajos en stock" valor="42" detalle="Con stock bajo" color="#FBBF24" />
          <Kpi label="Sin stock" valor="8" detalle="Agotados" color="#F87171" />
          <Kpi label="Más vendido" valor={'Tornillo 10x3/4"'} detalle="42 ventas" color="#4ADE80" />
        </div>

        <table className="w-full mt-3 text-left">
          <thead>
            <tr className="text-[10px] uppercase text-slate-500 font-sans">
              <th className="font-medium pb-1.5">Producto</th>
              <th className="font-medium pb-1.5 hidden sm:table-cell">Precio / Costo</th>
              <th className="font-medium pb-1.5">Stock</th>
              <th className="font-medium pb-1.5">Utilidad</th>
            </tr>
          </thead>
          <tbody>
            {productos.map((p) => (
              <tr key={p.nombre} className="border-t border-white/5">
                <td className="py-2 text-xs text-white font-sans max-w-[220px]">
                  <span className="block truncate">{p.nombre}</span>
                  <span className="block text-[10px] text-slate-500">{p.cat}</span>
                </td>
                <td className="py-2 text-xs text-slate-300 font-sans hidden sm:table-cell tabular-nums">
                  {p.precio} <span className="text-slate-500">/ {p.costo}</span>
                </td>
                <td className="py-2">
                  <Badge tono={p.estado === "Stock OK" ? "verde" : "ambar"}>{p.stock}</Badge>
                </td>
                <td className="py-2 text-xs font-semibold text-emerald-400 tabular-nums font-sans">
                  {p.utilidad} <span className="text-[10px] font-normal text-emerald-500/70">{p.pct}</span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  )
}

export const MOCKUP_POR_RUBRO: Record<string, { url: string; Contenido: React.ComponentType }> = {
  almacenes: { url: "app.nelyx.cl/dashboard/cuentas-cobrar", Contenido: MockupCuentasPorCobrar },
  botillerias: { url: "app.nelyx.cl/dashboard/venta", Contenido: MockupVenta },
  ferreterias: { url: "app.nelyx.cl/dashboard/productos", Contenido: MockupProductos },
}
