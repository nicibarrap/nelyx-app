import type { Metadata } from "next"
import { CajaDemoClient } from "./caja-demo-client"

export const metadata: Metadata = { title: "Caja — Demo Nelyx" }

export default function CajaDemoPage() {
  return <CajaDemoClient />
}
