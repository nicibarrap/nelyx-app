import type { Metadata } from "next"
import { CajaDemoClient } from "./caja-demo-client"
import { MARKETING_URL } from "../../constantes"

export const metadata: Metadata = {
  title: "Caja — Demo Nelyx",
  description: "Prueba gratis el cierre de caja de Nelyx: cuadratura automática por efectivo, tarjeta y transferencia.",
  alternates: { canonical: `${MARKETING_URL}/presentacion/demo/caja` },
}

export default function CajaDemoPage() {
  return <CajaDemoClient />
}
