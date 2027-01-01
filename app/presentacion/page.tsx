import type { Metadata } from "next"
import Link from "next/link"
import { FondoAnimado } from "./fondo-animado"
import { linkWhatsApp } from "./constantes"
import { VistaFunciones } from "./vista-funciones"
import { PorQueNelyx } from "./por-que-nelyx"
import { TEMA_OSCURO_FORZADO } from "./tema-oscuro-forzado"
import { CierreContacto } from "./cierre-contacto"
import { NavLanding, FooterLanding } from "./nav-footer-landing"
import { FaqLanding } from "./faq-landing"
import { PREGUNTAS } from "./faq-datos"
import { DispositivosMockup } from "./device-mockup"
import { IconoWhatsApp } from "./iconos"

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
    // nelyx-logo-full.png (el usado antes acá) es el isotipo blanco
    // transparente pensado para fondos oscuros — como vista previa de link
    // (WhatsApp, etc.) se renderiza sobre una tarjeta blanca, así que
    // quedaba casi invisible (texto blanco sobre blanco). og-nelyx.png es
    // una versión aparte: el mismo isotipo compuesto sobre el fondo oscuro
    // real de la marca (#0B1220, el --c-bg del dashboard), en el tamaño
    // 1200x630 que WhatsApp/Facebook/LinkedIn esperan para mostrarla a
    // ancho completo en vez de recortada.
    images: [{ url: "/og-nelyx.png", width: 1200, height: 630, alt: "Nelyx" }],
  },
  twitter: {
    card: "summary_large_image",
    title: TITULO_SOCIAL,
    description: DESCRIPCION,
    images: ["/og-nelyx.png"],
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

// Mismas preguntas/respuestas que se ven en la sección FAQ más abajo (ver
// faq-landing.tsx) — nada de texto nuevo acá, solo el schema que le permite
// a Google mostrarlas como "rich result" desplegable en los resultados.
const JSON_LD_FAQ = {
  "@context": "https://schema.org",
  "@type": "FAQPage",
  mainEntity: PREGUNTAS.map((p) => ({
    "@type": "Question",
    name: p.pregunta,
    acceptedAnswer: { "@type": "Answer", text: p.respuesta },
  })),
}

// Mismo estilo de ícono (stroke, 24x24) que ya usa la franja de confianza
// de app/auth/login/page.tsx — franja de confianza rápida, bajo el hero.
const IconoNube = () => <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M3 15a4 4 0 004 4h9a5 5 0 10-.1-9.999 5.002 5.002 0 10-9.78 2.096A4.001 4.001 0 003 15z" /></svg>
const IconoSoporte = () => <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M8 10h.01M12 10h.01M16 10h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" /></svg>
const IconoDispositivos = () => <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M10.5 1.5H8.25A2.25 2.25 0 006 3.75v16.5a2.25 2.25 0 002.25 2.25h7.5A2.25 2.25 0 0018 20.25V3.75a2.25 2.25 0 00-2.25-2.25H13.5m-3 0V3h3V1.5m-3 0h3m-3 18.75h3" /></svg>
const IconoCandado = () => <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" /></svg>


const CONFIANZA_RAPIDA = [
  { icon: <IconoNube />, titulo: "Sin instalación", texto: "100% en la nube, entra desde tu navegador" },
  { icon: <IconoDispositivos />, titulo: "PC y celular", texto: "Todo sincronizado en tiempo real" },
  { icon: <IconoCandado />, titulo: "Respaldo automático", texto: "Tus datos siempre seguros y protegidos" },
  { icon: <IconoSoporte />, titulo: "Soporte humano", texto: "Atención directa por WhatsApp o la app" },
]

export default function PresentacionPage() {
  return (
    <div className="min-h-dvh flex flex-col relative overflow-x-clip" style={{ ...TEMA_OSCURO_FORZADO, background: "#030b1f" }}>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(JSON_LD_SOFTWARE_APPLICATION) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(JSON_LD_FAQ) }}
      />
      <FondoAnimado />

      <main className="relative flex-1 flex flex-col items-center px-5" style={{ zIndex: 1 }}>
        {/* Nav + hero + franja de confianza agrupados en un bloque de al
            menos un alto de pantalla en escritorio (lg:min-h-dvh): pedido
            explícito — al entrar a la página sin scrollear se veía el fondo
            blanco de "Cómo funciona" asomando abajo porque el encabezado no
            llegaba a llenar la pantalla. El nav queda arriba fijo y el resto
            (flex-1 + justify-center) se centra en el espacio que sobra, en
            vez de forzarlo con más padding a mano. Solo en lg: en celular el
            alto natural ya estaba bien y no era parte de este pedido. */}
        <div className="w-full lg:min-h-dvh flex flex-col">
          <NavLanding />

          <div className="w-full flex-1 flex flex-col items-center justify-center">
            {/* Hero — en dos columnas desde escritorio (texto + vista previa real
                del producto, lado a lado como en los sitios de referencia);
                apiladas en celular, texto primero. */}
            {/* lg:grid-cols-[4fr_5fr]: la columna de texto necesita ancho suficiente
                para que los dos botones CTA entren en una sola fila (como en el
                mockup) — con mitad y mitad las tarjetas de KPI (4 por fila) cortaban
                sus montos, así que la vista previa sigue siendo la columna más ancha. */}
            <div className="w-full max-w-7xl grid grid-cols-1 lg:grid-cols-[4fr_5fr] gap-10 lg:gap-12 items-center mt-2 lg:mt-4">
              <div className="flex flex-col items-center lg:items-start text-center lg:text-left">
                {/* Insignia en pastilla (antes era solo texto suelto), sin emoji
                    (pedido explícito) — "CHILENAS" en el texto ya limitaba a un
                    solo país, así que se sacó también en una ronda anterior. */}
                <p
                  className="flex items-center gap-2 text-xs font-semibold tracking-wider px-4 py-1.5 rounded-full border"
                  style={{ color: "#38BDF8", background: "rgba(56,189,248,0.08)", borderColor: "rgba(56,189,248,0.25)" }}
                >
                  SISTEMA DE GESTIÓN PARA PYMES
                </p>
                <h1 className="font-heading text-3xl sm:text-4xl lg:text-5xl font-bold text-white max-w-md mt-3">
                  El sistema de ventas, caja y stock <span style={{ color: "#38BDF8" }}>hecho para tu negocio</span>
                </h1>
                <p className="text-sm sm:text-base mt-3 max-w-sm" style={{ color: "#94A3B8" }}>
                  Nada de planillas ni programas sueltos: controla todo tu negocio desde tu computador o celular. Primer mes gratis.
                </p>

                {/* Un solo CTA (antes había 3 repetidos en el encabezado: este,
                    "Comenzar prueba gratis" acá mismo y "Prueba gratis" del
                    navbar — los 3 iban al mismo WhatsApp real, acá no hay alta
                    de cuenta self-service, ver CLAUDE.md de este módulo, así que
                    eran el mismo botón repetido 3 veces). Pedido explícito:
                    dejar solo este, como CTA primario — el navbar ya no tiene
                    uno propio (ver nav-footer-landing.tsx) y el cierre de la
                    página ("¿Listo para empezar?") sigue teniendo el suyo para
                    quien llegue scrolleando hasta el final. */}
                <a
                  href={linkWhatsApp("Hola, quiero comenzar mi prueba gratis de Nelyx")}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="cta-glow-verde flex items-center justify-center gap-2 px-6 py-3.5 rounded-2xl font-semibold text-white text-center whitespace-nowrap transition-transform active:scale-[0.98] mt-8"
                  style={{ background: "#167F3D" }}
                >
                  <IconoWhatsApp color="#fff" /> Hablar por WhatsApp
                </a>

                <Link
                  href="/presentacion/demo"
                  className="inline-flex items-center gap-1.5 text-sm font-semibold mt-4 transition-opacity hover:opacity-80"
                  style={{ color: "#38BDF8" }}
                >
                  ▶ Ver cómo funciona
                </Link>

                {/* Checkmarks de confianza — mismas afirmaciones que ya hacemos
                    en el resto del sitio (FAQ, hero actual), no datos nuevos. */}
                <ul className="flex flex-wrap items-center justify-center lg:justify-start gap-x-4 gap-y-1.5 mt-5 text-xs" style={{ color: "#94A3B8" }}>
                  <li className="flex items-center gap-1"><span style={{ color: "#4ADE80" }}>✓</span> Sin tarjeta de crédito</li>
                  <li className="flex items-center gap-1"><span style={{ color: "#4ADE80" }}>✓</span> Listo en 15 minutos</li>
                  <li className="flex items-center gap-1"><span style={{ color: "#4ADE80" }}>✓</span> Cancela cuando quieras</li>
                </ul>
              </div>

              {/* Laptop con el panel real (KPIs + gráfico) y un sidebar que
                  replica el menú del dashboard, más la marca X de fondo.
                  animate-float-slow: bobbing continuo y sutil para que el
                  encabezado no se sienta como una captura fija (la regla
                  prefers-reduced-motion global en globals.css ya anula esta
                  animación para quien pidió menos movimiento). */}
              <div className="w-full animate-fade-up" style={{ animationDelay: "150ms", animationFillMode: "backwards" }}>
                <div className="animate-float-slow">
                  <DispositivosMockup />
                </div>
              </div>
            </div>

            {/* Franja de confianza — misma idea que las 3 tarjetas de "Beneficios"
                de más abajo, pero como señales rápidas de un vistazo, justo bajo
                el hero (afirmaciones genéricas ya respaldadas en el resto del
                sitio, no datos nuevos). Tarjetas horizontales (ícono en caja a la
                izquierda, texto a la derecha) en vez del layout centrado anterior
                — pedido explícito del mockup de referencia. mt-4→lg:mt-16 y
                mt-4→lg:mt-16: más separación del hero de arriba en escritorio.
                mb-8→lg:mb-16: antes era mb-0 en celular (pedido explícito en
                esa ronda, que era solo para escritorio) — el usuario después
                notó que en celular la última tarjeta quedaba pegada al fondo
                claro de "Cómo funciona" (sin aire entre la tarjeta "Soporte
                humano" y el inicio de esa sección) y pidió el mismo
                tratamiento acá también. */}
            <div className="w-full max-w-7xl mt-4 lg:mt-16 mb-8 lg:mb-16 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {CONFIANZA_RAPIDA.map((c) => (
                <div
                  key={c.titulo}
                  className="flex items-center gap-3 rounded-2xl p-4 border"
                  style={{ background: "rgba(255,255,255,0.03)", borderColor: "rgba(255,255,255,0.1)" }}
                >
                  <div className="shrink-0 w-10 h-10 rounded-xl flex items-center justify-center" style={{ background: "rgba(56,189,248,0.1)", color: "#38BDF8" }}>
                    {c.icon}
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-white">{c.titulo}</p>
                    <p className="text-xs" style={{ color: "#829AB1" }}>{c.texto}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        <VistaFunciones />

        <PorQueNelyx />

        <FaqLanding />

        {/* Cierre — quien bajó hasta acá ya vio todo; se le repite la forma
            más directa de avanzar (WhatsApp) en vez de obligarlo a volver a
            subir, más la alternativa de dejar sus datos para que lo
            contactemos nosotros, sin depender de que tenga WhatsApp a mano. */}
        <CierreContacto />
      </main>

      <FooterLanding />
    </div>
  )
}
