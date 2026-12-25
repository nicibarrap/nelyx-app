import Link from "next/link"
import { FondoAnimado } from "../fondo-animado"
import { linkWhatsApp } from "../constantes"
import { BotonCompartir } from "@/components/shared/boton-compartir"
import { VistaPreviaResumen } from "../vista-previa-resumen"
import { TEMA_OSCURO_FORZADO } from "../tema-oscuro-forzado"
import { FormularioDemo } from "../formulario-demo"
import { NavLanding, FooterLanding } from "../nav-footer-landing"
import { RUBROS, type Rubro } from "./datos-rubros"

// Plantilla compartida por las 3 páginas /presentacion/para/<rubro> — mismo
// armado que la landing principal (app/presentacion/page.tsx) pero más corta
// y con contenido propio por rubro, a propósito: clonar la landing completa
// con el título cambiado es justo el contenido duplicado que se busca evitar
// (ver el fix de canonical/metadata de la auditoría SEO anterior).
export function PaginaRubro({ rubro }: { rubro: Rubro }) {
  const url = `https://nelyx.cl/presentacion/para/${rubro.slug}`
  const textoCompartir = `Mira Nelyx: el sistema de ventas, caja y stock para tu ${rubro.nombreSingular}. Primer mes gratis 👇`
  const otrosRubros = RUBROS.filter((r) => r.slug !== rubro.slug)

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
    <div className="min-h-dvh flex flex-col relative" style={{ ...TEMA_OSCURO_FORZADO, background: "#030b1f", overflow: "hidden" }}>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <FondoAnimado />

      <main className="relative flex-1 flex flex-col items-center px-5 py-6" style={{ zIndex: 1 }}>
        <NavLanding />

        <div className="w-full max-w-6xl grid grid-cols-1 lg:grid-cols-[1fr_2fr] gap-10 lg:gap-12 items-center mt-8 lg:mt-12">
          <div className="flex flex-col items-center lg:items-start text-center lg:text-left">
            <h1 className="font-display text-3xl sm:text-4xl font-bold text-white max-w-md">{rubro.h1}</h1>
            <p className="text-sm sm:text-base mt-3 max-w-sm" style={{ color: "#94A3B8" }}>{rubro.subcopy}</p>

            <div className="flex flex-col sm:flex-row gap-3 mt-8 w-full max-w-md">
              <a
                href={linkWhatsApp()}
                target="_blank"
                rel="noopener noreferrer"
                className="cta-glow-verde flex-1 flex items-center justify-center gap-2 px-5 py-4 rounded-2xl font-semibold text-white text-center transition-transform active:scale-[0.98]"
                style={{ background: "#25D366" }}
              >
                💬 Hablar por WhatsApp
              </a>
              <Link
                href="/presentacion/demo"
                className="cta-glow-celeste flex-1 flex items-center justify-center gap-2 px-5 py-4 rounded-2xl font-semibold text-white text-center border transition-transform active:scale-[0.98]"
                style={{ borderColor: "rgba(255,255,255,0.18)", background: "rgba(255,255,255,0.04)" }}
              >
                ▶ Ver cómo funciona
              </Link>
            </div>

            <BotonCompartir
              url={url}
              texto={textoCompartir}
              className="mt-3 text-xs font-medium underline underline-offset-2 transition-opacity hover:opacity-80"
            >
              <span style={{ color: "#94A3B8" }}>¿No eres el dueño del local? Compártele este link ↗</span>
            </BotonCompartir>
          </div>

          <div className="w-full animate-fade-up" style={{ animationDelay: "150ms", animationFillMode: "backwards" }}>
            <VistaPreviaResumen minimal />
          </div>
        </div>

        <div className="w-full max-w-2xl mt-16">
          <h2 className="font-display text-lg sm:text-xl font-bold text-white text-center">
            Hecho para tu {rubro.nombreSingular}
          </h2>
          <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 gap-4">
            {rubro.bullets.map((b) => (
              <div
                key={b}
                className="rounded-2xl p-4 border flex items-start gap-3"
                style={{ background: "rgba(255,255,255,0.04)", borderColor: "rgba(255,255,255,0.1)" }}
              >
                <span style={{ color: "#38bdf8" }}>✓</span>
                <p className="text-sm" style={{ color: "#CBD5E1" }}>{b}</p>
              </div>
            ))}
          </div>
        </div>

        {/* Nelyx no es exclusivo de este rubro — este enlace cruzado deja
            explícito que sirve para cualquier pyme, además de ayudar al
            rastreo entre las 3 páginas. */}
        <p className="mt-10 text-xs text-center" style={{ color: "#64748B" }}>
          Nelyx también lo usan otros rubros, como{" "}
          {otrosRubros.map((r, i) => (
            <span key={r.slug}>
              <Link href={`/presentacion/para/${r.slug}`} className="underline underline-offset-2 hover:opacity-80">
                {r.nombreSingular}
              </Link>
              {i < otrosRubros.length - 1 ? " y " : ""}
            </span>
          ))}
          .
        </p>

        <div className="w-full max-w-md mt-12 text-center">
          <h2 className="font-display text-lg sm:text-xl font-bold text-white">¿Listo para empezar?</h2>
          <a
            href={linkWhatsApp()}
            target="_blank"
            rel="noopener noreferrer"
            className="cta-glow-verde mt-4 flex items-center justify-center gap-2 px-5 py-4 rounded-2xl font-semibold text-white text-center transition-transform active:scale-[0.98]"
            style={{ background: "#25D366" }}
          >
            💬 Hablar por WhatsApp
          </a>
          <div className="mt-5">
            <FormularioDemo />
          </div>
        </div>
      </main>

      <FooterLanding />
    </div>
  )
}
