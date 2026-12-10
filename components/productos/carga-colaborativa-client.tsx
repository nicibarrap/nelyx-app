"use client"
import { useState, useEffect, useRef, useCallback } from "react"
import { toast } from "sonner"
import dynamic from "next/dynamic"
import {
  obtenerLotesCargaAbiertos, crearLoteCarga, obtenerLoteCarga, escanearItemLoteCarga,
  actualizarItemLoteCarga, actualizarEntradaLoteCarga, agregarEntradaLoteCarga,
  eliminarEntradaLoteCarga, eliminarItemLoteCarga, cancelarLoteCarga, confirmarLoteCarga,
  type LoteCargaDTO, type ItemLoteCargaDTO,
} from "@/app/actions/lote-carga-acciones"
import { getColorCategoria } from "@/lib/categorias"
import { CampoFecha } from "@/components/shared/campo-fecha"

const EscanerCodigoBarras = dynamic(() => import("@/components/shared/escaner-codigo-barras").then(m => m.EscanerCodigoBarras), { ssr: false })

const CATEGORIAS_RAPIDAS = ["Bebidas", "Carnes", "Verduras", "Abarrotes", "Limpieza", "Accesorios", "Panadería", "Frutas", "Lácteos", "Otros"]
const SONDEO_MS = 2000

const inp = "w-full bg-[var(--c-input)] border border-[var(--c-border)] rounded-xl px-3 h-9 text-xs text-[var(--c-text)] placeholder:text-[var(--c-text4)] outline-none focus:border-sky-500 transition-colors"

/** Input controlado que NO se pisa a sí mismo mientras la persona está
 * escribiendo — el valor del servidor solo se vuelve a copiar acá cuando
 * el campo no tiene el foco. Sin esto, el sondeo cada 2s podría borrar a
 * mitad de camino lo que la otra persona está tipeando en su propio
 * dispositivo si ambos miran el mismo campo (poco probable, pero gratis
 * de evitar). */
function CampoSincronizado({ valor, onGuardar, placeholder, tipo = "text", prefijo, className }: {
  valor: string; onGuardar: (v: string) => void; placeholder?: string; tipo?: string; prefijo?: string; className?: string
}) {
  const [local, setLocal] = useState(valor)
  const enfocado = useRef(false)
  useEffect(() => { if (!enfocado.current) setLocal(valor) }, [valor])
  return (
    <div className="relative">
      {prefijo && <span className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--c-text4)] text-xs">{prefijo}</span>}
      <input
        type={tipo} value={local} placeholder={placeholder}
        onChange={e => setLocal(e.target.value)}
        onFocus={() => { enfocado.current = true }}
        onBlur={() => { enfocado.current = false; if (local !== valor) onGuardar(local) }}
        className={`${className ?? inp} ${prefijo ? "pl-6" : ""}`}
      />
    </div>
  )
}

function EntradaRow({ item, index, onCambio, onEliminar, soloUno }: {
  item: ItemLoteCargaDTO; index: number
  onCambio: (index: number, cambios: { cantidad?: number; costo?: number | null; fechaVencimiento?: string | null }) => void
  onEliminar: (index: number) => void
  soloUno: boolean
}) {
  const entrada = item.entradas[index]
  return (
    <div className="grid grid-cols-[1fr_1fr_1fr_auto] gap-1.5 items-center">
      <CampoSincronizado valor={String(entrada.cantidad || "")} placeholder="Cant." tipo="number"
        onGuardar={v => onCambio(index, { cantidad: v ? Math.max(1, Math.floor(Number(v))) : 0 })} />
      <CampoSincronizado valor={entrada.costo != null ? String(entrada.costo) : ""} placeholder="Costo" tipo="number" prefijo="$"
        onGuardar={v => onCambio(index, { costo: v ? Number(v) : null })} />
      <CampoFecha value={entrada.fechaVencimiento ?? ""} onChange={e => onCambio(index, { fechaVencimiento: e.target.value || null })}
        className="h-9 bg-[var(--c-input)] border border-[var(--c-border)] rounded-xl px-2 text-xs text-[var(--c-text)] outline-none focus:border-sky-500 w-full" />
      <button type="button" onClick={() => onEliminar(index)} disabled={soloUno}
        title={soloUno ? "Un producto necesita al menos una entrada" : "Quitar esta entrada"}
        className="w-9 h-9 flex-shrink-0 rounded-xl border border-[var(--c-border)] text-[var(--c-text3)] hover:text-red-400 disabled:opacity-30 transition-colors">
        ✕
      </button>
    </div>
  )
}

