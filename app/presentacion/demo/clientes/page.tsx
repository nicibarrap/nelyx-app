import type { Metadata } from "next"
import { ClientesDemoClient } from "./clientes-demo-client"
import { MARKETING_URL } from "../../constantes"

export const metadata: Metadata = {
  title: "Clientes — Demo Nelyx",
  description: "Prueba gratis la cobranza de Nelyx: deudas por cliente, recordatorios automáticos e historial de pagos.",
  alternates: { canonical: `${MARKETING_URL}/presentacion/demo/clientes` },
}

export default function ClientesDemoPage() {
  return <ClientesDemoClient />
}
