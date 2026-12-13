import type { Metadata } from "next"
import Link from "next/link"
import { FondoAnimado } from "./fondo-animado"
import { linkWhatsApp } from "./constantes"
import { BotonCompartir } from "@/components/shared/boton-compartir"
import { VistaPreviaResumen } from "./vista-previa-resumen"
import { TEMA_OSCURO_FORZADO } from "./tema-oscuro-forzado"
import { FormularioDemo } from "./formulario-demo"

export const metadata: Metadata = { title: "Nelyx — ventas, caja y stock desde cualquier dispositivo" }

const URL_PRESENTACION = "https://app.nelyx.cl/presentacion"
const TEXTO_COMPARTIR = "Mira Nelyx: registra ventas, controla tu caja y tu stock desde cualquier dispositivo. Primer mes gratis 👇"

const MODULOS = [
  { icon: "🛒", label: "Venta" },
  { icon: "▤", label: "Caja" },
  { icon: "▣", label: "Productos" },
  { icon: "◉", label: "Clientes" },
  { icon: "◎", label: "Deudas" },
  { icon: "▦", label: "Reportes" },
]

export default function PresentacionPage() {
  return (
    <div className="min-h-dvh flex flex-col relative" style={{ ...TEMA_OSCURO_FORZADO, background: "#030b1f", overflow: "hidden" }}>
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
        @media (prefers-reduced-motion: reduce) {
          .cta-glow-verde, .cta-glow-celeste { animation: none !important; }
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

        <div className="flex flex-wrap items-center justify-center gap-2 mt-10 max-w-md">
          {MODULOS.map((m) => (
            <span
              key={m.label}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs"
              style={{ background: "rgba(255,255,255,0.05)", border: "1px solid rgba(255,255,255,0.1)", color: "#CBD5E1" }}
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

      <footer className="relative text-center text-xs pb-5" style={{ color: "#475569", zIndex: 1 }}>
        Nelyx © {new Date().getFullYear()}
      </footer>
    </div>
  )
}
