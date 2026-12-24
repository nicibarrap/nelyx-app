import type { Metadata } from "next"
import Link from "next/link"
import { FondoAnimado } from "./fondo-animado"
import { linkWhatsApp, INSTAGRAM_URL, GOOGLE_REVIEW_URL } from "./constantes"
import { BotonCompartir } from "@/components/shared/boton-compartir"
import { VistaPreviaResumen } from "./vista-previa-resumen"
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

const MODULOS = [
  { icon: "🛒", label: "Venta" },
  { icon: "▤", label: "Caja" },
  { icon: "▣", label: "Productos" },
  { icon: "◉", label: "Clientes" },
  { icon: "◎", label: "Deudas" },
  { icon: "▦", label: "Reportes" },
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
      {/* Glow pulsante detrás de los CTA — además del box-shadow fijo que ya
          tenían, para que se sientan "vivos" sin mover nada de su lugar. */}
      <style>{`
        @keyframes pulso-glow-verde {
          0%,100% { box-shadow: 0 8px 24px rgba(37,211,102,0.25), 0 0 0px rgba(37,211,102,0); }
          50%     { box-shadow: 0 8px 32px rgba(37,211,102,0.45), 0 0 28px 4px rgba(37,211,102,0.35); }
        }
        @keyframes pulso-glow-celeste {
          0%,100% { box-shadow: 0 0 0px rgba(56,189,248,0); }
          50%     { box-shadow: 0 0 22px 3px rgba(56,189,248,0.25); }
        }
        .cta-glow-verde { animation: pulso-glow-verde 2.6s ease-in-out infinite; }
        .cta-glow-celeste { animation: pulso-glow-celeste 2.6s ease-in-out infinite; animation-delay: 0.4s; }

        /* Barrido detrás de los chips de módulos — un brillo girando
           despacio (puro CSS, sin 3D ni librerías) que de paso va
           destacando cada chip por turno, como si el barrido lo
           "encendiera" al pasar. Da la sensación de algo tecnológico
           en movimiento sin arriesgar legibilidad ni rendimiento en un
           celular modesto. */
        @keyframes girar-barrido {
          0% { transform: translate(-50%, -50%) rotate(0deg); }
          100% { transform: translate(-50%, -50%) rotate(360deg); }
        }
        @keyframes destacar-chip {
          0%, 100% { transform: scale(1); border-color: rgba(255,255,255,0.1); box-shadow: none; }
          5% { transform: scale(1.07); border-color: rgba(56,189,248,0.55); box-shadow: 0 0 18px 2px rgba(56,189,248,0.4); }
          12% { transform: scale(1); border-color: rgba(255,255,255,0.1); box-shadow: none; }
        }
        .modulos-barrido {
          position: absolute; top: 50%; left: 50%; width: 230px; height: 230px;
          background: conic-gradient(from 0deg, transparent 0%, rgba(56,189,248,0.35) 10%, transparent 24%);
          filter: blur(22px);
          animation: girar-barrido 7s linear infinite;
        }
        .modulo-chip { animation: destacar-chip 6s ease-in-out infinite; }
        @media (prefers-reduced-motion: reduce) {
          .cta-glow-verde, .cta-glow-celeste, .modulos-barrido, .modulo-chip { animation: none !important; }
        }
      `}</style>

      <main className="relative flex-1 flex flex-col items-center justify-center px-5 py-10" style={{ zIndex: 1 }}>
        <img src="/nelyx-logotipo-sinfondo.png" alt="Nelyx" className="w-56 sm:w-64 object-contain mb-6" />

        <h1 className="text-2xl sm:text-3xl font-bold text-white text-center max-w-md">
          Registra ventas, controla tu caja y tu stock desde cualquier dispositivo
        </h1>
        <p className="text-sm sm:text-base text-center mt-3 max-w-sm" style={{ color: "#94A3B8" }}>
          Primer mes gratis. Tu cuenta lista en 15 minutos.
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

        <div className="relative flex flex-wrap items-center justify-center gap-2 mt-10 max-w-md">
          <div className="modulos-barrido" aria-hidden="true" />
          {MODULOS.map((m, i) => (
            <span
              key={m.label}
              className="modulo-chip relative flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs border"
              style={{ background: "rgba(255,255,255,0.05)", borderColor: "rgba(255,255,255,0.1)", color: "#CBD5E1", animationDelay: `${i}s` }}
            >
              <span>{m.icon}</span>{m.label}
            </span>
          ))}
        </div>

        {/* Vista previa del Resumen real — da el efecto "vivo, tecnológico"
            (gráfico, "En vivo" pulsando) y de paso muestra info real de
            valor (gastos, productos, cuándo se vende más, calendario). */}
        <div className="w-full max-w-2xl mt-10 animate-fade-up" style={{ animationDelay: "150ms", animationFillMode: "backwards" }}>
          <VistaPreviaResumen compact />
        </div>

        <div className="w-full max-w-2xl mt-14 grid grid-cols-1 sm:grid-cols-3 gap-4">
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

          {(INSTAGRAM_URL || GOOGLE_REVIEW_URL) && (
            <div className="flex items-center justify-center gap-4 mt-6">
              {INSTAGRAM_URL && (
                <a
                  href={INSTAGRAM_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-xs font-medium underline underline-offset-2 transition-opacity hover:opacity-80"
                  style={{ color: "#94A3B8" }}
                >
                  📷 Seguinos en Instagram
                </a>
              )}
              {GOOGLE_REVIEW_URL && (
                <a
                  href={GOOGLE_REVIEW_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-xs font-medium underline underline-offset-2 transition-opacity hover:opacity-80"
                  style={{ color: "#94A3B8" }}
                >
                  ⭐ Dejanos tu opinión en Google
                </a>
              )}
            </div>
          )}
        </div>
      </main>

      <footer className="relative text-center text-xs pb-5" style={{ color: "#475569", zIndex: 1 }}>
        Nelyx © {new Date().getFullYear()}
      </footer>
    </div>
  )
}
