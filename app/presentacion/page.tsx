import type { Metadata } from "next"
import Link from "next/link"
import { FondoAnimado } from "./fondo-animado"
import { linkWhatsApp } from "./constantes"
import { BotonCompartir } from "@/components/shared/boton-compartir"
import { VistaPreviaResumen } from "./vista-previa-resumen"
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
const TEXTO_COMPARTIR = "Mira Nelyx: registra ventas, controla tu caja y tu stock desde cualquier dispositivo. Primer mes gratis 👇"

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

            {/* Para cuando quien escaneó el QR no es el dueño del local (un
                ayudante, un vendedor) — le queda fácil reenviarle este mismo
                link, en vez de perderlo como un flyer. */}
            <BotonCompartir
              url={URL_PRESENTACION}
              texto={TEXTO_COMPARTIR}
              className="mt-3 text-xs font-medium underline underline-offset-2 transition-opacity hover:opacity-80"
            >
              <span style={{ color: "#94A3B8" }}>¿No eres el dueño del local? Compártele este link ↗</span>
            </BotonCompartir>
          </div>

          {/* Marco de laptop + celular en CSS, con una barra de navegador
              mostrando "app.nelyx.cl" para que quede explícito que es un
              sitio real. Adentro va la vista previa liviana (solo las 4
              tarjetas de KPI, sin gráfico ni lista) — es el mismo panel real
              que se ve en toda la página. La vista completa (gráfico +
              resumen del día) vive más abajo, en "Cómo funciona → Resumen",
              para no repetir el mismo panel dos veces en la misma página. El
              celular flotante muestra un recorte propio (ventas de hoy +
              caja), distinto al del laptop. */}
          <div className="w-full animate-fade-up" style={{ animationDelay: "150ms", animationFillMode: "backwards" }}>
            <DispositivosMockup>
              <VistaPreviaResumen minimal />
            </DispositivosMockup>
          </div>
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
