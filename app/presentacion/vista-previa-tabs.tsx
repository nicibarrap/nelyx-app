import { formatCLP } from "@/lib/utils"
import { PRODUCTOS_DEMO, CLIENTES_DEMO, CAJA_DEMO } from "./demo/datos-demo"

// Vistas previas compactas para las pestañas de "Cómo funciona" que no son
// Resumen (vista-previa-resumen.tsx ya cubre esa). Mismo patrón visual
// (tarjeta rounded-2xl + header con "En vivo") y mismos datos de ejemplo
// que la demo navegable real (/presentacion/demo/*, ver datos-demo.ts) —
// no se inventa ningún número nuevo acá, solo se muestra un recorte de los
// que ya existen y son públicos en la demo.

function HeaderPreview({ titulo, pill }: { titulo: string; pill: string }) {
  return (
    <div className="flex items-center justify-between px-4 py-2.5 border-b" style={{ borderColor: "var(--c-border2)" }}>
      <div className="flex items-center gap-2">
        <span className="text-xs font-semibold" style={{ color: "var(--c-text2)" }}>{titulo}</span>
        <span className="hidden sm:flex items-center gap-1.5 text-[10px] font-medium text-emerald-400">
          <span className="relative flex w-1.5 h-1.5">
            <span className="absolute inline-flex w-full h-full rounded-full bg-emerald-400 opacity-75 animate-ping" />
            <span className="relative inline-flex w-1.5 h-1.5 rounded-full bg-emerald-400" />
          </span>
          En vivo
        </span>
      </div>
      <span className="text-[11px] border rounded-lg px-3 py-1" style={{ color: "var(--c-text4)", borderColor: "var(--c-border)" }}>{pill}</span>
    </div>
  )
}

function Card({ children }: { children: React.ReactNode }) {
  return (
    <div className="rounded-2xl border overflow-hidden" style={{ background: "rgba(5,12,35,0.9)", borderColor: "var(--c-border)" }}>
      {children}
    </div>
  )
}

const PRODUCTOS_VENTA_DEMO = PRODUCTOS_DEMO.slice(0, 3)
const TOTAL_VENTA_DEMO = PRODUCTOS_VENTA_DEMO.reduce((s, p) => s + p.precio, 0)

export function VistaPreviaVenta() {
  return (
    <Card>
      <HeaderPreview titulo="Nueva venta" pill="Efectivo" />
      <div className="p-4 space-y-2.5">
        {PRODUCTOS_VENTA_DEMO.map((p) => (
          <div key={p.id} className="flex items-center justify-between text-xs">
            <span className="flex items-center gap-2 min-w-0" style={{ color: "var(--c-text2)" }}>
              <span className="w-7 h-7 rounded-lg flex items-center justify-center shrink-0" style={{ background: "var(--c-card2)" }}>{p.emoji}</span>
              <span className="truncate">{p.nombre}</span>
            </span>
            <span className="font-semibold shrink-0 ml-2 tabular-nums" style={{ color: "var(--c-text)" }}>{formatCLP(p.precio)}</span>
          </div>
        ))}
        <div className="flex items-center justify-between pt-2 mt-1 border-t" style={{ borderColor: "var(--c-border2)" }}>
          <span className="text-sm font-semibold" style={{ color: "var(--c-text)" }}>Total</span>
          <span className="text-lg font-bold text-sky-400 tabular-nums">{formatCLP(TOTAL_VENTA_DEMO)}</span>
        </div>
        <div className="flex gap-2 pt-1">
          {["Efectivo", "Tarjeta", "Transferencia"].map((m) => (
            <span
              key={m}
              className="flex-1 text-center text-[11px] font-medium py-2 rounded-lg border"
              style={m === "Efectivo" ? { borderColor: "#38BDF8", color: "#38BDF8", background: "rgba(56,189,248,0.1)" } : { borderColor: "var(--c-border2)", color: "var(--c-text4)" }}
            >
              {m}
            </span>
          ))}
        </div>
      </div>
    </Card>
  )
}

export function VistaPreviaCaja() {
  const deberiaHaber = CAJA_DEMO.montoApertura + CAJA_DEMO.ventasEfectivo
  return (
    <Card>
      <HeaderPreview titulo="Caja abierta" pill="08:30" />
      <div className="p-4 space-y-4">
        <div className="grid grid-cols-2 gap-3">
          <div>
            <p className="text-[11px]" style={{ color: "var(--c-text4)" }}>Efectivo inicial</p>
            <p className="text-base font-bold mt-0.5 tabular-nums" style={{ color: "var(--c-text)" }}>{formatCLP(CAJA_DEMO.montoApertura)}</p>
          </div>
          <div>
            <p className="text-[11px]" style={{ color: "var(--c-text4)" }}>Debería haber ahora</p>
            <p className="text-base font-bold mt-0.5 text-emerald-400 tabular-nums">{formatCLP(deberiaHaber)}</p>
          </div>
        </div>
        <div className="space-y-2 pt-1 border-t" style={{ borderColor: "var(--c-border2)" }}>
          <p className="text-xs font-semibold pt-2" style={{ color: "var(--c-text)" }}>Ventas de este turno</p>
          <div className="flex items-center justify-between text-xs">
            <span style={{ color: "var(--c-text3)" }}>Efectivo</span>
            <span className="font-semibold tabular-nums" style={{ color: "var(--c-text)" }}>{formatCLP(CAJA_DEMO.ventasEfectivo)}</span>
          </div>
          <div className="flex items-center justify-between text-xs">
            <span style={{ color: "var(--c-text3)" }}>Tarjeta</span>
            <span className="font-semibold tabular-nums" style={{ color: "var(--c-text)" }}>{formatCLP(CAJA_DEMO.ventasTarjeta)}</span>
          </div>
        </div>
      </div>
    </Card>
  )
}

