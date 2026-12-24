"use client"
import { useState } from "react"
import Link from "next/link"
import { VistaPreviaResumen } from "./vista-previa-resumen"

// Mismos módulos y rutas que la demo navegable (ver app/presentacion/demo/layout.tsx)
// — cada pestaña lleva a la sección real de la demo, no a una maqueta estática,
// así quien la mira puede tocarla de verdad en vez de confiar en una captura.
const FUNCIONES = [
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
    <section className="w-full max-w-5xl mt-16">
      <h2 className="text-xl sm:text-2xl font-bold text-white text-center">Cómo funciona Nelyx</h2>
      <p className="text-sm text-center mt-2 max-w-md mx-auto" style={{ color: "#94A3B8" }}>
        Un módulo para cada parte del negocio. Elige uno y pruébalo en la demo.
      </p>

      <div className="flex flex-wrap items-center justify-center gap-2 mt-6">
        {FUNCIONES.map((f) => (
          <button
            key={f.id}
            type="button"
            onClick={() => setActiva(f.id)}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs sm:text-sm font-medium border transition-colors"
            style={
              f.id === activa
                ? { background: "rgba(56,189,248,0.15)", borderColor: "rgba(56,189,248,0.5)", color: "#38BDF8" }
                : { background: "rgba(255,255,255,0.04)", borderColor: "rgba(255,255,255,0.1)", color: "#94A3B8" }
            }
          >
            <span>{f.icon}</span>{f.label}
          </button>
        ))}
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
      <h3 className="text-lg font-bold text-white">{funcion.titulo}</h3>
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
