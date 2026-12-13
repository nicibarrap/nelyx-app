import type { Metadata } from "next"
import Link from "next/link"
import { FondoAnimado } from "./fondo-animado"
import { linkWhatsApp } from "./constantes"
import { BotonCompartir } from "@/components/shared/boton-compartir"
import { VistaPreviaResumen } from "./vista-previa-resumen"
import { TEMA_OSCURO_FORZADO } from "./tema-oscuro-forzado"

export const metadata: Metadata = { title: "Nelyx — ventas, caja y stock desde cualquier dispositivo" }

const URL_PRESENTACION = "https://app.nelyx.cl/presentacion"
const TEXTO_COMPARTIR = "Mirá Nelyx: registra ventas, controla tu caja y tu stock desde cualquier dispositivo. Primer mes gratis 👇"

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

      <main className="relative flex-1 flex flex-col items-center justify-center px-5 py-10" style={{ zIndex: 1 }}>
        <img src="/nelyx-logotipo-sinfondo.png" alt="Nelyx" className="w-40 sm:w-48 object-contain mb-6" />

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
            className="flex-1 flex items-center justify-center gap-2 px-5 py-4 rounded-2xl font-semibold text-white text-center transition-transform active:scale-[0.98]"
            style={{ background: "#25D366", boxShadow: "0 8px 24px rgba(37,211,102,0.25)" }}
          >
            💬 Hablar por WhatsApp
          </a>
          <Link
            href="/presentacion/demo"
            className="flex-1 flex items-center justify-center gap-2 px-5 py-4 rounded-2xl font-semibold text-white text-center border transition-transform active:scale-[0.98]"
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
          <span style={{ color: "#94A3B8" }}>¿No sos el dueño del local? Compartile este link ↗</span>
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
      </main>

      <footer className="relative text-center text-xs pb-5" style={{ color: "#475569", zIndex: 1 }}>
        Nelyx © {new Date().getFullYear()}
      </footer>
    </div>
  )
}
