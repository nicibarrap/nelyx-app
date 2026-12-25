import type { Metadata } from "next"
import { NEGOCIO_DEMO } from "../datos-demo"
import { VistaPreviaResumen } from "../../vista-previa-resumen"
import { MARKETING_URL } from "../../constantes"

export const metadata: Metadata = {
  title: "Resumen — Demo Nelyx",
  description: "Prueba gratis el resumen financiero de Nelyx: ventas, gastos y utilidad del mes, con datos de ejemplo.",
  alternates: { canonical: `${MARKETING_URL}/presentacion/demo/resumen` },
}

export default function ResumenDemoPage() {
  return (
    <div className="max-w-3xl mx-auto space-y-5">
      <div>
        <h1 className="text-xl font-bold" style={{ color: "var(--c-text)" }}>Hola, {NEGOCIO_DEMO} 👋</h1>
        <p className="text-sm" style={{ color: "var(--c-text3)" }}>Así se ve tu negocio en Nelyx, al instante.</p>
      </div>

      <VistaPreviaResumen />

      <p className="text-xs text-center" style={{ color: "var(--c-text4)" }}>
        Esta pantalla usa datos de ejemplo. Explora Venta, Caja, Productos y Clientes en el menú.
      </p>
    </div>
  )
}
