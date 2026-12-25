import type { Metadata } from "next"
import { VentaDemoClient } from "./venta-demo-client"
import { MARKETING_URL } from "../../constantes"

export const metadata: Metadata = {
  title: "Venta — Demo Nelyx",
  description: "Prueba gratis el registro de ventas de Nelyx: métodos de pago mixtos y descuento de stock automático.",
  alternates: { canonical: `${MARKETING_URL}/presentacion/demo/venta` },
}

export default function VentaDemoPage() {
  return <VentaDemoClient />
}
