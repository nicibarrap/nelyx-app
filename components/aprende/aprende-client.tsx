"use client"
import { useState } from "react"
import { CONCEPTOS_APRENDE, CATEGORIAS_APRENDE } from "@/lib/conceptos-aprende"
import { VIDEOS_APRENDE, CATEGORIAS_VIDEOS_APRENDE, type VideoAprende } from "@/lib/videos-aprende"

type Concepto = typeof CONCEPTOS_APRENDE[number]

const MODULO_RELACIONADO: Record<string, { label: string; href: string }> = {
  "Ingresos": { label: "Movimientos", href: "/dashboard/movimientos" },
  "Gastos": { label: "Movimientos", href: "/dashboard/movimientos" },
  "Costos Fijos": { label: "Costos fijos", href: "/dashboard/costos-fijos" },
  "Utilidad Bruta": { label: "Resumen", href: "/dashboard/resumen" },
  "Utilidad Neta": { label: "Resumen", href: "/dashboard/resumen" },
  "Margen de Ganancia": { label: "Reportes", href: "/dashboard/reportes" },
  "Punto de Equilibrio": { label: "Costos fijos", href: "/dashboard/costos-fijos" },
  "Inventario": { label: "Productos", href: "/dashboard/productos" },
  "Deudas": { label: "Deudas", href: "/dashboard/deudas" },
  "Retiro": { label: "Movimientos", href: "/dashboard/movimientos" },
  "Ingreso Extra": { label: "Movimientos", href: "/dashboard/movimientos" },
  "Disponible": { label: "Resumen", href: "/dashboard/resumen" },
  "Ticket Promedio": { label: "Clientes", href: "/dashboard/clientes" },
  "Código de Barras": { label: "Productos", href: "/dashboard/productos" },
  "Lotes y Fecha de Vencimiento": { label: "Productos", href: "/dashboard/productos" },
  "Cuentas por Cobrar": { label: "Cuentas por cobrar", href: "/dashboard/cuentas-cobrar" },
  "Centro de Cobranza": { label: "Cuentas por cobrar", href: "/dashboard/cuentas-cobrar" },
  "Segmentación de Clientes": { label: "Clientes", href: "/dashboard/clientes" },
  "Límite de Crédito Sugerido": { label: "Clientes", href: "/dashboard/clientes" },
  "Liquidez Proyectada": { label: "Resumen", href: "/dashboard/resumen" },
  "Costo Promedio Ponderado": { label: "Productos", href: "/dashboard/productos" },
  "Venta por Peso": { label: "Venta", href: "/dashboard/venta" },
}

// Agrupa la lista plana en el orden de CATEGORIAS_APRENDE — el array ya
// está ordenado por categoría, así que esto solo junta consecutivos.
function agruparPorCategoria(conceptos: readonly Concepto[]) {
  return CATEGORIAS_APRENDE.map(categoria => ({
    categoria,
    items: conceptos.filter(c => c.categoria === categoria),
  })).filter(g => g.items.length > 0)
}

const ETIQUETA_SECCION = "text-xs font-bold uppercase tracking-wider mb-1.5"
const TEXTO_CUERPO = "text-sm text-[var(--c-text2)] leading-relaxed"
// Más claro que TEXTO_CUERPO — para las dos secciones que un dueño sin
// formación contable necesita que salten a la vista primero: el ejemplo
// con números reales, y el error común a evitar.
const TEXTO_CUERPO_DESTACADO = "text-sm text-[var(--c-text)] leading-relaxed"

// Resalta montos ($1.000.000) y porcentajes (40%, 16,67%) dentro de un
// ejemplo — son el dato que un dueño de local escanea primero, antes de
// leer la oración completa.
function resaltarMontos(texto: string) {
  const partes = texto.split(/(\$[\d.,]+|\d+(?:,\d+)?%)/g)
  return partes.map((parte, i) =>
    /^(\$[\d.,]+|\d+(?:,\d+)?%)$/.test(parte)
      ? <strong key={i} className="font-bold text-[var(--c-text)] tabular-nums">{parte}</strong>
      : parte
  )
}

function Seccion({ label, icon, color, bg, border, children, mono = false, destacado = false, resaltarNumeros = false }: { label: string; icon: string; color: string; bg: string; border: string; children: React.ReactNode; mono?: boolean; destacado?: boolean; resaltarNumeros?: boolean }) {
  return (
    <div className={`${bg} border ${border} rounded-xl p-3.5`}>
      <p className={`${ETIQUETA_SECCION} ${color}`}>{icon} {label}</p>
      <p className={`${destacado ? TEXTO_CUERPO_DESTACADO : TEXTO_CUERPO} ${mono ? "font-mono" : ""}`}>
        {resaltarNumeros && typeof children === "string" ? resaltarMontos(children) : children}
      </p>
    </div>
  )
}

