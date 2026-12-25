"use client"
import { useState } from "react"
import Link from "next/link"
import { VistaPreviaResumen } from "./vista-previa-resumen"

// Mismos módulos y rutas que la demo navegable (ver app/presentacion/demo/layout.tsx)
// — cada pestaña lleva a la sección real de la demo, no a una maqueta estática,
// así quien la mira puede tocarla de verdad en vez de confiar en una captura.
export const FUNCIONES = [
  {
    id: "resumen",
    icon: "◈",
    label: "Resumen",
    href: "/presentacion/demo/resumen",
    titulo: "Todo tu negocio, de un vistazo",
    texto: "Ventas y gastos del mes, utilidad neta, qué productos se venden más y cuándo vendes más — sin armar una planilla.",
    bullets: ["Ventas vs. gastos del mes", "Productos más vendidos", "Calendario de vencimientos"],
  },
  {
    id: "venta",
    icon: "🛒",
    label: "Venta",
    href: "/presentacion/demo/venta",
    titulo: "Cobra en segundos, desde el celular o el mostrador",
    texto: "Registra la venta, elige el método de pago y el stock se descuenta solo — sin planillas ni doble registro.",
    bullets: ["Métodos de pago mixtos", "Descuento de stock automático", "Funciona desde el celular"],
  },
  {
    id: "caja",
    icon: "▤",
    label: "Caja",
    href: "/presentacion/demo/caja",
    titulo: "Abre y cierra caja sin cuadrar a mano",
    texto: "La cuadratura por efectivo, tarjeta y transferencia se calcula sola al cerrar el turno.",
    bullets: ["Cuadratura automática", "Historial de aperturas y cierres", "Alerta si no cuadra"],
  },
  {
    id: "productos",
    icon: "▣",
    label: "Productos",
    href: "/presentacion/demo/productos",
    titulo: "Tu stock, siempre al día",
    texto: "Costo y margen por producto, alertas de stock bajo y carga de códigos de barra con la cámara del celular.",
    bullets: ["Alertas de stock bajo", "Costo y margen real (FIFO)", "Código de barras con la cámara"],
  },
  {
    id: "clientes",
    icon: "◉",
    label: "Clientes",
    href: "/presentacion/demo/clientes",
    titulo: "Cobranza y deudas sin planillas",
    texto: "Lleva el registro de lo que te deben, con recordatorios automáticos y el historial de pagos de cada cliente.",
    bullets: ["Deudas por cliente", "Recordatorios automáticos", "Historial de pagos"],
  },
]

export function VistaFunciones() {
  const [activa, setActiva] = useState(FUNCIONES[0].id)
  const funcion = FUNCIONES.find((f) => f.id === activa) ?? FUNCIONES[0]

  return (
    <section id="funciones" className="w-full max-w-5xl mt-16 scroll-mt-24">
      <p className="text-xs font-semibold tracking-wider text-center" style={{ color: "#38BDF8" }}>CÓMO FUNCIONA</p>
      <h2 className="font-display text-2xl sm:text-3xl font-bold text-white text-center mt-2">Un módulo para cada parte de tu negocio</h2>
      <p className="text-sm text-center mt-2 max-w-md mx-auto" style={{ color: "#94A3B8" }}>
        Elige uno y pruébalo en la demo.
      </p>

      {/* overflow-x-auto en vez de flex-wrap: con 5 pestañas, envolver dejaba
          "Clientes" huérfana en su propia línea en celular angosto — scroll
          horizontal es el patrón más robusto para una barra de pestañas que
          no entra, sin depender de cuántas haya ni cuán largo sea cada label. */}
      <div className="mt-8 border-b overflow-x-auto" style={{ borderColor: "rgba(255,255,255,0.1)" }}>
        <div className="flex items-center gap-5 sm:gap-8 w-max mx-auto px-1">
          {FUNCIONES.map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setActiva(f.id)}
              className="flex items-center gap-1.5 pb-3 text-xs sm:text-sm font-medium border-b-2 -mb-px transition-colors whitespace-nowrap"
              style={
                f.id === activa
                  ? { borderColor: "#38BDF8", color: "#38BDF8" }
                  : { borderColor: "transparent", color: "#94A3B8" }
              }
            >
              <span>{f.icon}</span>{f.label}
            </button>
          ))}
        </div>
      </div>

      {funcion.id === "resumen" ? (
        /* lg:grid-cols-[1fr_2fr]: la vista del Resumen necesita más ancho
           para que sus tarjetas de KPI no corten sus montos. */
        <div className="grid grid-cols-1 lg:grid-cols-[1fr_2fr] gap-6 mt-8 items-center">
          <ContenidoFuncion funcion={funcion} />
          <div>
            <VistaPreviaResumen compact />
          </div>
        </div>
      ) : (
        /* Las demás secciones no tienen (todavía) una maqueta propia —
           en vez de una caja vacía con un ícono, una sola columna centrada
           con el botón hacia la demo como acción principal. */
        <div className="max-w-md mx-auto mt-8 text-center">
          <ContenidoFuncion funcion={funcion} centrado />
        </div>
      )}
    </section>
  )
}

function ContenidoFuncion({ funcion, centrado = false }: { funcion: (typeof FUNCIONES)[number]; centrado?: boolean }) {
  return (
    <div className={centrado ? "flex flex-col items-center" : undefined}>
      <h3 className="font-display text-lg font-bold text-white">{funcion.titulo}</h3>
      <p className="text-sm mt-2" style={{ color: "#94A3B8" }}>{funcion.texto}</p>
      <ul className={`mt-4 space-y-2 ${centrado ? "inline-block text-left" : ""}`}>
        {funcion.bullets.map((b) => (
          <li key={b} className="flex items-center gap-2 text-sm" style={{ color: "#CBD5E1" }}>
            <span style={{ color: "#38BDF8" }}>✓</span>{b}
          </li>
        ))}
      </ul>
      <Link
        href={funcion.href}
        className={
          centrado
            ? "inline-flex items-center justify-center gap-2 mt-6 px-5 py-3 rounded-xl text-sm font-semibold text-white border transition-transform active:scale-[0.98]"
            : "inline-flex items-center gap-1.5 mt-5 text-sm font-semibold"
        }
        style={
          centrado
            ? { borderColor: "rgba(56,189,248,0.4)", background: "rgba(56,189,248,0.1)", color: "#38BDF8" }
            : { color: "#38BDF8" }
        }
      >
        Probar esta sección en la demo →
      </Link>
    </div>
  )
}