const STOCK_BAJO_DEMO = PRODUCTOS_DEMO.filter((p) => p.stock <= 5).length

export function VistaPreviaProductos() {
  return (
    <Card>
      <HeaderPreview titulo="Productos" pill={`${PRODUCTOS_DEMO.length} en total`} />
      <div className="p-4">
        <div className="grid grid-cols-2 gap-3 pb-3 mb-3 border-b" style={{ borderColor: "var(--c-border2)" }}>
          <div>
            <p className="text-[11px]" style={{ color: "var(--c-text4)" }}>Stock bajo</p>
            <p className="text-base font-bold mt-0.5 text-amber-400 tabular-nums">{STOCK_BAJO_DEMO}</p>
          </div>
          <div>
            <p className="text-[11px]" style={{ color: "var(--c-text4)" }}>Total productos</p>
            <p className="text-base font-bold mt-0.5 tabular-nums" style={{ color: "var(--c-text)" }}>{PRODUCTOS_DEMO.length}</p>
          </div>
        </div>
        <div className="space-y-2.5">
          {PRODUCTOS_DEMO.slice(0, 4).map((p) => (
            <div key={p.id} className="flex items-center justify-between text-xs gap-2">
              <span className="flex items-center gap-2 min-w-0" style={{ color: "var(--c-text2)" }}>
                <span className="w-7 h-7 rounded-lg flex items-center justify-center shrink-0" style={{ background: "var(--c-card2)" }}>{p.emoji}</span>
                <span className="truncate">{p.nombre}</span>
              </span>
              <span className="text-right shrink-0">
                <span className="block font-semibold tabular-nums" style={{ color: "var(--c-text)" }}>{formatCLP(p.precio)}</span>
                <span className={`block text-[10px] tabular-nums ${p.stock <= 5 ? "text-amber-400" : ""}`} style={p.stock > 5 ? { color: "var(--c-text4)" } : undefined}>{p.stock} en stock</span>
              </span>
            </div>
          ))}
        </div>
      </div>
    </Card>
  )
}

export function VistaPreviaClientes() {
  const conDeuda = CLIENTES_DEMO.filter((c) => c.deuda > 0).length
  return (
    <Card>
      <HeaderPreview titulo="Clientes" pill={`${CLIENTES_DEMO.length} en total`} />
      <div className="p-4">
        <div className="grid grid-cols-2 gap-3 pb-3 mb-3 border-b" style={{ borderColor: "var(--c-border2)" }}>
          <div>
            <p className="text-[11px]" style={{ color: "var(--c-text4)" }}>Total clientes</p>
            <p className="text-base font-bold mt-0.5 tabular-nums" style={{ color: "var(--c-text)" }}>{CLIENTES_DEMO.length}</p>
          </div>
          <div>
            <p className="text-[11px]" style={{ color: "var(--c-text4)" }}>Con deuda</p>
            <p className="text-base font-bold mt-0.5 text-red-400 tabular-nums">{conDeuda}</p>
          </div>
        </div>
        <div className="space-y-2.5">
          {CLIENTES_DEMO.map((c) => (
            <div key={c.id} className="flex items-center justify-between text-xs gap-2">
              <span className="flex items-center gap-2 min-w-0" style={{ color: "var(--c-text2)" }}>
                <span className="w-7 h-7 rounded-full flex items-center justify-center shrink-0 text-[10px] font-bold text-white" style={{ background: "#38BDF8" }}>
                  {c.nombre.split(" ").map((w) => w[0]).join("").slice(0, 2)}
                </span>
                <span className="truncate">{c.nombre}</span>
              </span>
              <span className="text-right shrink-0">
                <span className="block font-semibold tabular-nums" style={{ color: "var(--c-text)" }}>{formatCLP(c.totalComprado)}</span>
                <span className={`block text-[10px] tabular-nums ${c.deuda > 0 ? "text-red-400" : ""}`} style={c.deuda === 0 ? { color: "var(--c-text4)" } : undefined}>
                  {c.deuda > 0 ? `Debe ${formatCLP(c.deuda)}` : "Al día"}
                </span>
              </span>
            </div>
          ))}
        </div>
      </div>
    </Card>
  )
}