function PanelDetalle({ c, mostrarHeader = true, anterior, siguiente, onIr }: {
  c: Concepto
  mostrarHeader?: boolean
  anterior?: Concepto | null
  siguiente?: Concepto | null
  onIr?: (titulo: string) => void
}) {
  return (
    <div className="space-y-3">
      {mostrarHeader && (
        <div className="flex items-center gap-3 pb-4 border-b border-[var(--c-border)]">
          <span className="text-3xl flex-shrink-0">{c.emoji}</span>
          <div className="min-w-0">
            <p className="text-[10px] font-bold uppercase tracking-wider text-[var(--c-text4)]">{c.categoria}</p>
            <h2 className="text-lg font-bold text-[var(--c-text)] truncate">{c.titulo}</h2>
          </div>
        </div>
      )}

      <div>
        <p className={`${ETIQUETA_SECCION} text-sky-400`}>📖 Definición</p>
        <p className={`${TEXTO_CUERPO} text-[var(--c-text)]`}>{c.def}</p>
      </div>

      <Seccion label="Cómo se calcula" icon="🧮" color="text-violet-400" bg="bg-violet-500/5" border="border-violet-500/15" mono>{c.calculo}</Seccion>
      <Seccion label="Ejemplo real" icon="📌" color="text-emerald-400" bg="bg-emerald-500/5" border="border-emerald-500/15" destacado resaltarNumeros>{c.ejemplo}</Seccion>
      <Seccion label="Consejo práctico" icon="💡" color="text-amber-400" bg="bg-amber-500/5" border="border-amber-500/15">{c.consejo}</Seccion>
      <Seccion label="Error común" icon="⚠️" color="text-red-400" bg="bg-red-500/5" border="border-red-500/15" destacado>{c.error}</Seccion>
      <Seccion label="Impacto en tu negocio" icon="🎯" color="text-fuchsia-400" bg="bg-fuchsia-500/5" border="border-fuchsia-500/15">{c.impacto}</Seccion>

      {MODULO_RELACIONADO[c.titulo] && (
        <a href={MODULO_RELACIONADO[c.titulo].href}
          className="flex items-center justify-center gap-2 h-11 bg-sky-500 hover:bg-sky-400 text-white text-sm font-bold rounded-xl transition-all mt-2">
          Ir a {MODULO_RELACIONADO[c.titulo].label} →
        </a>
      )}

      {onIr && (anterior || siguiente) && (
        <div className="flex items-stretch gap-2 pt-3 mt-3 border-t border-[var(--c-border)]">
          <button type="button" disabled={!anterior} onClick={() => anterior && onIr(anterior.titulo)}
            className="flex-1 flex items-center gap-2 px-3 py-2.5 rounded-xl border border-[var(--c-border)] bg-[var(--c-card2)] text-left disabled:opacity-30 disabled:cursor-not-allowed hover:bg-[var(--c-hover)] transition-all min-w-0">
            <span className="text-[var(--c-text4)] text-xs flex-shrink-0">←</span>
            <span className="min-w-0">
              <span className="block text-[9px] font-semibold uppercase tracking-wider text-[var(--c-text4)]">Anterior</span>
              <span className="block text-xs font-semibold text-[var(--c-text2)] truncate">{anterior?.titulo ?? "—"}</span>
            </span>
          </button>
          <button type="button" disabled={!siguiente} onClick={() => siguiente && onIr(siguiente.titulo)}
            className="flex-1 flex items-center justify-end gap-2 px-3 py-2.5 rounded-xl border border-[var(--c-border)] bg-[var(--c-card2)] text-right disabled:opacity-30 disabled:cursor-not-allowed hover:bg-[var(--c-hover)] transition-all min-w-0">
            <span className="min-w-0">
              <span className="block text-[9px] font-semibold uppercase tracking-wider text-[var(--c-text4)]">Siguiente</span>
              <span className="block text-xs font-semibold text-[var(--c-text2)] truncate">{siguiente?.titulo ?? "—"}</span>
            </span>
            <span className="text-[var(--c-text4)] text-xs flex-shrink-0">→</span>
          </button>
        </div>
      )}
    </div>
  )
}

