import Link from "next/link"
import { linkWhatsApp, INSTAGRAM_URL, GOOGLE_REVIEW_URL } from "./constantes"

// Login siempre en app.nelyx.cl, nunca en el dominio de marketing: la sesión
// se guarda como cookie del host exacto que la crea, así que iniciar sesión
// acá dejaría al usuario "logueado" en nelyx.cl pero sin esa cookie en
// app.nelyx.cl, donde el middleware lo manda después (ver middleware.ts).
const URL_APP = process.env.NEXT_PUBLIC_APP_URL || "https://app.nelyx.cl"

// Nav y footer compartidos entre la landing principal (app/presentacion/page.tsx)
// y las páginas por rubro (app/presentacion/para/*) — antes vivían duplicados
// inline en cada página; se extrajeron acá al pasar a usarse en más de un lugar.
export function NavLanding() {
  return (
    <>
      {/* Sombra fija (no animada) detrás de los CTA, y la fuente de los
          títulos (más "técnica" que el Inter del resto de la app) — ambos
          selectores globales, por eso basta con declararlos una vez acá
          aunque el nav se monte en varias páginas. */}
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Space+Grotesk:wght@500;600;700&display=swap');
        .font-display { font-family: 'Space Grotesk', 'Inter', -apple-system, BlinkMacSystemFont, sans-serif; }
        .cta-glow-verde { box-shadow: 0 8px 24px rgba(37,211,102,0.25); }
        .cta-glow-celeste { box-shadow: 0 4px 16px rgba(56,189,248,0.12); }
      `}</style>
      <nav className="w-full max-w-6xl flex items-center justify-between py-2">
        <Link href="/presentacion">
          <img src="/nelyx-logotipo-sinfondo.png" alt="Nelyx" className="h-9 sm:h-11 object-contain" />
        </Link>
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
    </>
  )
}

// Enlaces a las páginas por rubro — en el footer de toda la landing (acá) para
// que Google las descubra por enlace interno, además de por el sitemap, y
// para que quien llega a una le quede fácil ver que Nelyx sirve a los otros
// rubros también.
const RUBROS_FOOTER = [
  { href: "/presentacion/para/almacenes", label: "Para almacenes" },
  { href: "/presentacion/para/botillerias", label: "Para botillerías" },
  { href: "/presentacion/para/ferreterias", label: "Para ferreterías" },
]

export function FooterLanding() {
  return (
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
              {RUBROS_FOOTER.map((r) => (
                <li key={r.href}><Link href={r.href} className="transition-opacity hover:opacity-80">{r.label}</Link></li>
              ))}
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
  )
}
