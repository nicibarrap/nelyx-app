import type { Metadata } from "next"
import { VentaDemoClient } from "./venta-demo-client"

export const metadata: Metadata = { title: "Venta — Demo Nelyx" }

export default function VentaDemoPage() {
  return <VentaDemoClient />
}