function TarjetaVideo({ video }: { video: VideoAprende }) {
  const [reproduciendo, setReproduciendo] = useState(false)

  return (
    <div className="bg-[var(--c-card)] border border-[var(--c-border)] rounded-2xl overflow-hidden">
      <div className="relative aspect-video bg-black">
        {reproduciendo ? (
          <iframe
            src={`https://www.youtube.com/embed/${video.youtubeId}?autoplay=1`}
            title={video.titulo}
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
            allowFullScreen
            className="absolute inset-0 w-full h-full"
          />
        ) : (
          <button type="button" onClick={() => setReproduciendo(true)}
            className="absolute inset-0 w-full h-full group"
            aria-label={`Reproducir: ${video.titulo}`}>
            <img src={`https://img.youtube.com/vi/${video.youtubeId}/hqdefault.jpg`} alt=""
              className="absolute inset-0 w-full h-full object-cover" />
            <div className="absolute inset-0 bg-black/20 group-hover:bg-black/35 transition-all flex items-center justify-center">
              <div className="w-14 h-14 rounded-full bg-sky-500 group-hover:bg-sky-400 flex items-center justify-center shadow-lg transition-all">
                <span className="text-white text-xl ml-1">▶</span>
              </div>
            </div>
          </button>
        )}
      </div>
      <div className="p-4">
        <p className="text-sm font-bold text-[var(--c-text)]">{video.titulo}</p>
        <p className="text-xs text-[var(--c-text3)] mt-1 leading-relaxed">{video.descripcion}</p>
      </div>
    </div>
  )
}

function agruparVideosPorCategoria(videos: readonly VideoAprende[]) {
  return CATEGORIAS_VIDEOS_APRENDE.map(categoria => ({
    categoria,
    items: videos.filter(v => v.categoria === categoria),
  })).filter(g => g.items.length > 0)
}

