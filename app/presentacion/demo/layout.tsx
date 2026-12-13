import type { Metadata } from "next"
import Link from "next/link"
import { AvisoDemoProvider } from "./aviso-demo"
import { NEGOCIO_DEMO } from "./datos-demo"
import { linkWhatsApp } from "../constantes"
import { TEMA_OSCURO_FORZADO } from "../tema-oscuro-forzado"

export const metadata: Metadata = { title: "Demo — Nelyx" }

const NAV = [
  { href: "/presentacion/demo/resumen", icon: "◈", label: "Resumen" },
  { href: "/presentacion/demo/venta", icon: "🛒", label: "Venta" },
  { href: "/presentacion/demo/caja", icon: "▤", label: "Caja" },
  { href: "/presentacion/demo/productos", icon: "▣", label: "Productos" },
  { href: "/presentacion/demo/clientes", icon: "◉", label: "Clientes" },
]

export default function DemoLayout({ children }: { children: React.ReactNode }) {
  return (
    <AvisoDemoProvider>
      <div className="flex h-dvh overflow-hidden" style={{ ...TEMA_OSCURO_FORZADO, backgroundColor: "var(--c-bg)" }}>
        {/* ── Sidebar (misma estructura visual que el dashboard real,
            pero con datos y navegación 100% locales a esta demo) ── */}
        <aside
          className="hidden md:flex flex-col w-60 shrink-0 border-r px-3 py-4 gap-1 overflow-y-auto"
          style={{ background: "var(--c-sidebar)", borderColor: "var(--c-border)" }}
        >
          <div className="px-2 pb-4">
            <p className="text-sm font-bold" style={{ color: "var(--c-text)" }}>Nelyx</p>
            <p className="text-[11px] mt-0.5" style={{ color: "var(--c-text3)" }}>{NEGOCIO_DEMO}</p>
          </div>
          {NAV.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="flex items-center gap-3 px-3 py-2 rounded-xl text-sm transition-colors hover:bg-[var(--c-hover)]"
              style={{ color: "var(--c-text2)" }}
            >
              <span className="w-5 text-center">{item.icon}</span>
              <span>{item.label}</span>
            </Link>
          ))}
          <div className="mt-auto pt-4">
            <a
              href={linkWhatsApp()}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl text-sm font-semibold text-white"
              style={{ background: "#25D366" }}
            >
              💬 Crear mi cuenta real
            </a>
          </div>
        </aside>

        <div className="flex-1 flex flex-col min-w-0 min-h-0 overflow-hidden">
          {/* ── Topbar con el aviso de que esto es una demo ── */}
          <header
            className="flex items-center justify-between gap-3 px-4 py-3 border-b shrink-0"
            style={{ background: "var(--c-sidebar)", borderColor: "var(--c-border)" }}
          >
            <div className="flex items-center gap-2 min-w-0">
              <span
                className="text-[10px] font-bold uppercase tracking-wide px-2 py-1 rounded-md shrink-0"
                style={{ background: "var(--c-warning-muted)", color: "var(--c-warning)" }}
              >
                Demo pública
              </span>
              <p className="text-xs truncate hidden sm:block" style={{ color: "var(--c-text3)" }}>
                Datos de ejemplo — ningún cambio se guarda
              </p>
            </div>
            <Link
              href="/presentacion"
              className="text-xs font-medium shrink-0"
              style={{ color: "var(--c-primary)" }}
            >
              ← Volver
            </Link>
          </header>

          <main className="flex-1 overflow-y-auto p-4 md:p-6">{children}</main>

          {/* ── Nav inferior en celular (la sidebar se esconde en md-) ── */}
          <nav
            className="md:hidden flex items-center justify-between border-t px-1 py-1.5 shrink-0"
            style={{ background: "var(--c-sidebar)", borderColor: "var(--c-border)" }}
          >
            {NAV.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className="flex-1 flex flex-col items-center gap-0.5 py-1.5 rounded-lg text-[10px]"
                style={{ color: "var(--c-text3)" }}
              >
                <span className="text-base">{item.icon}</span>
                <span>{item.label}</span>
              </Link>
            ))}
          </nav>
        </div>
      </div>
    </AvisoDemoProvider>
  )
}
