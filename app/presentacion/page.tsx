import type { Metadata } from "next"
import Link from "next/link"
import { FondoAnimado } from "./fondo-animado"
import { linkWhatsApp } from "./constantes"
import { VistaFunciones } from "./vista-funciones"
import { TEMA_OSCURO_FORZADO } from "./tema-oscuro-forzado"
import { FormularioDemo } from "./formulario-demo"
import { NavLanding, FooterLanding } from "./nav-footer-landing"
import { StatsLanding } from "./stats-landing"
import { FaqLanding } from "./faq-landing"
import { RUBROS } from "./para/datos-rubros"
import { DispositivosMockup } from "./device-mockup"

// Sin el prefijo "Nelyx —" acá: el layout raíz ya le agrega "— Nelyx" al
// final vía su template (ver app/layout.tsx), así que ponerlo acá también
// dejaba el <title> duplicado ("Nelyx — ... — Nelyx"). Para redes sociales
// (OG/Twitter, que no pasan por ese template) sí conviene la marca primero.
const TITULO_SEO = "Sistema de ventas, caja y stock para pymes en Chile"
const TITULO_SOCIAL = "Nelyx — sistema de ventas, caja y stock para pymes en Chile"
const DESCRIPCION =
  "Registra ventas, controla tu caja, tu stock y tus deudas por cobrar desde el celular o el computador. Primer mes gratis, tu cuenta lista en 15 minutos."

export const metadata: Metadata = {
  title: TITULO_SEO,
  description: DESCRIPCION,
  keywords: [
    "sistema de ventas para pyme",
    "software de punto de venta Chile",
    "control de stock para negocio",
    "sistema de caja para pyme",
    "programa de cobranza para pyme",
    "Nelyx",
  ],
  alternates: { canonical: "https://nelyx.cl/" },
  openGraph: {
    title: TITULO_SOCIAL,
    description: DESCRIPCION,
    url: "https://nelyx.cl/",
    siteName: "Nelyx",
    locale: "es_CL",
    type: "website",
    images: [{ url: "/nelyx-logo-full.png", width: 1024, height: 1024, alt: "Nelyx" }],
  },
  twitter: {
    card: "summary",
    title: TITULO_SOCIAL,
    description: DESCRIPCION,
    images: ["/nelyx-logo-full.png"],
  },
}

const URL_PRESENTACION = "https://nelyx.cl/"

const JSON_LD_SOFTWARE_APPLICATION = {
  "@context": "https://schema.org",
  "@type": "SoftwareApplication",
  name: "Nelyx",
  applicationCategory: "BusinessApplication",
  operatingSystem: "Web",
  description: DESCRIPCION,
  url: URL_PRESENTACION,
  offers: { "@type": "Offer", price: "0", priceCurrency: "CLP", description: "Primer mes gratis" },
  areaServed: { "@type": "Country", name: "Chile" },
}

// Mismo estilo de ícono (stroke, 24x24) que ya usa la franja de confianza
// de app/auth/login/page.tsx — franja de confianza rápida, bajo el hero.
const IconoEscudo = () => <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" /></svg>
const IconoRayo = () => <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M13 10V3L4 14h7v7l9-11h-7z" /></svg>
const IconoNube = () => <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M3 15a4 4 0 004 4h9a5 5 0 10-.1-9.999 5.002 5.002 0 10-9.78 2.096A4.001 4.001 0 003 15z" /></svg>
const IconoSoporte = () => <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M8 10h.01M12 10h.01M16 10h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" /></svg>

const CONFIANZA_RAPIDA = [
  { icon: <IconoEscudo />, titulo: "Seguro y confiable", texto: "Tus datos protegidos" },
  { icon: <IconoRayo />, titulo: "Fácil de usar", texto: "En minutos, sin complicaciones" },
  { icon: <IconoNube />, titulo: "Acceso desde cualquier lugar", texto: "PC, tablet y celular" },
  { icon: <IconoSoporte />, titulo: "Soporte en Chile", texto: "Siempre a tu lado" },
]

