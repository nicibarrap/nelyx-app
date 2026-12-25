"use client"
import { useState } from "react"
import Link from "next/link"
import { VistaPreviaResumen } from "./vista-previa-resumen"
import { VistaPreviaVenta, VistaPreviaCaja, VistaPreviaProductos, VistaPreviaClientes } from "./vista-previa-tabs"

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

// Una vista previa real por pestaña (mismos datos de ejemplo que la demo
// navegable, ver vista-previa-tabs.tsx) — antes solo "Resumen" tenía una,
// y las otras 4 pestañas caían a una columna de texto sola, lo que hacía
// que el cambio entre pestañas se sintiera como un salto brusco de un
// layout rico a uno vacío.
const PREVIEWS: Record<string, React.ReactNode> = {
  resumen: <VistaPreviaResumen compact />,
  venta: <VistaPreviaVenta />,
  caja: <VistaPreviaCaja />,
  productos: <VistaPreviaProductos />,
  clientes: <VistaPreviaClientes />,
}

export function VistaFunciones() {
  const [activa, setActiva] = useState(FUNCIONES[0].id)
  const [visible, setVisible] = useState(true)
  const funcion = FUNCIONES.find((f) => f.id === activa) ?? FUNCIONES[0]

  // Fade cruzado en vez de reemplazo instantáneo: al elegir otra pestaña se
  // atenúa el contenido actual y, cuando termina esa transición, recién se
  // cambia el contenido y se vuelve a mostrar — evita el "salto feo" de
  // pasar de un layout a otro de golpe.
  function elegir(id: string) {
    if (id === activa) return
    setVisible(false)
    setTimeout(() => {
      setActiva(id)
      setVisible(true)
    }, 150)
  }

  return (
    // Franja de ancho completo (se escapa del max-w del <main> con el truco
    // margin-inline + 100vw) con un tinte apenas distinto al resto — para
    // que al bajar se note un cambio de "capítulo" entre Hero, Cómo funciona,
    // Beneficios y FAQ, en vez de un mismo fondo oscuro sin cortes.
    <section
      id="funciones"
      className="scroll-mt-24 mt-16 py-16 px-5"
      style={{ width: "100vw", marginInline: "calc(50% - 50vw)", background: "rgba(255,255,255,0.025)", borderTop: "1px solid rgba(255,255,255,0.07)", borderBottom: "1px solid rgba(255,255,255,0.07)" }}
    >
      <div className="max-w-5xl mx-auto">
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
              onClick={() => elegir(f.id)}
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

      {/* Mismo grid de 2 columnas para las 5 pestañas (antes solo "Resumen"
          tenía vista previa y el resto caía a una columna de texto sola) —
          lg:grid-cols-[1fr_2fr] porque la vista de Resumen necesita más
          ancho para que sus tarjetas de KPI no corten sus montos, y el
          resto de vistas previas comparte esa misma proporción por
          consistencia. Fade cruzado (ver función `elegir`) en vez de
          reemplazo instantáneo al cambiar de pestaña. */}
      <div
        className="grid grid-cols-1 lg:grid-cols-[1fr_2fr] gap-6 mt-8 items-center transition-opacity duration-150"
        style={{ opacity: visible ? 1 : 0 }}
      >
        <ContenidoFuncion funcion={funcion} />
        <div>{PREVIEWS[funcion.id]}</div>
      </div>
      </div>
    </section>
  )
}

function ContenidoFuncion({ funcion }: { funcion: (typeof FUNCIONES)[number] }) {
  return (
    <div>
      <h3 className="font-display text-lg font-bold text-white">{funcion.titulo}</h3>
      <p className="text-sm mt-2" style={{ color: "#94A3B8" }}>{funcion.texto}</p>
      <ul className="mt-4 space-y-2">
        {funcion.bullets.map((b) => (
          <li key={b} className="flex items-center gap-2 text-sm" style={{ color: "#CBD5E1" }}>
            <span style={{ color: "#38BDF8" }}>✓</span>{b}
          </li>
        ))}
      </ul>
      <Link href={funcion.href} className="inline-flex items-center gap-1.5 mt-5 text-sm font-semibold" style={{ color: "#38BDF8" }}>
        Probar esta sección en la demo →
      </Link>
    </div>
  )
}
