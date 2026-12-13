import type { Metadata } from "next"
import Link from "next/link"
import QRCode from "qrcode"
import { PresentacionAdminClient } from "@/components/admin/presentacion-admin-client"

export const metadata: Metadata = { title: "QR y compartir — Admin" }

const URL_PRESENTACION = "https://app.nelyx.cl/presentacion"

export default async function PresentacionAdminPage() {
  const qrDataUrl = await QRCode.toDataURL(URL_PRESENTACION, {
    errorCorrectionLevel: "M",
    margin: 1,
    width: 480,
    color: { dark: "#0B1220", light: "#FFFFFF" },
  })

  return (
    <div className="max-w-xl mx-auto p-4 md:p-6 space-y-4 animate-fade-up">
      <div className="flex flex-col gap-3">
        <Link href="/dashboard/resumen" className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--c-text3)] hover:text-sky-400 transition-colors w-fit">
          ← Volver al Dashboard
        </Link>
        <div>
          <h1 className="text-2xl font-bold text-[var(--c-text)] tracking-tight">QR y compartir</h1>
          <p className="text-sm text-[var(--c-text3)] mt-0.5">Para mostrar en ferias y visitas a locales — solo visible para ti.</p>
        </div>
      </div>

      <PresentacionAdminClient qrDataUrl={qrDataUrl} />
    </div>
  )
}
