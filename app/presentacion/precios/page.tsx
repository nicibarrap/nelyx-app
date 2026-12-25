import type { Metadata } from "next"
import { FondoAnimado } from "../fondo-animado"
import { linkWhatsApp, MARKETING_URL } from "../constantes"
import { TEMA_OSCURO_FORZADO } from "../tema-oscuro-forzado"
import { NavLanding, FooterLanding } from "../nav-footer-landing"
import { FaqLanding } from "../faq-landing"

const TITULO_SEO = "Precios — sistema de ventas, caja y stock para pymes en Chile"
const DESCRIPCION =
  "Primer mes gratis, sin tarjeta. Después, un plan mensual simple y sin letra chica — escríbenos por WhatsApp y te contamos el valor exacto para tu negocio."

export const metadata: Metadata = {
  title: TITULO_SEO,
  description: DESCRIPCION,
  alternates: { canonical: `${MARKETING_URL}/presentacion/precios` },
  openGraph: {
    title: TITULO_SEO,
    description: DESCRIPCION,
    url: `${MARKETING_URL}/presentacion/precios`,
    siteName: "Nelyx",
    locale: "es_CL",
    type: "website",
    images: [{ url: "/nelyx-logo-full.png", width: 1024, height: 1024, alt: "Nelyx" }],
  },
  twitter: {
    card: "summary",
    title: TITULO_SEO,
    description: DESCRIPCION,
    images: ["/nelyx-logo-full.png"],
  },
}

// Nada de un monto en pesos acá a propósito: el valor del plan mensual
// todavía no está confirmado (ver conversación del rediseño) — en vez de
// inventar una cifra, la página explica qué incluye y funnelea a WhatsApp
// para el valor exacto, igual que ya hace el FAQ de la landing principal.
const INCLUIDO = [
  "Ventas y cuadratura de caja automática",
  "Stock con alertas de bajo stock y código de barras con la cámara",
  "Cobranza con recordatorios automáticos",
  "Reportes y resumen del negocio al día",
  "Empleados con acceso por PIN y permisos por módulo",
  "Soporte por WhatsApp o desde la app",
]

export default function PaginaPrecios() {
  return (
    <div className="min-h-dvh flex flex-col relative" style={{ ...TEMA_OSCURO_FORZADO, background: "#030b1f", overflow: "hidden" }}>
      <FondoAnimado />

      <main className="relative flex-1 flex flex-col items-center px-5 pb-6" style={{ zIndex: 1 }}>
        <NavLanding />

        <div className="w-full max-w-lg mt-10 text-center">
          <p className="text-xs font-semibold tracking-wider" style={{ color: "#38BDF8" }}>PRECIOS</p>
          <h1 className="font-display text-3xl sm:text-4xl font-bold text-white mt-3">
            Un plan simple, sin letra chica
          </h1>
          <p className="text-sm sm:text-base mt-3" style={{ color: "#94A3B8" }}>
            Primer mes gratis, sin tarjeta. Después, un plan mensual — escríbenos y te contamos el valor exacto para tu negocio.
          </p>
        </div>

        <div className="w-full max-w-md mt-10 rounded-3xl border p-6 sm:p-8" style={{ background: "rgba(255,255,255,0.04)", borderColor: "rgba(56,189,248,0.3)" }}>
          <p className="text-sm font-semibold" style={{ color: "#38BDF8" }}>Plan mensual</p>
          <p className="font-display text-2xl font-bold text-white mt-1">Primer mes gratis</p>
          <p className="text-xs mt-1" style={{ color: "#64748B" }}>Sin tarjeta de crédito. Después, un valor mensual simple.</p>

          <ul className="mt-6 space-y-3">
            {INCLUIDO.map((item) => (
              <li key={item} className="flex items-start gap-2 text-sm" style={{ color: "#CBD5E1" }}>
                <span style={{ color: "#4ADE80" }}>✓</span>{item}
              </li>
            ))}
          </ul>

          <a
            href={linkWhatsApp("Hola, quiero saber el valor del plan mensual de Nelyx")}
            target="_blank"
            rel="noopener noreferrer"
            className="cta-glow-verde mt-7 flex items-center justify-center gap-2 px-5 py-4 rounded-2xl font-semibold text-white text-center transition-transform active:scale-[0.98]"
            style={{ background: "#25D366" }}
          >
            💬 Consultar el valor por WhatsApp
          </a>
        </div>

        <FaqLanding />
      </main>

      <FooterLanding />
    </div>
  )
}