function ItemCard({ item, onCambioItem, onCambioEntrada, onAgregarEntrada, onEliminarEntrada, onEliminarItem }: {
  item: ItemLoteCargaDTO
  onCambioItem: (id: string, cambios: { nombre?: string; categoria?: string | null; precio?: number | null }) => void
  onCambioEntrada: (id: string, index: number, cambios: { cantidad?: number; costo?: number | null; fechaVencimiento?: string | null }) => void
  onAgregarEntrada: (id: string) => void
  onEliminarEntrada: (id: string, index: number) => void
  onEliminarItem: (id: string) => void
}) {
  return (
    <div className="bg-[var(--c-card2)] border border-[var(--c-border)] rounded-2xl p-4 space-y-3">
      <div className="flex items-start gap-2">
        <div className="flex-1 min-w-0 space-y-2">
          <CampoSincronizado valor={item.nombre} placeholder="Nombre del producto"
            onGuardar={v => onCambioItem(item.id, { nombre: v })}
            className="w-full bg-[var(--c-input)] border border-[var(--c-border)] rounded-xl px-3 h-9 text-sm font-semibold text-[var(--c-text)] placeholder:text-[var(--c-text4)] outline-none focus:border-sky-500" />
          <p className="text-[10px] text-[var(--c-text4)] font-mono">{item.codigoBarras}</p>
        </div>
        <button type="button" onClick={() => onEliminarItem(item.id)} title="Quitar este producto del lote"
          className="w-9 h-9 flex-shrink-0 rounded-xl border border-[var(--c-border)] text-[var(--c-text3)] hover:text-red-400 transition-colors">🗑</button>
      </div>

      <div className="flex flex-wrap gap-1.5">
        {CATEGORIAS_RAPIDAS.map(c => (
          <button key={c} type="button" onClick={() => onCambioItem(item.id, { categoria: item.categoria === c ? null : c })}
            className="px-2 py-1 rounded-lg text-[10px] font-medium border transition-all"
            style={item.categoria === c ? { backgroundColor: `${getColorCategoria(c)}1A`, color: getColorCategoria(c), borderColor: `${getColorCategoria(c)}40` } : { borderColor: "var(--c-border)", color: "var(--c-text3)" }}>
            {c}
          </button>
        ))}
      </div>

      <CampoSincronizado valor={item.precio != null ? String(item.precio) : ""} placeholder="Precio de venta" tipo="number" prefijo="$"
        onGuardar={v => onCambioItem(item.id, { precio: v ? Number(v) : null })} />

      <div className="space-y-1.5">
        <p className="text-[10px] text-[var(--c-text4)] font-semibold uppercase tracking-wide">Cantidad · Costo · Vencimiento</p>
        {item.entradas.map((_, i) => (
          <EntradaRow key={i} item={item} index={i} soloUno={item.entradas.length === 1}
            onCambio={(idx, c) => onCambioEntrada(item.id, idx, c)}
            onEliminar={(idx) => onEliminarEntrada(item.id, idx)} />
        ))}
        <button type="button" onClick={() => onAgregarEntrada(item.id)}
          className="text-[11px] text-sky-400 hover:text-sky-300 font-medium">
          + Otro vencimiento / otra partida de este mismo producto
        </button>
      </div>

      <p className="text-[10px] text-[var(--c-text4)]">
        Escaneado por {item.escaneadoPorNombre}{item.actualizadoPorNombre ? ` · actualizado por ${item.actualizadoPorNombre}` : ""}
      </p>
    </div>
  )
}

