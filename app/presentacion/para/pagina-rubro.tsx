import Link from "next/link"
import { Play, Share2 } from "lucide-react"
import { FondoAnimado } from "../fondo-animado"
import { linkWhatsApp } from "../constantes"
import { BotonCompartir } from "@/components/shared/boton-compartir"
import { TEMA_OSCURO_FORZADO } from "../tema-oscuro-forzado"
import { NavLanding, FooterLanding } from "../nav-footer-landing"
import { CierreContacto } from "../cierre-contacto"
import { IconoWhatsApp } from "../iconos"
import { type Rubro } from "./datos-rubros"
import { ACENTOS } from "./acentos-rubros"
import { VentanaApp, MOCKUP_POR_RUBRO } from "./mockup-rubro"
import { SeccionBeneficiosRubro } from "./seccion-beneficios-rubro"

// Plantilla compartida por las 3 páginas /presentacion/para/<rubro> — mismo
// armado que la landing principal (app/presentacion/page.tsx) pero con un
// Hero que replica una pantalla real de la app (no una maqueta genérica) y
// contenido propio por rubro, a propósito: clonar la landing completa con
// el título cambiado es justo el contenido duplicado que se busca evitar
// (ver el fix de canonical/metadata de la auditoría SEO anterior).
export function PaginaRubro({ rubro }: { rubro: Rubro }) {
  const a = ACENTOS[rubro.acento]
  const url = `https://nelyx.cl/presentacion/para/${rubro.slug}`
  const textoCompartir = `Mira Nelyx: el sistema de ventas, caja y stock para tu ${rubro.nombreSingular}. Primer mes gratis 👇`
  const mockup = MOCKUP_POR_RUBRO[rubro.slug]

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "SoftwareApplication",
    name: "Nelyx",
    applicationCategory: "BusinessApplication",
    operatingSystem: "Web",
    description: rubro.descripcionSeo,
    url,
    offers: { "@type": "Offer", price: "0", priceCurrency: "CLP", description: "Primer mes gratis" },
    areaServed: { "@type": "Country", name: "Chile" },
  }

  return (
    <div className="min-h-dvh flex flex-col relative overflow-x-clip" style={{ ...TEMA_OSCURO_FORZADO, background: "#070B14" }}>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <FondoAnimado />

      <main className="relative flex-1 flex flex-col items-center" style={{ zIndex: 1 }}>
        <NavLanding />

        <div className="w-full max-w-7xl px-4 sm:px-6 pt-28 pb-20 lg:pt-36 lg:pb-28 grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
          <div className="lg:col-span-5">
            <span className={`inline-flex items-center gap-2 text-[11px] font-semibold tracking-wider px-4 py-1.5 rounded-full ${a.badge}`}>
              <span className={`w-1.5 h-1.5 rounded-full ${a.dot}`} /> {rubro.badge}
            </span>
            <h1 className="font-heading text-4xl sm:text-5xl font-bold text-white tracking-tight leading-[1.1] mt-4">
              {rubro.h1} <span className={a.tituloDestacado}>{rubro.h1Destacado}</span>
            </h1>
            <p className="text-slate-400 text-base sm:text-lg mt-5 leading-relaxed">{rubro.subcopy}</p>

            <div className="flex flex-wrap items-center gap-3.5 mt-8">
              <a
                href={linkWhatsApp()}
                target="_blank"
                rel="noopener noreferrer"
                className="bg-emerald-500 hover:bg-emerald-400 text-white font-semibold px-6 py-3.5 rounded-xl inline-flex items-center gap-2.5 transition-colors"
              >
                <IconoWhatsApp className="w-5 h-5" color="#fff" /> Hablar por WhatsApp
              </a>
              <Link
                href="/presentacion/demo"
                className="bg-white/5 hover:bg-white/10 border border-white/15 text-white font-medium px-6 py-3.5 rounded-xl inline-flex items-center gap-2.5 transition-colors"
              >
                <Play className="w-4 h-4" /> Ver cómo funciona
              </Link>
            </div>

            <BotonCompartir
              url={url}
              texto={textoCompartir}
              className="mt-5 inline-flex items-center gap-2 text-xs text-slate-400 hover:text-white transition-colors"
            >
              <Share2 className="w-3.5 h-3.5" /> ¿No eres el dueño? Compártele este link al dueño
            </BotonCompartir>
          </div>

          <div className="lg:col-span-7 animate-fade-up" style={{ animationDelay: "150ms", animationFillMode: "backwards" }}>
            <VentanaApp acento={rubro.acento} url={mockup.url}>
              <mockup.Contenido />
            </VentanaApp>
          </div>
        </div>

        <SeccionBeneficiosRubro rubro={rubro} />

        <CierreContacto titulo={rubro.cierreTitulo} />
      </main>

      <FooterLanding />
    </div>
  )
}
