"use client"
import { useState, useRef, useCallback, useEffect } from "react"
import { createPortal } from "react-dom"
import { Info } from "lucide-react"

const ANCHO_TOOLTIP = 224 // corresponde a w-56
const MARGEN_PANTALLA = 12 // separación mínima respecto al borde de la ventana

/**
 * Ícono "i" con una definición flotante — se usa junto a KPIs, encabezados
 * de gráficos, etc. en toda la app. Se mide a sí mismo al mostrarse y se
 * corre hacia el lado que haga falta si, centrado, se saldría de la
 * pantalla — así funciona igual de bien en la primera tarjeta de una fila,
 * en la última, o en cualquier tamaño de pantalla, sin necesitar saber de
 * antemano en qué columna de la grilla está. Se abre con hover (mouse) o
 * con un tap (pantallas táctiles, donde no existe hover) y se cierra solo
 * al sacar el mouse, tocar fuera, o perder el foco.
 *
 * El globo se renderiza con un portal a document.body (posición fija en
 * coordenadas de pantalla, no relativa al ícono) en vez de vivir dentro de
 * la tarjeta del KPI. Antes vivía ahí con position:absolute + z-30, y en la
 * práctica eso no alcanzaba: ".card-hover" transiciona "transform" al
 * pasar el mouse, y eso crea un contexto de apilamiento nuevo en esa
 * tarjeta — si una tarjeta vecina (ej. la de abajo en la misma columna)
 * tiene uno activo, su contenido (ícono, texto) puede terminar pintándose
 * arriba del globo de esta, aunque tenga z-30, porque ese z-30 solo compite
 * dentro del contexto de apilamiento que lo contiene, y ese contexto puede
 * quedar "atrapado" un nivel antes de llegar a compararse con la tarjeta
 * vecina. document.body no tiene ese problema nunca. Como ahora la posición
 * es fija en vez de relativa al scroll de <main>, se cierra solo al
 * scrollear (en vez de quedar pegado en el lugar equivocado).
 */
