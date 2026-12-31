"use client"
import { useEffect, useRef, useState } from "react"
import Link from "next/link"
import { BarChart3, ShoppingCart, Landmark, Package, Users, Check } from "lucide-react"
import { TarjetaResumen, TarjetaVenta, TarjetaCaja, TarjetaProductos, TarjetaClientes } from "./como-funciona-cards"

// Mismos módulos y rutas que la demo navegable (ver app/presentacion/demo/layout.tsx)
// — cada pestaña lleva a la sección real de la demo, no a una maqueta estática,
// así quien la mira puede tocarla de verdad en vez de confiar en una captura.
//
// Fondo claro a propósito (único punto de la landing que rompe el tema oscuro
// de NELYX, ver globals.css): contraste deliberado contra el Hero oscuro,
// pedido explícitamente para esta sección — no es un error de tema.
export const FUNCIONES = [
  {
    id: "resumen",
    icon: BarChart3,
    label: "Resumen",
    href: "/presentacion/demo/resumen",
    titulo: "Todo tu negocio, de un vistazo",
    texto: "Monitorea tus ventas y gastos diarios, controla tu margen neto y mantén el flujo de caja ordenado, sin planillas ni procesos complicados.",
    bullets: ["Ventas vs. gastos al instante", "Productos más vendidos del día", "Calendario de vencimientos y pagos"],
  },
  {
    id: "venta",
    icon: ShoppingCart,
    label: "Venta",
    href: "/presentacion/demo/venta",
    titulo: "Cobra en segundos, desde el celular o el mostrador",
    texto: "Registra la venta, elige el método de pago y el stock se descuenta solo — sin planillas ni doble registro.",
    bullets: ["Métodos de pago mixtos", "Descuento de stock automático", "Funciona desde el celular"],
  },
  {
    id: "caja",
    icon: Landmark,
    label: "Caja",
    href: "/presentacion/demo/caja",
    titulo: "Abre y cierra caja sin cuadrar a mano",
    texto: "La cuadratura por efectivo, tarjeta y transferencia se calcula sola al cerrar el turno.",
    bullets: ["Cuadratura automática", "Historial de aperturas y cierres", "Alerta si no cuadra"],
  },
  {
    id: "productos",
    icon: Package,
    label: "Productos",
    href: "/presentacion/demo/productos",
    titulo: "Tu stock, siempre al día",
    texto: "Costo y margen por producto, alertas de stock bajo y carga de códigos de barra con la cámara del celular.",
    bullets: ["Alertas de stock bajo", "Costo y margen real (FIFO)", "Código de barras con la cámara"],
  },
  {
    id: "clientes",
    icon: Users,
    label: "Clientes",
    href: "/presentacion/demo/clientes",
    titulo: "Cobranza y deudas sin planillas",
    texto: "Lleva el registro de lo que te deben, con recordatorios automáticos y el historial de pagos de cada cliente.",
    bullets: ["Deudas por cliente", "Recordatorios automáticos", "Historial de pagos"],
  },
] as const

// Tarjeta de demo por pestaña (fondo claro, ver como-funciona-cards.tsx) —
// altura uniforme (min-h-[380px] en CardShell) para que el cambio de
// pestaña nunca salte de layout.
const TARJETAS: Record<string, React.ReactNode> = {
  resumen: <TarjetaResumen />,
  venta: <TarjetaVenta />,
  caja: <TarjetaCaja />,
  productos: <TarjetaProductos />,
  clientes: <TarjetaClientes />,
}

