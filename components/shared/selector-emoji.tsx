"use client"
import { useState, useMemo, useRef, useEffect } from "react"
import { createPortal } from "react-dom"
import { CATEGORIAS_SELECTOR_EMOJI, buscarEnCatalogoEmoji, type CategoriaEmoji } from "@/lib/emoji-catalogo"

interface Props {
  value: string
  onChange: (emoji: string) => void
  // Clase del botón disparador — cada formulario que lo usa (wizard,
  // editar producto, escaneo) tiene su propio tamaño/estilo de recuadro de
  // emoji; por defecto imita el que ya tenían esos inputs de texto.
  triggerClassName?: string
}

// Un texto compuesto solo por caracteres ASCII no es (ni contiene) un
// emoji real — se usa para decidir cuándo ofrecer "usar tal como lo
// escribiste" en vez de forzar a elegir de la grilla.
const SOLO_ASCII = /^[\x00-\x7F]*$/

/**
 * Selector de emoji en recuadro + buscador por palabra + filtro por
 * categoría — reemplaza al input de texto plano que antes dependía de que
 * el sistema operativo abriera su propio teclado de emojis (algo que en
 * computadores de escritorio no pasa con solo hacer clic). Sigue
 * permitiendo cualquier emoji, no solo los del catálogo curado: si lo que
 * se escribe en el buscador no es texto plano, aparece la opción de
 * usarlo tal cual.
 */
export function SelectorEmoji({ value, onChange, triggerClassName }: Props) {
  const [abierto, setAbierto] = useState(false)
  const [busqueda, setBusqueda] = useState("")
  const [categoria, setCategoria] = useState<CategoriaEmoji | null>(null)
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (!abierto) return
    setBusqueda("")
    setCategoria(null)
    const t = setTimeout(() => inputRef.current?.focus(), 50)
    return () => clearTimeout(t)
  }, [abierto])

  const resultados = useMemo(() => buscarEnCatalogoEmoji(busqueda, categoria), [busqueda, categoria])
  const busquedaEsEmoji = busqueda.trim() !== "" && !SOLO_ASCII.test(busqueda.trim())

  function elegir(emoji: string) {
    onChange(emoji)
    setAbierto(false)
  }

  return (
    <>
      <button type="button" onClick={() => setAbierto(true)}
        className={triggerClassName ?? "w-16 h-11 bg-[var(--c-input)] border border-[var(--c-border)] rounded-xl text-center text-lg flex items-center justify-center hover:border-sky-500/40 transition-colors"}>
        {value || "🙂"}
      </button>

      {abierto && typeof document !== "undefined" && createPortal(
        <div className="fixed inset-0 z-[90] flex items-end sm:items-center justify-center p-0 sm:p-4" style={{ background: "rgba(0,0,0,0.75)" }}
          onClick={() => setAbierto(false)}>
          <div onClick={e => e.stopPropagation()}
            className="bg-[var(--c-card)] border border-[var(--c-border)] rounded-t-2xl sm:rounded-2xl w-full sm:max-w-md max-h-[85vh] sm:max-h-[600px] flex flex-col overflow-hidden animate-scale-in">
            <div className="flex items-center justify-between px-4 py-3 border-b border-[var(--c-border)] flex-shrink-0">
              <h3 className="text-sm font-bold text-[var(--c-text)]">Elegir emoji</h3>
              <button type="button" onClick={() => setAbierto(false)}
                className="w-7 h-7 rounded-lg hover:bg-[var(--c-card2)] text-[var(--c-text3)] hover:text-[var(--c-text)] flex items-center justify-center text-lg">×</button>
            </div>

            <div className="px-4 pt-3 pb-2 flex-shrink-0">
              <input ref={inputRef} value={busqueda} onChange={e => setBusqueda(e.target.value)}
                placeholder="Buscar por palabra... (ej: ropa, pan, limpieza)"
                className="w-full bg-[var(--c-input)] border border-[var(--c-border)] rounded-xl px-3 h-10 text-sm text-[var(--c-text)] placeholder:text-[var(--c-text4)] outline-none focus:border-sky-500 transition-colors" />
            </div>

            <div className="flex gap-1.5 overflow-x-auto px-4 pb-2 flex-shrink-0">
              <button type="button" onClick={() => setCategoria(null)}
                className={`flex-shrink-0 px-2.5 py-1 rounded-full text-[11px] font-medium border transition-all ${categoria === null ? "bg-sky-500/15 text-sky-400 border-sky-500/30" : "border-[var(--c-border)] text-[var(--c-text3)]"}`}>
                Todos
              </button>
              {CATEGORIAS_SELECTOR_EMOJI.map(c => (
                <button key={c} type="button" onClick={() => setCategoria(c === categoria ? null : c)}
                  className={`flex-shrink-0 px-2.5 py-1 rounded-full text-[11px] font-medium border transition-all whitespace-nowrap ${categoria === c ? "bg-sky-500/15 text-sky-400 border-sky-500/30" : "border-[var(--c-border)] text-[var(--c-text3)]"}`}>
                  {c}
                </button>
              ))}
            </div>

            <div className="flex-1 overflow-y-auto px-3 pb-3">
              {busquedaEsEmoji && (
                <button type="button" onClick={() => elegir(busqueda.trim())}
                  className="w-full mb-2 h-10 rounded-xl border border-dashed border-[var(--c-border)] text-xs text-[var(--c-text2)] hover:border-sky-500/40 flex items-center justify-center gap-2">
                  Usar <span className="text-lg">{busqueda.trim()}</span> tal como lo escribiste
                </button>
              )}
              {resultados.length === 0 ? (
                <p className="text-center text-xs text-[var(--c-text4)] py-8">
                  Sin resultados — prueba con otra palabra, o pega cualquier emoji directo en el buscador.
                </p>
              ) : (
                <div className="grid grid-cols-6 sm:grid-cols-7 gap-1">
                  {resultados.map((r, i) => (
                    <button key={`${r.emoji}-${i}`} type="button" onClick={() => elegir(r.emoji)} title={r.palabras[0]}
                      className={`h-11 rounded-lg text-xl flex items-center justify-center hover:bg-[var(--c-card2)] transition-colors ${value === r.emoji ? "bg-sky-500/15 ring-1 ring-sky-500/40" : ""}`}>
                      {r.emoji}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>,
        document.body
      )}
    </>
  )
}
