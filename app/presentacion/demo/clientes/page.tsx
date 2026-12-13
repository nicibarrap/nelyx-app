import type { Metadata } from "next"
import { ClientesDemoClient } from "./clientes-demo-client"

export const metadata: Metadata = { title: "Clientes — Demo Nelyx" }

export default function ClientesDemoPage() {
  return <ClientesDemoClient />
}