export function VistaFunciones() {
  const [activaIdx, setActivaIdx] = useState(0)
  const funcion = FUNCIONES[activaIdx]
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([])
  const selectorRef = useRef<HTMLDivElement>(null)
  const scrollerRef = useRef<HTMLDivElement>(null)
  // true mientras el carrusel de celular se mueve por un scrollTo nuestro
  // (click en pestaña o punto), no por el dedo del usuario — evita que
  // onScroll lo tome como un gesto propio y le compita el destino.
  const scrolleandoProgramaticamente = useRef(false)

  // Centra la pestaña activa en el scroll horizontal del selector (con 5
  // pestañas no todas caben a la vez en una pantalla angosta) y mueve el
  // carrusel de celular al slide correspondiente cuando activaIdx cambia
  // por click en una pestaña o un punto de progreso (el gesto táctil del
  // usuario ya mueve el carrusel solo, ver onScroll más abajo).
  useEffect(() => {
    // Antes: tabRefs.current[activaIdx]?.scrollIntoView({ inline: "center" }).
    // scrollIntoView puede escalar a ancestros fuera del selector si lo
    // considera necesario para centrar el botón — en esta página eso movía
    // de rebote el contenedor raíz (que arrastra un overflow horizontal
    // latente de ~50px, normalmente invisible porque nada más lo scrollea),
    // dejando un hueco visible a la derecha al llegar a "Clientes" (la
    // pestaña más a la derecha). Acá se calcula a mano y se mueve solo el
    // scroll del selector de pestañas, nunca nada fuera de él.
    const tab = tabRefs.current[activaIdx]
    const selector = selectorRef.current
    if (tab && selector) {
      const tabRect = tab.getBoundingClientRect()
      const selectorRect = selector.getBoundingClientRect()
      const centroTab = tabRect.left - selectorRect.left + selector.scrollLeft + tabRect.width / 2
      const left = centroTab - selector.clientWidth / 2
      selector.scrollTo({ left, behavior: "smooth" })
    }

    const el = scrollerRef.current
    if (!el || el.clientWidth === 0) return
    const left = activaIdx * el.clientWidth
    if (Math.abs(el.scrollLeft - left) < 2) return
    scrolleandoProgramaticamente.current = true
    el.scrollTo({ left, behavior: "smooth" })
    const timeout = setTimeout(() => { scrolleandoProgramaticamente.current = false }, 500)
    return () => clearTimeout(timeout)
  }, [activaIdx])

  // Scroll horizontal nativo con snap (ver carrusel más abajo) en vez de un
  // swipe calculado a mano por umbral: el navegador maneja el arrastre, la
  // inercia y el ajuste al slide más cercano, así el contenido sigue el
  // dedo en tiempo real en vez de recién saltar al soltar sin feedback
  // visual durante el gesto. Acá solo se sincroniza activaIdx (y con él, la
  // pestaña activa y los puntos) con la posición real de scroll.
  function onScroll() {
    if (scrolleandoProgramaticamente.current) return
    const el = scrollerRef.current
    if (!el || el.clientWidth === 0) return
    const idx = Math.round(el.scrollLeft / el.clientWidth)
    const clamped = Math.min(Math.max(idx, 0), FUNCIONES.length - 1)
    setActivaIdx((prev) => (prev === clamped ? prev : clamped))
  }

  return (
    // Franja de ancho completo (se escapa del max-w del <main> con el truco
    // margin-inline + 100vw, mismo patrón que el resto de secciones de la
    // landing) con fondo claro — ver nota de arriba sobre el contraste
    // deliberado contra el Hero oscuro.
    <section
      id="funciones"
      // pt más grande que pb a propósito (antes eran iguales, py-20/py-24):
      // con solo 80px la franja oscura de "confianza rápida" de arriba y el
      // encabezado de acá se sentían pegados en celular — se ve el final de
      // esas tarjetas y el inicio de esta sección casi en el mismo pantallazo.
      className="scroll-mt-24 pt-28 pb-20 md:pt-32 md:pb-24 px-5"
      style={{ width: "100vw", marginInline: "calc(50% - 50vw)", background: "#F8FAFC" }}
    >
      <div className="max-w-5xl mx-auto">
        <p className="text-xs font-semibold tracking-wider text-center uppercase text-blue-600">Cómo funciona</p>
        <h2 className="font-heading text-2xl sm:text-3xl font-bold text-center mt-2 text-[#0F172A]">Un módulo para cada parte de tu negocio</h2>
        <p className="text-sm text-center mt-2 text-[#475569]">Elige uno y pruébalo en la demo.</p>

        {/* Selector de módulos — píldora centrada, scroll horizontal suave
            en celular (no flex-wrap: con 5 pestañas envolver deja alguna
            huérfana en su propia línea en pantallas angostas). */}
        <div className="mt-8 flex justify-center">
          <div ref={selectorRef} className="flex items-center gap-1 bg-[#E2E8F0]/70 p-1.5 rounded-full overflow-x-auto no-scrollbar max-w-full">
            {FUNCIONES.map((f, idx) => {
              const Icon = f.icon
              const activa = idx === activaIdx
              return (
                <button
                  key={f.id}
                  ref={(el) => { tabRefs.current[idx] = el }}
                  type="button"
                  onClick={() => setActivaIdx(idx)}
                  className={`flex items-center gap-1.5 px-4 py-2 rounded-full text-sm font-medium whitespace-nowrap transition-colors shrink-0 ${
                    activa ? "bg-white shadow-sm text-blue-600" : "text-[#475569] hover:text-[#0F172A]"
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  {f.label}
                </button>
              )
            })}
          </div>
        </div>

        {/* Desktop (lg+): grid de 2 columnas (40% texto / 60% tarjeta), el
            contenido cambia por click sin scroll real. */}
        <div className="hidden lg:grid lg:grid-cols-[2fr_3fr] gap-10 mt-10 items-center">
          <ContenidoFuncion funcion={funcion} />
          <div>{TARJETAS[funcion.id]}</div>
        </div>

        {/* Celular/tablet (debajo de lg): carrusel con scroll-snap nativo —
            cada pestaña es un slide de ancho completo; arrastrar, la
            inercia y el ajuste al slide más cercano los maneja el
            navegador (como un carrusel nativo), no un cálculo de umbral a
            mano. overscroll-x-contain: sin esto, al llegar al último slide
            (Clientes) y seguir arrastrando, el navegador encadena ese
            "rebote" al padre (toda la franja full-bleed de 100vw, con
            fondo oscuro del Hero detrás vía el truco de margin negativo) y
            se asoma un hueco oscuro por el borde — contain lo frena acá, en
            el borde del carrusel, en vez de dejarlo seguir de largo. */}
        <div
          ref={scrollerRef}
          onScroll={onScroll}
          className="flex lg:hidden overflow-x-auto overscroll-x-contain snap-x snap-mandatory no-scrollbar scroll-smooth mt-10"
        >
          {FUNCIONES.map((f) => (
            // scroll-snap-stop:always — un flick rápido siempre frena en el
            // slide siguiente, nunca salta dos de una vez; se siente más
            // predecible al deslizar (pedido explícito de "mejorar la
            // fluidez" del carrusel).
            <div key={f.id} className="shrink-0 w-full snap-center [scroll-snap-stop:always]">
              <ContenidoFuncion funcion={f} />
              <div className="mt-6">{TARJETAS[f.id]}</div>
            </div>
          ))}
        </div>

        {/* Puntos de progreso — solo debajo de lg (donde está el
            carrusel), clicables para saltar directo a un slide igual que
            tocando su pestaña. */}
        <div className="flex lg:hidden justify-center mt-5">
          {FUNCIONES.map((f, idx) => (
            // El punto visual sigue midiendo 6px (w-1.5 h-1.5), pero el
            // <button> que lo envuelve mide 24x24 — el mínimo de WCAG 2.5.8
            // para el área táctil, que Lighthouse marcó como insuficiente
            // cuando el botón y el punto eran del mismo tamaño.
            <button
              key={f.id}
              type="button"
              aria-label={`Ir a ${f.label}`}
              onClick={() => setActivaIdx(idx)}
              className="w-6 h-6 shrink-0 flex items-center justify-center"
            >
              <span className={`block w-1.5 h-1.5 rounded-full transition-colors ${idx === activaIdx ? "bg-blue-600" : "bg-[#CBD5E1]"}`} />
            </button>
          ))}
        </div>

        {/* Franja inferior de métricas — banner oscuro, único quiebre de
            vuelta al tema oscuro dentro de esta sección clara. */}
        <div className="bg-[#0B1120] text-white rounded-2xl p-8 mt-14 grid grid-cols-1 md:grid-cols-3 gap-6 text-center">
          <div>
            <p className="text-3xl font-bold">15 min</p>
            <p className="text-sm text-[#94A3B8] mt-1">para tener tu cuenta lista y empezar a vender</p>
          </div>
          <div>
            <p className="text-3xl font-bold">$0</p>
            <p className="text-sm text-[#94A3B8] mt-1">el primer mes, sin tarjeta ni contrato</p>
          </div>
          <div>
            <p className="text-3xl font-bold">100%</p>
            <p className="text-sm text-[#94A3B8] mt-1">en la nube, nada que instalar ni equipo especial</p>
          </div>
        </div>
      </div>
    </section>
  )
}

function ContenidoFuncion({ funcion }: { funcion: (typeof FUNCIONES)[number] }) {
  return (
    <div>
      {/* min-h fijo solo en celular (reseteado a 0 en lg): el título ocupa 1
          o 2 líneas y el texto 2 o 3 según la pestaña, así que sin esto el
          link "Probar esta sección" y la tarjeta de abajo arrancaban hasta
          8px más abajo en Venta/Caja que en el resto — pedido explícito del
          usuario, que lo notó al deslizar entre pestañas. 112px cubre el
          combo más alto (título 2 líneas + texto 2 líneas) medido con
          Playwright, con un margen chico de sobra. En escritorio no hace
          falta: cada pestaña reemplaza el contenido sin scroll ni carrusel. */}
      <div className="min-h-[112px] lg:min-h-0">
        <h3 className="font-heading text-xl font-bold text-[#0F172A]">{funcion.titulo}</h3>
        <p className="text-sm mt-3 text-[#475569]">{funcion.texto}</p>
      </div>
      {/* Oculto debajo de lg (pedido explícito): en celular, el carrusel ya
          necesita scroll vertical para ver la tarjeta completa de cada
          pestaña — estos bullets repiten en otras palabras lo que el texto
          de arriba ya dice, así que solo suman en la versión de escritorio,
          donde el contenido no se desplaza y sobra el espacio. */}
      <ul className="hidden lg:block mt-4 space-y-2.5">
        {funcion.bullets.map((b) => (
          <li key={b} className="flex items-center gap-2 text-sm text-[#334155]">
            <Check className="w-4 h-4 text-blue-600 shrink-0" />
            {b}
          </li>
        ))}
      </ul>
      <Link href={funcion.href} className="inline-flex items-center gap-1.5 mt-5 text-sm font-semibold text-blue-600">
        Probar esta sección en la demo →
      </Link>
    </div>
  )
}
