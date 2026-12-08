"use client"
import { useState, useRef, useEffect } from "react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import { registrarVenta } from "@/app/actions/acciones"
import { iniciarCobroMaquina, consultarCobroMaquina, iniciarCobroBciPagos } from "@/app/actions/pagos-acciones"
import { cobrarTransbank } from "@/lib/pagos/transbank-cliente"
import { formatCLP } from "@/lib/utils"

const MONTOS_RAPIDOS = [1000, 2000, 5000, 10000]

// "Pendiente" queda afuera a propósito: esa venta necesita un cliente (para
// saber a quién cobrarle después, ver crearCuentaPorCobrarConNumero en
// acciones.ts) — justo lo que Venta rápida existe para no pedir.
const METODOS_PAGO_RAPIDA = [
  { value: "efectivo", label: "Efectivo", icon: "💵" },
  { value: "tarjeta", label: "Tarjeta", icon: "💳" },
  { value: "transferencia", label: "Transferencia", icon: "🏛️" },
] as const
type MetodoPagoRapido = typeof METODOS_PAGO_RAPIDA[number]["value"]

type VentaDelDia = { id: string; monto: number; hora: string }
type CobroMaquina = { estado: "esperando" | "aprobado" | "rechazado" | "error"; mensaje?: string }

// Mismo mapa que venta-client.tsx — ver su comentario: antes el aviso no
// decía cuál máquina estaba activa, y nada impide dejar dos conectadas.
const NOMBRE_PROVEEDOR_PAGO: Record<string, string> = {
  mercadopago: "Mercado Pago", sumup: "SumUp", tuu: "TUU", transbank: "Transbank", bcipagos: "BCI Pagos",
}

