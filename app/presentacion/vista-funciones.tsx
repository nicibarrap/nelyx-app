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

const UMBRAL_SWIPE_PX = 50

export function VistaFunciones() {
  const [activaIdx, setActivaIdx] = useState(0)
  const funcion = FUNCIONES[activaIdx]
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([])
  const touchStartX = useRef<number | null>(null)
  const touchStartY = useRef<number | null>(null)

  // Centra la pestaña activa en el scroll horizontal del selector en celular
  // (con 5 pestañas no todas caben a la vez en una pantalla angosta).
  useEffect(() => {
    tabRefs.current[activaIdx]?.scrollIntoView({ behavior: "smooth", inline: "center", block: "nearest" })
  }, [activaIdx])

  function onTouchStart(e: React.TouchEvent) {
    touchStartX.current = e.touches[0].clientX
    touchStartY.current = e.touches[0].clientY
  }

  // Umbral de 50px y solo cuando el gesto es más horizontal que vertical —
  // así un scroll vertical normal de la página (el caso común) no se
  // interpreta nunca como un swipe de pestaña.
  function onTouchEnd(e: React.TouchEvent) {
    if (touchStartX.current == null || touchStartY.current == null) return
    const deltaX = e.changedTouches[0].clientX - touchStartX.current
    const deltaY = e.changedTouches[0].clientY - touchStartY.current
    touchStartX.current = null
    touchStartY.current = null
    if (Math.abs(deltaX) < UMBRAL_SWIPE_PX || Math.abs(deltaX) < Math.abs(deltaY)) return
    if (deltaX < 0) setActivaIdx((i) => Math.min(i + 1, FUNCIONES.length - 1))
    else setActivaIdx((i) => Math.max(i - 1, 0))
  }

  return (
    // Franja de ancho completo (se escapa del max-w del <main> con el truco
    // margin-inline + 100vw, mismo patrón que el resto de secciones de la
    // landing) con fondo claro — ver nota de arriba sobre el contraste
    // deliberado contra el Hero oscuro.
    <section
      id="funciones"
      className="scroll-mt-24 py-20 md:py-24 px-5"
      style={{ width: "100vw", marginInline: "calc(50% - 50vw)", background: "#F8FAFC" }}
    >
      <div className="max-w-5xl mx-auto">
        <p className="text-xs font-semibold tracking-wider text-center uppercase text-blue-600">Cómo funciona</p>
        <h2 className="font-display text-2xl sm:text-3xl font-bold text-center mt-2 text-[#0F172A]">Un módulo para cada parte de tu negocio</h2>
        <p className="text-sm text-center mt-2 text-[#475569]">Elige uno y pruébalo en la demo.</p>

        {/* Selector de módulos — píldora centrada, scroll horizontal suave
            en celular (no flex-wrap: con 5 pestañas envolver deja alguna
            huérfana en su propia línea en pantallas angostas). */}
        <div className="mt-8 flex justify-center">
          <div className="flex items-center gap-1 bg-[#E2E8F0]/70 p-1.5 rounded-full overflow-x-auto no-scrollbar max-w-full">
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

        {/* Layout de 2 columnas en desktop (40% texto / 60% tarjeta),
            centradas verticalmente. En celular, el gesto horizontal avanza
            o retrocede entre pestañas sin bloquear el scroll vertical
            normal de la página (ver onTouchEnd). */}
        <div
          className="grid grid-cols-1 lg:grid-cols-[2fr_3fr] gap-8 lg:gap-10 mt-10 items-center"
          onTouchStart={onTouchStart}
          onTouchEnd={onTouchEnd}
        >
          <ContenidoFuncion funcion={funcion} />
          <div>{TARJETAS[funcion.id]}</div>
        </div>

        {/* Puntos de progreso — solo en celular, para que se note que se
            puede deslizar (el selector de arriba ya cumple esa función en
            desktop con el mouse). */}
        <div className="flex sm:hidden justify-center gap-1.5 mt-5">
          {FUNCIONES.map((f, idx) => (
            <span key={f.id} className={`w-1.5 h-1.5 rounded-full transition-colors ${idx === activaIdx ? "bg-blue-600" : "bg-[#CBD5E1]"}`} />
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
      <h3 className="font-display text-xl font-bold text-[#0F172A]">{funcion.titulo}</h3>
      <p className="text-sm mt-3 text-[#475569]">{funcion.texto}</p>
      <ul className="mt-4 space-y-2.5">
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
