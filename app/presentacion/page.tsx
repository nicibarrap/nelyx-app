import type { Metadata } from "next"
import Link from "next/link"
import { FondoAnimado } from "./fondo-animado"
import { linkWhatsApp, INSTAGRAM_URL, GOOGLE_REVIEW_URL } from "./constantes"
import { BotonCompartir } from "@/components/shared/boton-compartir"
import { VistaPreviaResumen } from "./vista-previa-resumen"
import { VistaFunciones } from "./vista-funciones"
import { TEMA_OSCURO_FORZADO } from "./tema-oscuro-forzado"
import { FormularioDemo } from "./formulario-demo"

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
// Login siempre en app.nelyx.cl, nunca en el dominio de marketing: la sesión
// se guarda como cookie del host exacto que la crea, así que iniciar sesión
// acá dejaría al usuario "logueado" en nelyx.cl pero sin esa cookie en
// app.nelyx.cl, donde el middleware lo manda después (ver middleware.ts).
const URL_APP = process.env.NEXT_PUBLIC_APP_URL || "https://app.nelyx.cl"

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
      {/* Sombra fija (no animada) detrás de los CTA — el pulso que tenía antes
          se sentía "gimmick" para el look más limpio que se buscaba acá. */}
      <style>{`
        .cta-glow-verde { box-shadow: 0 8px 24px rgba(37,211,102,0.25); }
        .cta-glow-celeste { box-shadow: 0 4px 16px rgba(56,189,248,0.12); }
      `}</style>

      <main className="relative flex-1 flex flex-col items-center px-5 py-6" style={{ zIndex: 1 }}>
        {/* Nav — logo + acceso para quien ya es cliente. El login va siempre
            a app.nelyx.cl (ver URL_APP más arriba), nunca relativo acá. */}
        <nav className="w-full max-w-6xl flex items-center justify-between py-2">
          <img src="/nelyx-logotipo-sinfondo.png" alt="Nelyx" className="h-8 sm:h-9 object-contain" />
          <div className="flex items-center gap-3 sm:gap-5">
            <a
              href={`${URL_APP}/auth/login`}
              className="text-sm font-medium hidden sm:inline transition-opacity hover:opacity-80"
              style={{ color: "#CBD5E1" }}
            >
              Iniciar sesión
            </a>
            <a
              href={linkWhatsApp()}
              target="_blank"
              rel="noopener noreferrer"
              className="cta-glow-verde px-4 py-2 rounded-xl text-sm font-semibold text-white transition-transform active:scale-[0.98]"
              style={{ background: "#25D366" }}
            >
              Prueba gratis
            </a>
          </div>
        </nav>

        {/* Hero — en dos columnas desde escritorio (texto + vista previa real
            del producto, lado a lado como en los sitios de referencia);
            apiladas en celular, texto primero. */}
        {/* lg:grid-cols-[1fr_2fr]: la columna de la vista previa necesita bastante
            más ancho que la del texto para que las tarjetas de KPI (4 por fila)
            no corten sus montos — con mitad y mitad truncaban "$1.250.000". */}
        <div className="w-full max-w-6xl grid grid-cols-1 lg:grid-cols-[1fr_2fr] gap-10 lg:gap-12 items-center mt-8 lg:mt-12">
          <div className="flex flex-col items-center lg:items-start text-center lg:text-left">
            <h1 className="text-3xl sm:text-4xl font-bold text-white max-w-md">
              El sistema de ventas, caja y stock hecho para pymes chilenas
            </h1>
            <p className="text-sm sm:text-base mt-3 max-w-sm" style={{ color: "#94A3B8" }}>
              Nada de planillas ni programas sueltos: todo tu negocio, desde el celular. Primer mes gratis, tu cuenta lista en 15 minutos.
            </p>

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

          {/* Vista previa liviana (solo las 4 tarjetas de KPI, sin gráfico ni
              lista) — da el efecto "vivo, tecnológico" sin competir con el
              titular. La vista completa (gráfico + resumen del día) vive más
              abajo, en "Cómo funciona → Resumen", para no repetir el mismo
              panel dos veces en la misma página. */}
          <div className="w-full animate-fade-up" style={{ animationDelay: "150ms", animationFillMode: "backwards" }}>
            <VistaPreviaResumen minimal />
          </div>
        </div>

        <VistaFunciones />

        <div className="w-full max-w-2xl mt-16 grid grid-cols-1 sm:grid-cols-3 gap-4">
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

        {/* Cierre — quien bajó hasta acá ya vio todo; se le repite la forma
            más directa de avanzar (WhatsApp) en vez de obligarlo a volver a
            subir, más la alternativa de dejar sus datos para que lo
            contactemos nosotros, sin depender de que tenga WhatsApp a mano. */}
        <div className="w-full max-w-md mt-12 text-center">
          <h2 className="text-lg sm:text-xl font-bold text-white">¿Listo para empezar?</h2>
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

      <footer className="relative border-t mt-16" style={{ borderColor: "rgba(255,255,255,0.08)", zIndex: 1 }}>
        <div className="max-w-5xl mx-auto px-5 pt-10 flex flex-col sm:flex-row sm:items-start sm:justify-between gap-6">
          <div className="max-w-xs">
            <img src="/nelyx-logotipo-sinfondo.png" alt="Nelyx" className="h-7 object-contain" />
            <p className="text-xs mt-3" style={{ color: "#64748B" }}>
              Sistema de ventas, caja y stock para pymes en Chile.
            </p>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-8 text-sm">
            <div>
              <p className="font-semibold text-white mb-3">Producto</p>
              <ul className="space-y-2" style={{ color: "#94A3B8" }}>
                <li><Link href="/presentacion/demo" className="transition-opacity hover:opacity-80">Ver cómo funciona</Link></li>
                <li>
                  <a href={linkWhatsApp()} target="_blank" rel="noopener noreferrer" className="transition-opacity hover:opacity-80">
                    Hablar por WhatsApp
                  </a>
                </li>
              </ul>
            </div>
            <div>
              <p className="font-semibold text-white mb-3">Legal</p>
              <ul className="space-y-2" style={{ color: "#94A3B8" }}>
                <li><Link href="/legal/privacidad" className="transition-opacity hover:opacity-80">Privacidad</Link></li>
                <li><Link href="/legal/terminos" className="transition-opacity hover:opacity-80">Términos</Link></li>
              </ul>
            </div>
            {(INSTAGRAM_URL || GOOGLE_REVIEW_URL) && (
              <div>
                <p className="font-semibold text-white mb-3">Síguenos</p>
                <ul className="space-y-2" style={{ color: "#94A3B8" }}>
                  {INSTAGRAM_URL && (
                    <li><a href={INSTAGRAM_URL} target="_blank" rel="noopener noreferrer" className="transition-opacity hover:opacity-80">Instagram</a></li>
                  )}
                  {GOOGLE_REVIEW_URL && (
                    <li><a href={GOOGLE_REVIEW_URL} target="_blank" rel="noopener noreferrer" className="transition-opacity hover:opacity-80">Opinar en Google</a></li>
                  )}
                </ul>
              </div>
            )}
          </div>
        </div>
        <div className="text-center text-xs pb-6 mt-10" style={{ color: "#475569" }}>
          Nelyx © {new Date().getFullYear()}
        </div>
      </footer>
    </div>
  )
}