export function InfoTooltip({ tip, className = "" }: { tip: string; className?: string }) {
  const [abierto, setAbierto] = useState(false)
  const [montado, setMontado] = useState(false)
  const [pos, setPos] = useState({ top: 0, left: 0 })
  const wrapRef = useRef<HTMLSpanElement>(null)

  useEffect(() => setMontado(true), [])

  const ajustarPosicion = useCallback(() => {
    const el = wrapRef.current
    if (!el) return
    const rect = el.getBoundingClientRect()
    const centro = rect.left + rect.width / 2
    const mitadTooltip = ANCHO_TOOLTIP / 2

    // El límite no es el borde de toda la ventana — el sidebar ocupa una
    // porción real a la izquierda, con más capa (z-index) por encima, así
    // que un tooltip "correctamente" posicionado según la ventana completa
    // puede terminar tapado detrás del sidebar. Se usa el <main> real
    // (el área de contenido, ya sin el sidebar) como límite verdadero.
    const areaContenido = el.closest("main")
    const limiteIzq = areaContenido ? areaContenido.getBoundingClientRect().left : 0
    const limiteDer = window.innerWidth

    let left = centro
    const bordeIzquierdo = centro - mitadTooltip
    const bordeDerecho = centro + mitadTooltip
    if (bordeIzquierdo < limiteIzq + MARGEN_PANTALLA) {
      left = centro + ((limiteIzq + MARGEN_PANTALLA) - bordeIzquierdo)
    } else if (bordeDerecho > limiteDer - MARGEN_PANTALLA) {
      left = centro + ((limiteDer - MARGEN_PANTALLA) - bordeDerecho)
    }
    setPos({ top: rect.bottom + 8, left })
  }, [])

  // Se posiciona una vez al montar — aunque esté cerrado (opacity-0), ya
  // ocupa coordenadas reales, y abrirlo sin haber medido antes mostraría un
  // primer frame en la posición "ingenua" (centrado en el ícono, sin el
  // ajuste de borde) antes de corregirse.
  useEffect(() => {
    ajustarPosicion()
  }, [ajustarPosicion])

  // En celular no hay "hover" real, así que el tap abre/cierra el tooltip —
  // y como ahí no existe un "mouse leave" que lo cierre solo, un toque o
  // click fuera del ícono lo cierra.
  useEffect(() => {
    if (!abierto) return
    function alTocarFuera(e: MouseEvent | TouchEvent) {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) setAbierto(false)
    }
    document.addEventListener("mousedown", alTocarFuera)
    document.addEventListener("touchstart", alTocarFuera)
    return () => {
      document.removeEventListener("mousedown", alTocarFuera)
      document.removeEventListener("touchstart", alTocarFuera)
    }
  }, [abierto])

  // Posición fija en coordenadas de pantalla (ver comentario de arriba) —
  // si el usuario scrollea <main> mientras está abierto, no lo sigue, así
  // que se cierra solo en vez de quedar flotando en el lugar equivocado.
  // capture:true porque <main> scrollea de adentro hacia afuera y ese
  // evento no burbujea.
  useEffect(() => {
    if (!abierto) return
    function alScrollear() { setAbierto(false) }
    window.addEventListener("scroll", alScrollear, { capture: true, passive: true })
    return () => window.removeEventListener("scroll", alScrollear, { capture: true } as any)
  }, [abierto])

  return (
    <span ref={wrapRef} className={`relative inline-flex ${className}`}>
      <button
        type="button"
        onMouseEnter={() => { ajustarPosicion(); setAbierto(true) }}
        onMouseLeave={() => setAbierto(false)}
        onClick={(e) => { e.preventDefault(); e.stopPropagation(); ajustarPosicion(); setAbierto(s => !s) }}
        onKeyDown={(e) => { if (e.key === "Escape") setAbierto(false) }}
        onBlur={() => setTimeout(() => setAbierto(false), 150)}
        aria-label="Más información"
        className="w-3.5 h-3.5 rounded-full flex items-center justify-center text-[var(--c-text4)] hover:text-sky-400 hover:bg-sky-500/10 focus-visible:text-sky-400 focus-visible:bg-sky-500/10 outline-none transition-colors duration-150 cursor-help"
      >
        <Info className="w-full h-full" strokeWidth={2} />
      </button>
      {montado && createPortal(
        <span
          role="tooltip"
          style={{ top: pos.top, left: pos.left }}
          className={`pointer-events-none fixed -translate-x-1/2 w-56 max-w-[calc(100vw-1.5rem)] bg-[var(--c-card2)] border border-[var(--c-border)] rounded-xl p-3 text-[11px] font-normal normal-case text-[var(--c-text2)] leading-relaxed z-[100] shadow-2xl transition-opacity duration-150 ${abierto ? "opacity-100" : "opacity-0"}`}
        >
          {tip}
        </span>,
        document.body
      )}
    </span>
  )
}

/** Fila "ETIQUETA ⓘ" que usan las tarjetas de KPI — mismo InfoTooltip, con
 * la etiqueta en mayúsculas al lado. La etiqueta nunca pasa a una segunda
 * línea: en tarjetas angostas (celular, 2 columnas) una etiqueta de dos
 * palabras como "Utilidad bruta" alcanzaba a envolver, dejando el ícono
 * flotando junto a la primera palabra y la segunda palabra huérfana debajo
 * — con `truncate` se corta con "…" antes de llegar a ese punto, así el
 * ícono siempre queda pegado a la etiqueta en una sola línea. */
export function KpiTooltip({ label, tip }: { label: string; tip: string }) {
  return (
    <p className="text-[10px] text-[var(--c-text3)] font-semibold uppercase tracking-wider flex items-center gap-1.5 min-w-0">
      <span className="truncate min-w-0">{label}</span>
      <InfoTooltip tip={tip} className="flex-shrink-0" />
    </p>
  )
}
