"use client"
import { formatCLP } from "@/lib/utils"
import { CAJA_DEMO } from "../datos-demo"
import { useAvisoDemo } from "../aviso-demo"

export function CajaDemoClient() {
  const mostrarAviso = useAvisoDemo()
  const efectivoEsperado = CAJA_DEMO.montoApertura + CAJA_DEMO.ventasEfectivo
  const porMetodo = [
    { metodo: "Efectivo", monto: CAJA_DEMO.ventasEfectivo },
    { metodo: "Tarjeta", monto: CAJA_DEMO.ventasTarjeta },
  ]

  return (
    <div className="max-w-2xl mx-auto space-y-5 animate-fade-up">
      <div className="border rounded-2xl p-6" style={{ background: "var(--c-card)", borderColor: "var(--c-border)" }}>
        <div className="flex items-center justify-between mb-4">
          <div>
            <p className="text-sm font-bold" style={{ color: "var(--c-text)" }}>▤ Caja abierta</p>
            <p className="text-[11px] mt-0.5" style={{ color: "var(--c-text4)" }}>
              Abierta por <span className="font-semibold" style={{ color: "var(--c-text3)" }}>Tú (dueño)</span> — {CAJA_DEMO.horaApertura}
            </p>
          </div>
          <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 font-semibold shrink-0">Abierta</span>
        </div>

        <div className="grid grid-cols-2 gap-3 mb-4">
          <div className="border rounded-xl p-3" style={{ background: "var(--c-card2)", borderColor: "var(--c-border)" }}>
            <p className="text-[10px] mb-0.5" style={{ color: "var(--c-text4)" }}>Efectivo inicial</p>
            <p className="text-sm font-bold" style={{ color: "var(--c-text)" }}>{formatCLP(CAJA_DEMO.montoApertura)}</p>
          </div>
          <div className="border rounded-xl p-3" style={{ background: "var(--c-card2)", borderColor: "var(--c-border)" }}>
            <p className="text-[10px] mb-0.5" style={{ color: "var(--c-text4)" }}>Debería haber ahora</p>
            <p className="text-sm font-bold" style={{ color: "var(--c-text)" }}>{formatCLP(efectivoEsperado)}</p>
          </div>
        </div>
        <p className="text-[10px] mb-4" style={{ color: "var(--c-text4)" }}>
          Incluye solo lo pagado en efectivo desde que abriste — lo pagado con tarjeta o transferencia no pasa por la caja física. Nelyx lo calcula solo, tú solo cuentas.
        </p>

        <button
          onClick={() => mostrarAviso("Esto es una demo: cerrar caja no queda guardado. Escríbenos y te mostramos esto con tus números reales.")}
          className="w-full h-11 bg-sky-500/10 border border-sky-500/20 text-sky-400 text-sm font-semibold rounded-xl hover:bg-sky-500/20 transition-all"
        >
          Cerrar caja
        </button>
      </div>

      <div className="border rounded-2xl p-5" style={{ background: "var(--c-card)", borderColor: "var(--c-border)" }}>
        <p className="text-sm font-semibold mb-1" style={{ color: "var(--c-text)" }}>💰 Ventas de este turno</p>
        <p className="text-[11px] mb-4" style={{ color: "var(--c-text4)" }}>Todo lo vendido desde que abriste, por método de pago.</p>
        <div className="space-y-2">
          {porMetodo.map((m) => (
            <div key={m.metodo} className="flex items-center justify-between text-sm py-2 border-b last:border-0" style={{ borderColor: "var(--c-border2)" }}>
              <span style={{ color: "var(--c-text2)" }}>{m.metodo}</span>
              <span className="font-semibold" style={{ color: "var(--c-text)" }}>{formatCLP(m.monto)}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