export function VentaRapidaClient({ onVolver, proveedorPagoActivo, terminalIdActivo }: { onVolver: () => void; proveedorPagoActivo: string | null; terminalIdActivo?: string | null }) {
  const router = useRouter()
  const [monto, setMonto] = useState("")
  const [isPending, setIsPending] = useState(false)
  const [ventasHoy, setVentasHoy] = useState<VentaDelDia[]>([])
  const [metodoPago, setMetodoPago] = useState<MetodoPagoRapido>("efectivo")
  const inputRef = useRef<HTMLInputElement>(null)

  // Cobro con máquina conectada — mismo patrón que handleCobrarConMaquina en
  // venta-client.tsx (Transbank habla directo con el agente local; BCI Pagos
  // y el resto crean una orden en el servidor y la consultan cada 2s).
  const [cobroMaquina, setCobroMaquina] = useState<CobroMaquina | null>(null)
  const intervaloCobroRef = useRef<ReturnType<typeof setInterval> | null>(null)
  useEffect(() => {
    return () => { if (intervaloCobroRef.current) clearInterval(intervaloCobroRef.current) }
  }, [])

  // Mismo patrón que venta-client.tsx — ver su comentario largo: esta
  // guarda evita un doble cobro por doble-tap y permite un "Cancelar"
  // honesto (Transbank/BCI Pagos no se pueden abortar una vez enviados).
  const cobroActualRef = useRef<{ cancelado: boolean } | null>(null)

  // Mismo motivo que venta-client.tsx: sin esto, un refresh/cierre
  // accidental mientras se espera el pago pierde todo rastro del intento.
  useEffect(() => {
    if (cobroMaquina?.estado !== "esperando") return
    function avisar(e: BeforeUnloadEvent) { e.preventDefault(); e.returnValue = "" }
    window.addEventListener("beforeunload", avisar)
    return () => window.removeEventListener("beforeunload", avisar)
  }, [cobroMaquina?.estado])

  function handleCancelarCobroMaquina() {
    if (intervaloCobroRef.current) { clearInterval(intervaloCobroRef.current); intervaloCobroRef.current = null }
    if (cobroActualRef.current) cobroActualRef.current.cancelado = true
    cobroActualRef.current = null
    setCobroMaquina(null)
    toast.info("Dejamos de esperar la respuesta de la máquina.", {
      description: "Si el cliente ya pagó, la venta no quedó registrada — revisa tu cuenta del proveedor y anótala a mano si corresponde.",
      duration: 8000,
    })
  }

  useEffect(() => { inputRef.current?.focus() }, [])

  const montoNum = parseFloat(monto) || 0
  const totalHoy = ventasHoy.reduce((a, v) => a + v.monto, 0)

  function agregarDigito(d: string) {
    if (d === "C") { setMonto(""); return }
    if (d === "⌫") { setMonto(prev => prev.slice(0, -1)); return }
    setMonto(prev => (prev + d).replace(/^0+(?=\d)/, ""))
  }

  function agregarRapido(valor: number) {
    setMonto(prev => String((parseFloat(prev) || 0) + valor))
  }

  function registrarConMetodo(metodoPagoLabel: string) {
    const hoy = new Date().toISOString().slice(0, 10)
    return registrarVenta(
      [{ productoId: null, nombre: "Venta rápida", precio: montoNum, cantidad: 1 }],
      hoy, undefined, null, undefined, "contado", undefined, metodoPagoLabel
    )
  }

  function agregarVentaDelDia() {
    setVentasHoy(prev => [{ id: crypto.randomUUID(), monto: montoNum, hora: new Date().toLocaleTimeString("es-CL", { hour: "2-digit", minute: "2-digit" }) }, ...prev])
  }

  // Se llama una vez que la máquina ya aprobó el pago — igual que en
  // venta-client.tsx, si la venta en sí no se alcanza a registrar (ej. se
  // cae la conexión justo ahí) el dinero ya se cobró igual, así que se avisa
  // para anotarlo a mano en vez de perderlo de vista en silencio.
  async function confirmarVentaTrasPago(metodoPagoLabel: string) {
    const resultado = await registrarConMetodo(metodoPagoLabel)
    setCobroMaquina(null)
    if (resultado.ok) {
      agregarVentaDelDia()
      toast.success(`✅ ${formatCLP(montoNum)} registrado`)
      setMonto("")
      setMetodoPago("efectivo")
      router.refresh()
    } else {
      toast.error(`El pago se aprobó, pero no se pudo registrar la venta — anótalo a mano. (${resultado.error ?? "error desconocido"})`)
    }
  }

  function handleCobrarConMaquinaTransbank() {
    if (!terminalIdActivo) {
      setCobroMaquina({ estado: "error", mensaje: "No se encontró el puerto del POS configurado. Ve a Configuración para conectar Transbank." })
      return
    }
    const miCobro = { cancelado: false }
    cobroActualRef.current = miCobro
    setCobroMaquina({ estado: "esperando" })
    ;(async () => {
      try {
        const ticket = `nelyx-${Date.now()}`
        const { aprobado, mensaje } = await cobrarTransbank(terminalIdActivo, montoNum, ticket)
        // No existe forma de abortar doSale() una vez enviado al POS.
        if (miCobro.cancelado) {
          if (aprobado) toast.warning("El cobro con Transbank que habías cancelado se aprobó después de todo.", { description: "Anota esta venta a mano — no quedó registrada en Nelyx.", duration: 12000 })
          return
        }
        if (aprobado) await confirmarVentaTrasPago("Tarjeta (Transbank)")
        else { cobroActualRef.current = null; setCobroMaquina({ estado: "rechazado", mensaje: mensaje ?? "El pago fue rechazado en la máquina." }) }
      } catch (err: any) {
        if (!miCobro.cancelado) { cobroActualRef.current = null; setCobroMaquina({ estado: "error", mensaje: err?.message ?? "No se pudo cobrar con el POS Transbank" }) }
      } finally {
        if (cobroActualRef.current === miCobro) cobroActualRef.current = null
      }
    })()
  }

  function handleCobrarConMaquinaBciPagos() {
    const miCobro = { cancelado: false }
    cobroActualRef.current = miCobro
    setCobroMaquina({ estado: "esperando" })
    ;(async () => {
      try {
        const ticket = `nelyx-${Date.now()}`
        const resultado = await iniciarCobroBciPagos(montoNum, ticket)
        // Mismo motivo — BCI Pagos tampoco se puede abortar una vez enviado.
        if (miCobro.cancelado) {
          if (resultado.ok && resultado.aprobado) toast.warning("El cobro con BCI Pagos que habías cancelado se aprobó después de todo.", { description: "Anota esta venta a mano — no quedó registrada en Nelyx.", duration: 12000 })
          return
        }
        if (!resultado.ok) { cobroActualRef.current = null; setCobroMaquina({ estado: "error", mensaje: resultado.error ?? "No se pudo cobrar con BCI Pagos" }); return }
        if (resultado.aprobado) await confirmarVentaTrasPago("Tarjeta (BCI Pagos)")
        else { cobroActualRef.current = null; setCobroMaquina({ estado: "rechazado", mensaje: resultado.mensaje ?? "El pago fue rechazado en la máquina." }) }
      } catch (err: any) {
        if (!miCobro.cancelado) { cobroActualRef.current = null; setCobroMaquina({ estado: "error", mensaje: err?.message ?? "No se pudo cobrar con BCI Pagos" }) }
      } finally {
        if (cobroActualRef.current === miCobro) cobroActualRef.current = null
      }
    })()
  }

  function handleCobrarConMaquina() {
    // Guarda contra doble-tap — ver el comentario largo en venta-client.tsx.
    if (cobroActualRef.current) return
    if (proveedorPagoActivo === "transbank") { handleCobrarConMaquinaTransbank(); return }
    if (proveedorPagoActivo === "bcipagos") { handleCobrarConMaquinaBciPagos(); return }

    const nombreProveedor = NOMBRE_PROVEEDOR_PAGO[proveedorPagoActivo ?? ""] ?? "Mercado Pago"
    const etiqueta = `Tarjeta (${nombreProveedor})`
    const miCobro = { cancelado: false }
    cobroActualRef.current = miCobro
    setCobroMaquina({ estado: "esperando" })
    ;(async () => {
      try {
        const referencia = `nelyx-${Date.now()}`
        const resultado = await iniciarCobroMaquina(montoNum, referencia)
        if (miCobro.cancelado) return
        if (!resultado.ok || !resultado.orderId) { cobroActualRef.current = null; setCobroMaquina({ estado: "error", mensaje: resultado.error ?? "No se pudo iniciar el cobro" }); return }
        const { orderId } = resultado

        let intentos = 0
        const maxIntentos = 45 // ~90 segundos, consultando cada 2s
        intervaloCobroRef.current = setInterval(async () => {
          intentos++
          try {
            const { estado } = await consultarCobroMaquina(orderId)
            if (miCobro.cancelado) return
            if (estado === "aprobado") {
              if (intervaloCobroRef.current) clearInterval(intervaloCobroRef.current)
              cobroActualRef.current = null
              await confirmarVentaTrasPago(etiqueta)
            } else if (estado === "rechazado") {
              if (intervaloCobroRef.current) clearInterval(intervaloCobroRef.current)
              cobroActualRef.current = null
              setCobroMaquina({ estado: "rechazado", mensaje: "El pago fue rechazado en la máquina." })
            } else if (intentos >= maxIntentos) {
              if (intervaloCobroRef.current) clearInterval(intervaloCobroRef.current)
              cobroActualRef.current = null
              setCobroMaquina({ estado: "error", mensaje: `Se acabó el tiempo de espera — si el cliente sí pagó, verifica en tu cuenta de ${nombreProveedor} antes de reintentar.` })
            }
          } catch {
            if (intervaloCobroRef.current) clearInterval(intervaloCobroRef.current)
            cobroActualRef.current = null
            setCobroMaquina({ estado: "error", mensaje: "No se pudo consultar el estado del pago." })
          }
        }, 2000)
      } catch (err: any) {
        cobroActualRef.current = null
        setCobroMaquina({ estado: "error", mensaje: err?.message ?? "No se pudo iniciar el cobro" })
      }
    })()
  }

  async function handleRegistrar() {
    if (montoNum <= 0) { toast.error("Ingresa un monto mayor a 0"); return }
    // Con una máquina conectada, "Tarjeta" cobra de verdad ahí en vez de
    // solo marcar el método a mano — mismo criterio que venta-client.tsx.
    if (metodoPago === "tarjeta" && proveedorPagoActivo) { handleCobrarConMaquina(); return }
    setIsPending(true)
    try {
      const metodoPagoLabel = METODOS_PAGO_RAPIDA.find(m => m.value === metodoPago)?.label ?? "Efectivo"
      const resultado = await registrarConMetodo(metodoPagoLabel)
      if (!resultado.ok) { toast.error(resultado.error ?? "No se pudo registrar la venta."); return }
      agregarVentaDelDia()
      toast.success(`✅ ${formatCLP(montoNum)} registrado`)
      setMonto("")
      setMetodoPago("efectivo")
      router.refresh()
    } catch (err: any) {
      toast.error(err?.message ?? "No se pudo registrar la venta")
    } finally {
      setIsPending(false)
    }
  }

  return (
    // Pensada para que quepa entera en la pantalla de un celular sin scroll
    // (es la única vista en que este componente se usa — en PC/tablet nunca
    // se activa, ver el comentario en venta-client.tsx). En vez de alturas
    // fijas (que en un celular más bajo, o con la barra del navegador
    // todavía visible, se pasaban del alto disponible y obligaban a hacer
    // scroll para ver "Registrar venta" o "Método de pago"), todo el bloque
    // es una columna flex que ocupa el alto real disponible (h-full, heredado
    // de <main> en app/dashboard/layout.tsx) — el teclado numérico es la
    // única parte con flex-1, así que es la que se achica o agranda sola
    // según cuánto espacio sobre o falte; el resto mantiene su tamaño.
    <div className="h-full min-h-0 flex flex-col gap-2 animate-fade-up">
      <div className="flex items-center justify-between flex-shrink-0">
        <button onClick={onVolver} className="text-sm text-[var(--c-text3)] hover:text-[var(--c-text)] transition-colors">← Volver a Venta</button>
        <span className="text-xs font-bold text-emerald-400 flex items-center gap-1">⚡ Venta rápida</span>
      </div>

      <div className="bg-emerald-500/5 border border-emerald-500/15 rounded-xl px-3 py-1.5 text-center flex-shrink-0">
        <p className="text-[10px] text-[var(--c-text3)]">Solo el monto — sin producto, sin cliente.</p>
      </div>

      <div className="flex-1 min-h-0 flex flex-col bg-[var(--c-card)] border border-[var(--c-border)] rounded-2xl p-3">
        <div className="flex items-center justify-center gap-1 flex-shrink-0">
          <span className="text-xl font-black text-[var(--c-text4)]">$</span>
          <input ref={inputRef} value={monto ? Number(monto).toLocaleString("es-CL") : "0"} readOnly
            className="bg-transparent text-3xl font-black text-[var(--c-text)] text-center outline-none w-full" />
        </div>

        <div className="grid grid-cols-4 gap-1.5 mt-2 flex-shrink-0">
          {MONTOS_RAPIDOS.map(m => (
            <button key={m} onClick={() => agregarRapido(m)}
              className="h-8 rounded-lg bg-[var(--c-card2)] border border-[var(--c-border)] text-xs font-bold text-[var(--c-text2)] hover:border-emerald-500/40 transition-all">
              +{m >= 1000 ? `${m / 1000}k` : m}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-3 grid-rows-4 gap-1.5 mt-2 flex-1 min-h-0">
          {["7", "8", "9", "4", "5", "6", "1", "2", "3", "C", "0", "⌫"].map(d => (
            <button key={d} onClick={() => agregarDigito(d)}
              className={`h-full w-full rounded-xl text-lg font-bold transition-all ${d === "C" ? "bg-red-500/10 text-red-400 border border-red-500/20" : "bg-[var(--c-card2)] border border-[var(--c-border)] text-[var(--c-text)] hover:border-emerald-500/40"}`}>
              {d}
            </button>
          ))}
        </div>

        <button data-feedback onClick={handleRegistrar} disabled={isPending || montoNum <= 0 || cobroMaquina?.estado === "esperando"}
          className="w-full h-12 mt-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-white text-base font-bold transition-all flex-shrink-0">
          {isPending ? "Registrando..." : "✅ Registrar venta"}
        </button>

        <div className="mt-2 pt-2 border-t border-[var(--c-border2)] flex-shrink-0">
          <p className="text-[11px] text-[var(--c-text3)] font-medium mb-1.5 flex items-center gap-1.5">💳 Método de pago</p>
          <div className="grid grid-cols-3 gap-1.5">
            {METODOS_PAGO_RAPIDA.map(m => {
              const esCobrable = !!proveedorPagoActivo && m.value === "tarjeta"
              return (
                <button key={m.value} type="button" onClick={() => setMetodoPago(m.value)}
                  disabled={isPending || cobroMaquina?.estado === "esperando"}
                  className={`relative flex flex-col items-center justify-center gap-1 rounded-lg px-1 py-1.5 border transition-all disabled:opacity-60 ${metodoPago === m.value ? "border-emerald-500 bg-emerald-500/10 text-emerald-400" : "border-[var(--c-border)] bg-[var(--c-card2)] text-[var(--c-text3)]"}`}>
                  <span className="text-xs flex-shrink-0">{m.icon}</span>
                  <span className="text-[10px] font-medium text-center leading-tight">{m.label}</span>
                  {esCobrable && <span className="absolute -top-1.5 -right-1.5 text-[10px]">🟡</span>}
                </button>
              )
            })}
          </div>
          {proveedorPagoActivo && metodoPago === "tarjeta" && (
            <p className="text-[10px] text-[var(--c-text4)] mt-1.5 flex items-center gap-1">🟡 Tarjeta cobra directo con tu máquina conectada ({NOMBRE_PROVEEDOR_PAGO[proveedorPagoActivo] ?? "proveedor desconocido"}).</p>
          )}
        </div>
      </div>

      {cobroMaquina && (
        <div className="fixed inset-0 z-[70] bg-black/70 flex items-center justify-center p-4">
          <div className="bg-[var(--c-card)] border border-[var(--c-border)] rounded-2xl p-6 max-w-xs w-full text-center">
            {cobroMaquina.estado === "esperando" && (
              <>
                <div className="text-4xl mb-3 animate-pulse">💳</div>
                <p className="text-sm font-semibold text-[var(--c-text)]">Esperando pago en la máquina...</p>
                <p className="text-xs text-[var(--c-text3)] mt-1">Pídele al cliente que ponga la tarjeta y su clave.</p>
                <button onClick={handleCancelarCobroMaquina} className="mt-4 h-9 px-4 border border-[var(--c-border)] text-[var(--c-text3)] text-xs font-semibold rounded-lg w-full hover:bg-[var(--c-hover)] transition-all">
                  Cancelar
                </button>
              </>
            )}
            {cobroMaquina.estado === "aprobado" && (
              <>
                <div className="text-4xl mb-3">✅</div>
                <p className="text-sm font-semibold text-emerald-400">Pago aprobado</p>
              </>
            )}
            {(cobroMaquina.estado === "rechazado" || cobroMaquina.estado === "error") && (
              <>
                <div className="text-4xl mb-3">❌</div>
                <p className="text-sm font-semibold text-red-400">{cobroMaquina.estado === "rechazado" ? "Pago rechazado" : "Algo falló"}</p>
                <p className="text-xs text-[var(--c-text3)] mt-1">{cobroMaquina.mensaje}</p>
                <button onClick={() => setCobroMaquina(null)} className="mt-4 h-9 px-4 bg-[var(--c-card2)] border border-[var(--c-border)] text-[var(--c-text2)] text-xs font-semibold rounded-lg w-full">
                  Cerrar
                </button>
              </>
            )}
          </div>
        </div>
      )}

      {ventasHoy.length > 0 && (
        // flex-shrink-0 con un alto tope (no flex-1): esta lista no debe
        // "robarle" espacio al teclado numérico de arriba más allá de lo
        // que ya reserva — crece la cantidad de ventas del día, nunca el
        // alto de este bloque, así que el scroll queda contenido acá
        // adentro (overflow-y-auto en la lista) en vez de en toda la
        // pantalla.
        <div className="bg-[var(--c-card)] border border-[var(--c-border)] rounded-2xl overflow-hidden flex-shrink-0 max-h-28">
          <div className="flex items-center justify-between px-3 py-1.5 border-b border-[var(--c-border)]">
            <p className="text-[11px] font-semibold text-[var(--c-text)]">Ventas rápidas de hoy</p>
            <p className="text-[11px] font-bold text-emerald-400">{formatCLP(totalHoy)}</p>
          </div>
          <div className="divide-y divide-[var(--c-border2)] max-h-[88px] overflow-y-auto">
            {ventasHoy.map(v => (
              <div key={v.id} className="flex items-center justify-between px-3 py-1.5">
                <span className="text-[11px] text-[var(--c-text4)]">{v.hora}</span>
                <span className="text-xs font-semibold text-[var(--c-text)]">{formatCLP(v.monto)}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