export function AprendeClient() {
  const [vista, setVista] = useState<"conceptos" | "videos">("conceptos")
  const [seleccionado, setSeleccionado] = useState<string>(CONCEPTOS_APRENDE[0].titulo)
  const indiceActivo = CONCEPTOS_APRENDE.findIndex(c => c.titulo === seleccionado)
  const conceptoActivo = CONCEPTOS_APRENDE[indiceActivo]
  const anterior = indiceActivo > 0 ? CONCEPTOS_APRENDE[indiceActivo - 1] : null
  const siguiente = indiceActivo < CONCEPTOS_APRENDE.length - 1 ? CONCEPTOS_APRENDE[indiceActivo + 1] : null
  const grupos = agruparPorCategoria(CONCEPTOS_APRENDE)
  const gruposVideos = agruparVideosPorCategoria(VIDEOS_APRENDE)

  return (
    <div className="space-y-6 animate-fade-up">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[var(--c-text)] tracking-tight">Centro de aprendizaje</h1>
          <p className="text-sm text-[var(--c-text3)] mt-0.5">Conceptos financieros explicados simple para emprendedores reales</p>
        </div>
        <div className="flex items-center gap-2 bg-sky-500/10 border border-sky-500/20 rounded-xl px-4 py-2.5">
          <span>{vista === "conceptos" ? "📚" : "🎬"}</span>
          <span className="text-xs font-semibold text-sky-400">
            {vista === "conceptos" ? `${CONCEPTOS_APRENDE.length} conceptos explicados` : `${VIDEOS_APRENDE.length} video${VIDEOS_APRENDE.length === 1 ? "" : "s"} tutorial${VIDEOS_APRENDE.length === 1 ? "" : "es"}`}
          </span>
        </div>
      </div>

      {/* Selector de pestaña */}
      <div className="flex gap-2">
        <button type="button" onClick={() => setVista("conceptos")}
          className={`px-4 py-2 rounded-xl text-sm font-semibold transition-all ${vista === "conceptos" ? "bg-sky-500 text-white" : "bg-[var(--c-card2)] text-[var(--c-text2)] hover:text-[var(--c-text)]"}`}>
          📚 Conceptos
        </button>
        <button type="button" onClick={() => setVista("videos")}
          className={`px-4 py-2 rounded-xl text-sm font-semibold transition-all ${vista === "videos" ? "bg-sky-500 text-white" : "bg-[var(--c-card2)] text-[var(--c-text2)] hover:text-[var(--c-text)]"}`}>
          🎬 Videos tutoriales
        </button>
      </div>

      {vista === "conceptos" && (
      <>
      {/* Intro card */}
      <div className="bg-gradient-to-r from-sky-500/10 to-violet-500/10 border border-sky-500/20 rounded-2xl p-5">
        <p className="text-sm font-semibold text-[var(--c-text)] mb-1">💡 ¿Por qué aprender finanzas?</p>
        <p className="text-sm text-[var(--c-text2)] leading-relaxed">
          No necesitas ser contador para entender tus números. Con conceptos simples puedes tomar mejores decisiones, evitar problemas y hacer crecer tu negocio.
        </p>
      </div>

      {/* ══════════════════════════════════════════
          DESKTOP (lg+): maestro-detalle — lista agrupada por capítulo a
          la izquierda, panel fijo a la derecha que cambia de contenido
          sin mover nada del layout ni obligar a scrollear la página.
      ══════════════════════════════════════════ */}
      <div className="hidden lg:grid grid-cols-[320px_1fr] gap-5 items-start">
        <div className="bg-[var(--c-card)] border border-[var(--c-border)] rounded-2xl overflow-hidden sticky top-4 max-h-[calc(100vh-160px)] overflow-y-auto">
          {grupos.map(g => (
            <div key={g.categoria}>
              <p className="text-xs font-bold uppercase tracking-wider text-[var(--c-text4)] px-4 pt-3.5 pb-1.5 bg-[var(--c-card2)]">{g.categoria}</p>
              {g.items.map(c => {
                const activo = c.titulo === seleccionado
                return (
                  <button key={c.titulo} onClick={() => setSeleccionado(c.titulo)}
                    className={`w-full flex items-center gap-3 px-4 py-3 text-left border-b border-[var(--c-border)] last:border-0 transition-all ${activo ? "bg-sky-500/10" : "hover:bg-[var(--c-hover)]"}`}>
                    <span className="text-lg flex-shrink-0">{c.emoji}</span>
                    <span className={`text-sm flex-1 min-w-0 truncate ${activo ? "font-bold text-sky-400" : "font-medium text-[var(--c-text2)]"}`}>{c.titulo}</span>
                    {activo && <span className="text-sky-400 text-xs flex-shrink-0">→</span>}
                  </button>
                )
              })}
            </div>
          ))}
        </div>

        <div className="bg-[var(--c-card)] border border-[var(--c-border)] rounded-2xl p-6">
          <PanelDetalle c={conceptoActivo} anterior={anterior} siguiente={siguiente} onIr={setSeleccionado} />
        </div>
      </div>

      {/* ══════════════════════════════════════════
          MOBILE/TABLET: acordeón agrupado por capítulo, mismo orden y
          mismos textos que la vista de escritorio.
      ══════════════════════════════════════════ */}
      <div className="lg:hidden space-y-5">
        {grupos.map(g => (
          <div key={g.categoria} className="space-y-3">
            <p className="text-xs font-bold uppercase tracking-wider text-[var(--c-text4)] px-1">{g.categoria}</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {g.items.map(c => (
                <details key={c.titulo} className="group bg-[var(--c-card)] border border-[var(--c-border)] rounded-2xl overflow-hidden">
                  <summary className="flex items-center gap-3 p-5 cursor-pointer list-none hover:bg-[var(--c-hover)] transition-all select-none">
                    <span className="text-2xl flex-shrink-0">{c.emoji}</span>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-bold text-[var(--c-text)]">{c.titulo}</p>
                      <p className="text-xs text-[var(--c-text3)] mt-0.5 line-clamp-1">{c.def}</p>
                    </div>
                    <span className="text-[var(--c-text4)] text-xs flex-shrink-0 group-open:rotate-180 transition-transform">▼</span>
                  </summary>
                  <div className="px-5 pb-5 border-t border-[var(--c-border)] pt-4">
                    <PanelDetalle c={c} mostrarHeader={false} />
                  </div>
                </details>
              ))}
            </div>
          </div>
        ))}
      </div>
      </>
      )}

      {vista === "videos" && (
        <div className="space-y-6">
          {gruposVideos.length === 0 ? (
            <div className="bg-[var(--c-card)] border border-[var(--c-border)] rounded-2xl p-8 text-center">
              <p className="text-sm text-[var(--c-text3)]">Todavía no hay videos tutoriales — vuelve pronto.</p>
            </div>
          ) : gruposVideos.map(g => (
            <div key={g.categoria} className="space-y-3">
              <p className="text-xs font-bold uppercase tracking-wider text-[var(--c-text4)] px-1">{g.categoria}</p>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {g.items.map(v => <TarjetaVideo key={v.youtubeId} video={v} />)}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
