import type { Metadata } from "next"
import { ProductosDemoClient } from "./productos-demo-client"
import { MARKETING_URL } from "../../constantes"

export const metadata: Metadata = {
  title: "Productos — Demo Nelyx",
  description: "Prueba gratis el control de stock de Nelyx: costo y margen por producto, alertas de stock bajo y código de barras.",
  alternates: { canonical: `${MARKETING_URL}/presentacion/demo/productos` },
}

export default function ProductosDemoPage() {
  return <ProductosDemoClient />
}
