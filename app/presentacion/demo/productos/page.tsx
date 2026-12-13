import type { Metadata } from "next"
import { ProductosDemoClient } from "./productos-demo-client"

export const metadata: Metadata = { title: "Productos — Demo Nelyx" }

export default function ProductosDemoPage() {
  return <ProductosDemoClient />
}
