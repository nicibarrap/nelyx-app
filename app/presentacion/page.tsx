import type { Metadata } from "next"
import Link from "next/link"
import { FondoAnimado } from "./fondo-animado"
import { linkWhatsApp } from "./constantes"
import { MiniDashboard } from "@/components/auth/mini-dashboard"

export const metadata: Metadata = { title: "Nelyx — ventas, caja y stock desde el celular" }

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
    <div className="min-h-dvh flex flex-col relative" style={{ background: "#030b1f", colorScheme: "dark", overflow: "hidden" }}>
      <FondoAnimado />

      <main className="relative flex-1 flex flex-col items-center justify-center px-5 py-10" style={{ zIndex: 1 }}>
        <img src="/nelyx-logotipo-sinfondo.png" alt="Nelyx" className="w-40 sm:w-48 object-contain mb-6" />

        <h1 className="text-2xl sm:text-3xl font-bold text-white text-center max-w-md">
          Registra ventas, controla tu caja y tu stock desde el celular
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

        {/* Mini dashboard animado (mismo componente que /auth/login) — da
            el efecto "vivo, tecnológico" con números que suben, sparklines
            y un indicador "En vivo" pulsando, sin inventar nada nuevo. */}
        <div className="w-full max-w-xl mt-10 animate-fade-up" style={{ animationDelay: "150ms", animationFillMode: "backwards" }}>
          <MiniDashboard />
        </div>
      </main>

      <footer className="relative text-center text-xs pb-5" style={{ color: "#475569", zIndex: 1 }}>
        Nelyx © {new Date().getFullYear()}
      </footer>
    </div>
  )
}
