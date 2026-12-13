"use client"
import { formatCLP } from "@/lib/utils"
import { CAJA_DEMO } from "../datos-demo"
import { useAvisoDemo } from "../aviso-demo"

export function CajaDemoClient() {
  const mostrarAviso = useAvisoDemo()
  const totalVentas = CAJA_DEMO.ventasEfectivo + CAJA_DEMO.ventasTarjeta
  const efectivoEsperado = CAJA_DEMO.montoApertura + CAJA_DEMO.ventasEfectivo

  return (
    <div className="max-w-2xl mx-auto space-y-4">
      <div className="rounded-2xl border p-4" style={{ background: "var(--c-card)", borderColor: "var(--c-border)" }}>
        <div className="flex items-center justify-between mb-4">
          <p className="text-sm font-semibold text-white">Caja abierta hoy</p>
          <span className="text-[10px] font-bold uppercase px-2 py-1 rounded-md" style={{ background: "var(--c-success-muted)", color: "var(--c-success)" }}>
            Abierta desde las {CAJA_DEMO.horaApertura}
          </span>
        </div>
        <div className="grid grid-cols-2 gap-3 text-sm">
          <div>
            <p style={{ color: "var(--c-text3)" }}>Monto de apertura</p>
            <p className="text-white font-semibold mt-1">{formatCLP(CAJA_DEMO.montoApertura)}</p>
          </div>
          <div>
            <p style={{ color: "var(--c-text3)" }}>Ventas en efectivo</p>
            <p className="text-white font-semibold mt-1">{formatCLP(CAJA_DEMO.ventasEfectivo)}</p>
          </div>
          <div>
            <p style={{ color: "var(--c-text3)" }}>Ventas con tarjeta</p>
            <p className="text-white font-semibold mt-1">{formatCLP(CAJA_DEMO.ventasTarjeta)}</p>
          </div>
          <div>
            <p style={{ color: "var(--c-text3)" }}>Total vendido hoy</p>
            <p className="text-white font-semibold mt-1">{formatCLP(totalVentas)}</p>
          </div>
        </div>
      </div>

      <div className="rounded-2xl border p-4 text-center" style={{ background: "var(--c-primary-muted)", borderColor: "var(--c-border)" }}>
        <p className="text-xs" style={{ color: "var(--c-text3)" }}>Efectivo que debería haber en caja ahora</p>
        <p className="text-3xl font-bold mt-1" style={{ color: "var(--c-primary)" }}>{formatCLP(efectivoEsperado)}</p>
        <p className="text-xs mt-1" style={{ color: "var(--c-text4)" }}>Monto de apertura + ventas en efectivo. Nelyx lo calcula solo.</p>
      </div>

      <button
        onClick={() => mostrarAviso("Esto es una demo: cerrar caja no queda guardado. Escríbenos y te mostramos esto con tus números reales.")}
        className="w-full py-3 rounded-xl font-semibold text-white"
        style={{ background: "var(--c-destructive)" }}
      >
        Cerrar caja
      </button>
    </div>
  )
}