const BENEFICIOS = [
  {
    icon: "📱",
    titulo: "Todo desde el celular",
    texto: "Nada de instalar programas ni comprar un equipo especial: funciona en el navegador, desde tu celular o el computador del local.",
  },
  {
    icon: "🔒",
    titulo: "Tu información, segura y separada",
    texto: "Cada negocio ve solo sus propios datos. Vos decidís qué puede ver y hacer cada empleado con su propio acceso.",
  },
  {
    icon: "⚡",
    titulo: "Pensado para pymes chilenas",
    texto: "Ventas, caja, stock, cobranza y reportes en un solo lugar, con precios y flujos de trabajo pensados para un negocio chico, no para una corporación.",
  },
]

export default function PresentacionPage() {
  return (
    <div className="min-h-dvh flex flex-col relative" style={{ ...TEMA_OSCURO_FORZADO, background: "#030b1f", overflow: "hidden" }}>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(JSON_LD_SOFTWARE_APPLICATION) }}
      />
      <FondoAnimado />

      <main className="relative flex-1 flex flex-col items-center px-5 py-6" style={{ zIndex: 1 }}>
        <NavLanding />

        {/* Hero — en dos columnas desde escritorio (texto + vista previa real
            del producto, lado a lado como en los sitios de referencia);
            apiladas en celular, texto primero. */}
        {/* lg:grid-cols-[1fr_2fr]: la columna de la vista previa necesita bastante
            más ancho que la del texto para que las tarjetas de KPI (4 por fila)
            no corten sus montos — con mitad y mitad truncaban "$1.250.000". */}
        <div className="w-full max-w-6xl grid grid-cols-1 lg:grid-cols-[1fr_2fr] gap-10 lg:gap-12 items-center mt-8 lg:mt-12">
          <div className="flex flex-col items-center lg:items-start text-center lg:text-left">
            <p className="text-xs font-semibold tracking-wider" style={{ color: "#38BDF8" }}>
              SISTEMA DE GESTIÓN PARA PYMES CHILENAS
            </p>
            <h1 className="font-display text-3xl sm:text-4xl lg:text-5xl font-bold text-white max-w-md mt-3">
              El sistema de <span style={{ color: "#38BDF8" }}>ventas, caja y stock</span> hecho para tu negocio
            </h1>
            <p className="text-sm sm:text-base mt-3 max-w-sm" style={{ color: "#94A3B8" }}>
              Nada de planillas ni programas sueltos: todo tu negocio, desde el celular. Primer mes gratis, tu cuenta lista en 15 minutos.
            </p>

            <div className="flex flex-col items-center lg:items-start gap-4 mt-8 w-full max-w-md">
              <a
                href={linkWhatsApp()}
                target="_blank"
                rel="noopener noreferrer"
                className="cta-glow-verde w-full flex items-center justify-center gap-2 px-5 py-4 rounded-2xl font-semibold text-white text-center transition-transform active:scale-[0.98]"
                style={{ background: "#25D366" }}
              >
                💬 Hablar por WhatsApp
              </a>
              <Link
                href="/presentacion/demo"
                className="inline-flex items-center gap-1.5 text-sm font-semibold transition-opacity hover:opacity-80"
                style={{ color: "#38BDF8" }}
              >
                ▶ Ver cómo funciona →
              </Link>
            </div>

            {/* Checkmarks de confianza — mismas afirmaciones que ya hacemos
                en el resto del sitio (FAQ, hero actual), no datos nuevos. */}
            <ul className="flex flex-wrap items-center justify-center lg:justify-start gap-x-4 gap-y-1.5 mt-5 text-xs" style={{ color: "#94A3B8" }}>
              <li className="flex items-center gap-1"><span style={{ color: "#4ADE80" }}>✓</span> Sin tarjeta de crédito</li>
              <li className="flex items-center gap-1"><span style={{ color: "#4ADE80" }}>✓</span> Listo en 15 minutos</li>
              <li className="flex items-center gap-1"><span style={{ color: "#4ADE80" }}>✓</span> Soporte en Chile por WhatsApp</li>
            </ul>

            {/* Reemplaza la franja de logos de clientes que tienen los
                sitios de referencia de este rediseño — Nelyx todavía no
                tiene clientes públicos que mostrar, así que en vez de
                inventar prueba social se usa este enlace honesto a las
                páginas por rubro (ver app/presentacion/para/). */}
            <p className="text-xs mt-6" style={{ color: "#64748B" }}>
              Hecho para pymes chilenas de todo tipo —{" "}
              {RUBROS.map((r, i) => (
                <span key={r.slug}>
                  <Link href={`/presentacion/para/${r.slug}`} className="underline underline-offset-2 hover:opacity-80">
                    {r.nombreSingular}
                  </Link>
                  {i < RUBROS.length - 1 ? ", " : " y más"}
                </span>
              ))}
              .
            </p>

          </div>

          {/* Laptop con el panel real (KPIs + gráfico) y un sidebar que
              replica el menú del dashboard, más la marca X de fondo. */}
          <div className="w-full animate-fade-up" style={{ animationDelay: "150ms", animationFillMode: "backwards" }}>
            <DispositivosMockup />
          </div>
        </div>

        {/* Franja de confianza — misma idea que las 3 tarjetas de "Beneficios"
            de más abajo, pero como señales rápidas de un vistazo, justo bajo
            el hero (afirmaciones genéricas ya respaldadas en el resto del
            sitio, no datos nuevos). */}
        <div className="w-full max-w-5xl mt-10 grid grid-cols-2 sm:grid-cols-4 gap-6">
          {CONFIANZA_RAPIDA.map((c) => (
            <div key={c.titulo} className="flex flex-col items-center text-center gap-1.5">
              <span style={{ color: "#38BDF8" }}>{c.icon}</span>
              <p className="text-xs sm:text-sm font-semibold text-white">{c.titulo}</p>
              <p className="text-[11px] sm:text-xs" style={{ color: "#64748B" }}>{c.texto}</p>
            </div>
          ))}
        </div>

        <VistaFunciones />

        <StatsLanding />

        <div id="beneficios" className="w-full max-w-2xl mt-16 grid grid-cols-1 sm:grid-cols-3 gap-4 scroll-mt-24">
          {BENEFICIOS.map((b) => (
            <div
              key={b.titulo}
              className="rounded-2xl p-5 border"
              style={{ background: "rgba(255,255,255,0.04)", borderColor: "rgba(255,255,255,0.1)" }}
            >
              <div className="text-2xl">{b.icon}</div>
              <h3 className="mt-2 text-sm font-semibold text-white">{b.titulo}</h3>
              <p className="mt-1 text-xs" style={{ color: "#94A3B8" }}>{b.texto}</p>
            </div>
          ))}
        </div>

        <div className="w-full max-w-2xl mt-10 grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="rounded-2xl p-5 border" style={{ background: "rgba(255,255,255,0.04)", borderColor: "rgba(255,255,255,0.1)" }}>
            <h3 className="text-sm font-semibold text-white">Nuestra misión</h3>
            <p className="mt-1 text-xs" style={{ color: "#94A3B8" }}>
              Darle a cada pyme y emprendedor chileno las mismas herramientas de gestión que usan los negocios grandes, simples y accesibles desde el celular.
            </p>
          </div>
          <div className="rounded-2xl p-5 border" style={{ background: "rgba(255,255,255,0.04)", borderColor: "rgba(255,255,255,0.1)" }}>
            <h3 className="text-sm font-semibold text-white">Nuestra visión</h3>
            <p className="mt-1 text-xs" style={{ color: "#94A3B8" }}>
              Ser la plataforma de gestión elegida por los emprendedores y pequeños negocios de Chile para vender, controlar su stock y hacer crecer su negocio.
            </p>
          </div>
        </div>

        <FaqLanding />

        {/* Cierre — quien bajó hasta acá ya vio todo; se le repite la forma
            más directa de avanzar (WhatsApp) en vez de obligarlo a volver a
            subir, más la alternativa de dejar sus datos para que lo
            contactemos nosotros, sin depender de que tenga WhatsApp a mano. */}
        <div className="w-full max-w-md mt-16 text-center">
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