export function CargaColaborativaClient() {
  const [cargandoInicial, setCargandoInicial] = useState(true)
  const [lotesAbiertos, setLotesAbiertos] = useState<{ id: string; creadoPorNombre: string; cantidadItems: number }[]>([])
  const [loteId, setLoteId] = useState<string | null>(null)
  const [lote, setLote] = useState<LoteCargaDTO | null>(null)
  const [mostrarEscaner, setMostrarEscaner] = useState(false)
  const [inputManual, setInputManual] = useState("")
  const [escaneando, setEscaneando] = useState(false)
  const [confirmando, setConfirmando] = useState(false)
  const inputManualRef = useRef<HTMLInputElement>(null)

  const refrescarListaLotes = useCallback(async () => {
    const lotes = await obtenerLotesCargaAbiertos()
    setLotesAbiertos(lotes)
    setCargandoInicial(false)
  }, [])

  // Mientras nadie eligió un lote todavía, sondea la lista igual que el
  // propio lote más abajo — si el otro dispositivo ya abrió la pantalla y
  // recién ahí se crea un lote nuevo, lo ve aparecer solo, sin recargar.
  useEffect(() => {
    if (loteId) return
    let detenido = false
    async function sondear() {
      if (detenido || document.visibilityState !== "visible") return
      const lotes = await obtenerLotesCargaAbiertos().catch(() => null)
      if (!detenido && lotes) { setLotesAbiertos(lotes); setCargandoInicial(false) }
    }
    sondear()
    const intervalo = setInterval(sondear, SONDEO_MS)
    document.addEventListener("visibilitychange", sondear)
    return () => { detenido = true; clearInterval(intervalo); document.removeEventListener("visibilitychange", sondear) }
  }, [loteId])

  // Sondeo: mientras haya un lote elegido y la pestaña esté visible, pide
  // el estado actual cada 2s — sin esto, no hay forma de que un dispositivo
  // vea lo que el otro acaba de escanear o completar. Se pausa solo (sin
  // seguir gastando datos/batería) si el celular se bloquea o se cambia de
  // pestaña, y retoma apenas vuelve a primer plano.
  useEffect(() => {
    if (!loteId) return
    let detenido = false
    async function sondear() {
      if (detenido || document.visibilityState !== "visible") return
      const actual = await obtenerLoteCarga(loteId!).catch(() => null)
      if (!detenido && actual) setLote(actual)
    }
    sondear()
    const intervalo = setInterval(sondear, SONDEO_MS)
    document.addEventListener("visibilitychange", sondear)
    return () => { detenido = true; clearInterval(intervalo); document.removeEventListener("visibilitychange", sondear) }
  }, [loteId])

  // Solo al entrar al lote (loteId cambia) — NO en cada "lote" nuevo que
  // trae el sondeo. Antes dependía de [loteId, lote], así que cada sondeo
  // (~2s) volvía a robar el foco hacia acá — si justo en ese momento
  // cualquiera de los dos estaba tipeando precio/cantidad/costo/vencimiento
  // en cualquier campo, terminaba escribiendo sobre el código de barras sin
  // darse cuenta. Reenfocar tras CADA escaneo propio sigue andando igual
  // (ver el finally de handleCodigoDetectado más abajo), así que la pistola
  // sigue sin necesitar un clic entre producto y producto.
  useEffect(() => { if (loteId) setTimeout(() => inputManualRef.current?.focus(), 50) }, [loteId])

  async function handleCrearLote() {
    const id = await crearLoteCarga()
    setLoteId(id)
  }

  async function handleCodigoDetectado(codigo: string) {
    if (!loteId || !codigo.trim() || escaneando) return
    setEscaneando(true)
    setMostrarEscaner(false)
    try {
      await escanearItemLoteCarga(loteId, codigo.trim())
      const actual = await obtenerLoteCarga(loteId)
      if (actual) setLote(actual)
    } catch (err: any) {
      toast.error(err?.message ?? "No se pudo escanear")
    } finally {
      setEscaneando(false)
      setTimeout(() => inputManualRef.current?.focus(), 50)
    }
  }

  async function handleCambioItem(itemId: string, cambios: { nombre?: string; categoria?: string | null; precio?: number | null }) {
    try {
      await actualizarItemLoteCarga(itemId, cambios)
    } catch (err: any) {
      toast.error(err?.message ?? "No se pudo guardar")
    }
  }

  async function handleCambioEntrada(itemId: string, index: number, cambios: { cantidad?: number; costo?: number | null; fechaVencimiento?: string | null }) {
    try {
      await actualizarEntradaLoteCarga(itemId, index, cambios)
    } catch (err: any) {
      toast.error(err?.message ?? "No se pudo guardar")
    }
  }

  async function handleAgregarEntrada(itemId: string) {
    const actualizado = await agregarEntradaLoteCarga(itemId).catch((err) => { toast.error(err?.message ?? "Error"); return null })
    if (actualizado && loteId) setLote(prev => prev && { ...prev, items: prev.items.map(it => it.id === itemId ? actualizado : it) })
  }

  async function handleEliminarEntrada(itemId: string, index: number) {
    const actualizado = await eliminarEntradaLoteCarga(itemId, index).catch((err) => { toast.error(err?.message ?? "Error"); return null })
    if (actualizado) setLote(prev => prev && { ...prev, items: prev.items.map(it => it.id === itemId ? actualizado : it) })
  }

  async function handleEliminarItem(itemId: string) {
    try {
      await eliminarItemLoteCarga(itemId)
      setLote(prev => prev && { ...prev, items: prev.items.filter(it => it.id !== itemId) })
    } catch (err: any) {
      toast.error(err?.message ?? "No se pudo eliminar")
    }
  }

  async function handleCancelarLote() {
    if (!loteId) return
    if (!confirm("¿Descartar este lote? Se pierde lo escaneado (nada de esto llegó todavía a Productos).")) return
    await cancelarLoteCarga(loteId).catch(() => {})
    setLoteId(null); setLote(null)
    refrescarListaLotes()
  }

  async function handleConfirmar() {
    if (!loteId) return
    setConfirmando(true)
    try {
      const resultado = await confirmarLoteCarga(loteId)
      if (resultado.pendientes.length > 0) {
        toast.error(`${resultado.pendientes.length} producto${resultado.pendientes.length === 1 ? "" : "s"} quedó sin completar (falta nombre o cantidad) — revísalo${resultado.pendientes.length === 1 ? "" : "s"} abajo.`)
        const actual = await obtenerLoteCarga(loteId)
        if (actual) setLote(actual)
      } else {
        toast.success(`✅ ${resultado.creados} producto${resultado.creados === 1 ? "" : "s"} nuevo${resultado.creados === 1 ? "" : "s"} y ${resultado.actualizados} actualizado${resultado.actualizados === 1 ? "" : "s"} en tu catálogo`)
        setLoteId(null); setLote(null)
        refrescarListaLotes()
      }
    } catch (err: any) {
      toast.error(err?.message ?? "No se pudo confirmar")
    } finally {
      setConfirmando(false)
    }
  }

  if (cargandoInicial) {
    return <p className="text-center text-xs text-[var(--c-text4)] py-10">Cargando...</p>
  }

  // Sin lote elegido: ofrecer continuar uno abierto (así es como el
  // segundo dispositivo "se une" — sin PIN ni link, solo entra acá y ve el
  // mismo lote que ya empezó el primero) o crear uno nuevo.
  if (!loteId) {
    return (
      <div className="max-w-md mx-auto space-y-4">
        <p className="text-xs text-[var(--c-text3)] text-center">
          Dos personas de esta cuenta (tú y un empleado, cada uno desde su propio celular/computador) pueden completar el mismo lote a la vez.
        </p>
        {lotesAbiertos.length > 0 && (
          <div className="space-y-2">
            <p className="text-[11px] text-[var(--c-text4)] font-semibold uppercase tracking-wide">Lotes en curso</p>
            {lotesAbiertos.map(l => (
              <button key={l.id} onClick={() => setLoteId(l.id)}
                className="w-full flex items-center justify-between bg-[var(--c-card)] border border-[var(--c-border)] rounded-xl px-4 py-3 text-left hover:border-sky-500/40 transition-all">
                <span className="text-sm text-[var(--c-text)]">Iniciado por {l.creadoPorNombre}</span>
                <span className="text-xs text-[var(--c-text4)]">{l.cantidadItems} producto{l.cantidadItems === 1 ? "" : "s"}</span>
              </button>
            ))}
          </div>
        )}
        <button onClick={handleCrearLote}
          className="w-full h-11 bg-sky-500 hover:bg-sky-400 text-white text-sm font-bold rounded-xl transition-all">
          + Crear lote nuevo
        </button>
      </div>
    )
  }

  const items = lote?.items ?? []

  return (
    <div className="max-w-2xl mx-auto space-y-5 pb-10">
      <div className="bg-[var(--c-card)] border border-[var(--c-border)] rounded-2xl p-5">
        <div className="flex items-center justify-between mb-3">
          <p className="text-sm font-semibold text-[var(--c-text)]">Escanea cada producto nuevo</p>
          <button onClick={handleCancelarLote} className="text-[11px] text-[var(--c-text4)] hover:text-red-400 transition-colors">Descartar lote</button>
        </div>
        <p className="text-xs text-[var(--c-text3)] mb-3">
          Lo que escanea o completa cualquiera de los dos se ve del otro lado en unos segundos.
        </p>
        <input ref={inputManualRef} value={inputManual} onChange={e => setInputManual(e.target.value)}
          onKeyDown={e => { if (e.key === "Enter" && inputManual.trim() && !escaneando) { const c = inputManual.trim(); setInputManual(""); handleCodigoDetectado(c) } }}
          placeholder="Con pistola: apunta acá y escanea..." disabled={escaneando}
          className={`${inp} h-10 mb-2 disabled:opacity-60`} />
        <button onClick={() => setMostrarEscaner(true)} disabled={escaneando}
          className="w-full h-12 rounded-xl bg-sky-500 hover:bg-sky-400 disabled:opacity-60 text-white text-sm font-bold flex items-center justify-center gap-2 transition-all">
          {escaneando ? "Buscando..." : "📷 O escanear con la cámara"}
        </button>
      </div>

      {items.length === 0 ? (
        <div className="text-center py-10 text-[var(--c-text4)]">
          <span className="text-3xl block mb-2">👥</span>
          <p className="text-sm">Escanea el primer producto para empezar.</p>
        </div>
      ) : (
        <div className="space-y-3">
          {items.map(item => (
            <ItemCard key={item.id} item={item}
              onCambioItem={handleCambioItem} onCambioEntrada={handleCambioEntrada}
              onAgregarEntrada={handleAgregarEntrada} onEliminarEntrada={handleEliminarEntrada}
              onEliminarItem={handleEliminarItem} />
          ))}
        </div>
      )}

      {items.length > 0 && (
        <button onClick={handleConfirmar} disabled={confirmando}
          className="w-full h-12 bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-white text-sm font-bold rounded-xl transition-all">
          {confirmando ? "Confirmando..." : `✅ Confirmar e importar al catálogo (${items.length})`}
        </button>
      )}

      {mostrarEscaner && (
        <EscanerCodigoBarras titulo="Escanear producto" onDetectado={handleCodigoDetectado} onCerrar={() => setMostrarEscaner(false)} />
      )}
    </div>
  )
}
