"use client"
import { useEffect, useRef, useState } from "react"
import Image from "next/image"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { linkWhatsApp, GOOGLE_REVIEW_URL } from "./constantes"
import { FUNCIONES } from "./vista-funciones"
import { RUBROS } from "./para/datos-rubros"
import { ACENTOS } from "./para/acentos-rubros"

// Acento de color por slug de rubro — solo para el puntito del dropdown
// "Rubros" del nav (ver acentos-rubros.ts), no se repite la lista completa
// de datos-rubros.ts acá.
const ACENTO_POR_SLUG = Object.fromEntries(RUBROS.map((r) => [r.slug, r.acento])) as Record<string, keyof typeof ACENTOS>

// Login siempre en app.nelyx.cl, nunca en el dominio de marketing: la sesión
// se guarda como cookie del host exacto que la crea, así que iniciar sesión
// acá dejaría al usuario "logueado" en nelyx.cl pero sin esa cookie en
// app.nelyx.cl, donde el middleware lo manda después (ver middleware.ts).
const URL_APP = process.env.NEXT_PUBLIC_APP_URL || "https://app.nelyx.cl"

// Enlaces a las páginas por rubro — reutilizados acá (menú "Rubros") y en el
// footer, para que Google los descubra por enlace interno además de por el
// sitemap, y para que quien llega a una página le quede fácil ver que Nelyx
// sirve a los otros rubros también.
const RUBROS_FOOTER = [
  { slug: "almacenes", href: "/presentacion/para/almacenes", label: "Para almacenes" },
  { slug: "botillerias", href: "/presentacion/para/botillerias", label: "Para botillerías" },
  { slug: "ferreterias", href: "/presentacion/para/ferreterias", label: "Para ferreterías" },
]

// Links simples (sin submenú) del nav principal. "Inicio" y "Beneficios" ya
// no van acá (pedido explícito): el logo ya lleva a /presentacion y la
// sección de beneficios no necesita su propio enlace de nav.
const NAV_LINKS = [
  { href: "/presentacion/precios", label: "Precios" },
  { href: "/blog", label: "Blog" },
]

// Nav y footer compartidos entre la landing principal (app/presentacion/page.tsx)
// y las páginas por rubro (app/presentacion/para/*) — antes vivían duplicados
// inline en cada página; se extrajeron acá al pasar a usarse en más de un lugar.
// Client component porque los menús "Funciones"/"Rubros" y el menú de celular
// necesitan estado — antes el nav no tenía nada interactivo.
export function NavLanding() {
  const [abierto, setAbierto] = useState<"funciones" | "rubros" | null>(null)
  const [menuCelular, setMenuCelular] = useState(false)
  const pathname = usePathname()
  const enPaginaRubro = pathname?.startsWith("/presentacion/para/") ?? false
  const overlayMenuRef = useRef<HTMLDivElement>(null)

  // Bloquea el scroll de la página mientras el menú de celular está abierto
  // — ahora que es un overlay a pantalla completa (pedido explícito, ver
  // referencia nss.cl), sin esto el fondo detrás se movía junto al dedo al
  // intentar scrollear la lista de opciones.
  useEffect(() => {
    if (!menuCelular) return
    const original = document.body.style.overflow
    document.body.style.overflow = "hidden"
    return () => { document.body.style.overflow = original }
  }, [menuCelular])

  // El overlay queda siempre montado (para animar su alto, ver comentario
  // más abajo) y cuando está "cerrado" solo se encoge con grid-template-rows
  // — aria-hidden por sí solo no saca del tabulado a los links/botones de
  // adentro (Lighthouse lo marca: "aria-hidden contiene descendientes
  // seleccionables"). `inert` sí lo hace — bloquea foco e interacción de
  // todo el subárbol — pero @types/react no lo tipa como boolean en esta
  // versión y React 18 no lo trata como atributo booleano nativo (si se le
  // pasa `true` lo descarta con un warning), así que se setea a mano sobre
  // el DOM en vez de como prop JSX.
  useEffect(() => {
    if (overlayMenuRef.current) overlayMenuRef.current.inert = !menuCelular
  }, [menuCelular])

  return (
    <>
      {/* Sombra fija (no animada) detrás de los CTA — selector global, por
          eso basta con declararlo una vez acá aunque el nav se monte en
          varias páginas. La fuente de los títulos (antes Space Grotesk,
          cargada con un @import suelto acá mismo) ahora es la utilidad
          Tailwind font-heading (Plus Jakarta Sans vía next/font/google en
          app/layout.tsx, ver tailwind.config.js). */}
      <style>{`
        .cta-glow-verde { box-shadow: 0 8px 24px rgba(37,211,102,0.25); }
        .cta-glow-celeste { box-shadow: 0 4px 16px rgba(56,189,248,0.12); }
      `}</style>

      {/* Overlay transparente para cerrar un menú desplegable al tocar afuera,
          sin necesitar un listener global de click. */}
      {abierto && (
        <button
          aria-hidden
          tabIndex={-1}
          className="fixed inset-0 z-40 cursor-default"
          onClick={() => setAbierto(null)}
        />
      )}

      {/* Franja superior con fondo propio (sin la cuadrícula de FondoAnimado
          detrás): referencia pedida para que el encabezado se note separado
          del resto del fondo, con una línea divisoria nítida (no un
          degradé) como en la referencia. Full-bleed (igual que las franjas
          de "Cómo funciona"/FAQ) y con su propio padding horizontal porque,
          al salir del <main>, pierde el px-5 que tenía éste. */}
      <div
        className="relative w-full px-5 bg-[#070B14]/80 backdrop-blur-md border-b border-white/10"
        style={{
          width: "100vw",
          marginInline: "calc(50% - 50vw)",
          // Por encima del overlay que cierra los menús desplegables (z-40,
          // ver más abajo) — si no, ese overlay queda arriba de todo el nav
          // (incluido el dropdown abierto) y los clicks en Funciones/Rubros
          // lo cierran en vez de navegar al link de abajo.
          zIndex: 45,
        }}
      >
      <nav className="relative w-full max-w-7xl mx-auto flex items-center justify-between py-3" style={{ zIndex: 50 }}>
        <Link href="/presentacion" className="shrink-0">
          {/* Logo más chico que antes (h-12/h-16 quedaba enorme al lado de
              los links del nav) — referencia pedida: su alto debe rondar
              1.5-2x el alto de la línea de texto de los links, no 3x. */}
          <Image src="/nelyx-logotipo-sinfondo.png" alt="Nelyx" width={657} height={157} priority className="h-7 sm:h-8 w-auto object-contain" />
        </Link>

        {/* Todo lo demás agrupado a la derecha (pedido explícito): antes el
            logo+links iban juntos a la izquierda y las acciones solas a la
            derecha, dejando el logo como único elemento aislado en el otro
            extremo del nav — acá el <nav> vuelve a justify-between pero con
            solo 2 hijos (logo y este bloque), no 3 esparcidos. */}
        <div className="flex items-center gap-2 sm:gap-5">
          <div className="hidden lg:flex items-center gap-1 text-sm font-medium" style={{ color: "#CBD5E1" }}>
            <MenuDesplegable
              label="Funciones"
              abierto={abierto === "funciones"}
              onToggle={() => setAbierto(abierto === "funciones" ? null : "funciones")}
            >
              {FUNCIONES.map((f) => (
                <Link
                  key={f.id}
                  href={f.href}
                  onClick={() => setAbierto(null)}
                  className="flex items-center gap-2 px-3 py-2 rounded-lg text-sm transition-colors hover:bg-white/5"
                  style={{ color: "#CBD5E1" }}
                >
                  <f.icon className="w-4 h-4 shrink-0" />{f.label}
                </Link>
              ))}
            </MenuDesplegable>

            <MenuDesplegable
              label="Rubros"
              abierto={abierto === "rubros"}
              activo={enPaginaRubro}
              onToggle={() => setAbierto(abierto === "rubros" ? null : "rubros")}
            >
              {RUBROS_FOOTER.map((r) => {
                const activoItem = pathname === r.href
                return (
                  <Link
                    key={r.href}
                    href={r.href}
                    onClick={() => setAbierto(null)}
                    className="group flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm transition-colors hover:bg-white/5"
                    style={{ color: activoItem ? "#fff" : "#CBD5E1" }}
                  >
                    <span className={`w-1.5 h-1.5 rounded-full shrink-0 transition-opacity ${ACENTOS[ACENTO_POR_SLUG[r.slug]].dot} ${activoItem ? "opacity-100" : "opacity-0 group-hover:opacity-100"}`} />
                    {r.label}
                  </Link>
                )
              })}
            </MenuDesplegable>

            <Link href="/presentacion/precios" className="px-3 py-2 rounded-lg transition-colors hover:text-white">Precios</Link>
            <Link href="/blog" className="px-3 py-2 rounded-lg transition-colors hover:text-white">Blog</Link>
          </div>

          {/* Línea divisoria entre la navegación y las acciones — solo
              visible junto con los links de escritorio (lg). */}
          <div className="hidden lg:block w-px h-5" style={{ background: "rgba(255,255,255,0.14)" }} />

          <a
            href={`${URL_APP}/auth/login`}
            className="hidden sm:inline-flex items-center text-sm font-medium border border-white/15 bg-white/5 hover:bg-white/10 text-white rounded-lg px-4 py-2 transition-colors"
          >
            Iniciar sesión
          </a>

          {/* Antes había acá un botón "Prueba gratis" que iba al mismo
              WhatsApp que el CTA del hero (pedido explícito: un solo CTA de
              WhatsApp en todo el encabezado, no repetido en navbar + hero).
              Se sacó para no competir con el del hero ni ocupar espacio del
              encabezado en celular; el cierre de la página mantiene su
              propio CTA de WhatsApp para quien ya scrolleó hasta el final. */}

          {/* Botón de menú de celular/tablet — el nav completo de escritorio
              recién se muestra desde lg (1024px); abajo de eso se colapsa acá. */}
          <button
            type="button"
            aria-label={menuCelular ? "Cerrar menú" : "Abrir menú"}
            aria-expanded={menuCelular}
            onClick={() => {
              setMenuCelular((v) => !v)
              setAbierto(null)
            }}
            className="lg:hidden w-9 h-9 flex items-center justify-center rounded-lg border"
            style={{ borderColor: "rgba(255,255,255,0.15)", color: "#CBD5E1" }}
          >
            {menuCelular ? "✕" : "☰"}
          </button>
        </div>
      </nav>

      </div>

      {/* Overlay de celular/tablet — a pantalla completa (pedido explícito,
          referencia nss.cl: antes era una caja chica y redondeada debajo
          del nav que dejaba ver el fondo oscuro del Hero asomando detrás).
          Siempre montado (no solo cuando está abierto) para animar su alto
          con grid-template-rows en vez de aparecer de golpe — mismo truco
          que antes (0fr/1fr + overflow-hidden en el hijo), pero ahora sobre
          un contenedor fixed inset-0: con el row en 0fr el hijo (que lleva
          el fondo) no tiene alto visible y pointer-events-none desvincula
          los clicks, y en 1fr toma el alto completo del viewport fijo,
          revelándose de arriba hacia abajo como pidió el usuario. Los
          acordeones "Funciones"/"Rubros" (AcordeonMovil) solo tocan su
          propio estado `abierto` — nunca `menuCelular` — así que
          expandirlos no cierra el panel. */}
      <div
        ref={overlayMenuRef}
        className={`fixed inset-0 z-[60] lg:hidden grid transition-[grid-template-rows] duration-300 ease-out ${menuCelular ? "pointer-events-auto" : "pointer-events-none"}`}
        style={{ gridTemplateRows: menuCelular ? "1fr" : "0fr" }}
        aria-hidden={!menuCelular}
      >
        <div className="overflow-hidden flex flex-col" style={{ background: "#0A1530" }}>
          <div className="flex items-center justify-between px-5 py-3 border-b shrink-0" style={{ borderColor: "rgba(255,255,255,0.1)" }}>
            <Link href="/presentacion" onClick={() => setMenuCelular(false)} className="shrink-0">
              <Image src="/nelyx-logotipo-sinfondo.png" alt="Nelyx" width={657} height={157} className="h-7 sm:h-8 w-auto object-contain" />
            </Link>
            <button
              type="button"
              aria-label="Cerrar menú"
              onClick={() => setMenuCelular(false)}
              className="w-9 h-9 flex items-center justify-center rounded-lg border"
              style={{ borderColor: "rgba(255,255,255,0.15)", color: "#CBD5E1" }}
            >
              ✕
            </button>
          </div>

          {/* Scroll propio: con el panel ocupando toda la pantalla, si los
              acordeones abiertos no caben, scrollea acá adentro en vez de
              desbordar la pantalla (mismo patrón que nss.cl). */}
          <div className="flex-1 overflow-y-auto px-3 py-3">
            {NAV_LINKS.map((l) => (
              <Link
                key={l.href}
                href={l.href}
                onClick={() => setMenuCelular(false)}
                className="block px-3 py-2.5 rounded-lg text-sm font-medium"
                style={{ color: "#CBD5E1" }}
              >
                {l.label}
              </Link>
            ))}
            <AcordeonMovil
              label="Funciones"
              abierto={abierto === "funciones"}
              onToggle={() => setAbierto(abierto === "funciones" ? null : "funciones")}
            >
              {FUNCIONES.map((f) => (
                <Link key={f.id} href={f.href} onClick={() => setMenuCelular(false)} className="py-1.5 text-sm flex items-center gap-2" style={{ color: "#94A3B8" }}>
                  <f.icon className="w-4 h-4 shrink-0" /> {f.label}
                </Link>
              ))}
            </AcordeonMovil>
            <AcordeonMovil
              label="Rubros"
              abierto={abierto === "rubros"}
              onToggle={() => setAbierto(abierto === "rubros" ? null : "rubros")}
            >
              {RUBROS_FOOTER.map((r) => (
                <Link key={r.href} href={r.href} onClick={() => setMenuCelular(false)} className="py-1.5 text-sm flex items-center gap-2" style={{ color: pathname === r.href ? "#fff" : "#94A3B8" }}>
                  <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${ACENTOS[ACENTO_POR_SLUG[r.slug]].dot}`} />
                  {r.label}
                </Link>
              ))}
            </AcordeonMovil>

            {/* "Iniciar sesión" queda oculto en el nav de escritorio bajo sm
                (hidden sm:inline); sin esto, en celular angosto no había forma
                de llegar a login salvo adivinando la URL. */}
            <a
              href={`${URL_APP}/auth/login`}
              className="block px-3 py-2.5 rounded-lg text-sm font-medium border-t mt-1 pt-3"
              style={{ color: "#CBD5E1", borderColor: "rgba(255,255,255,0.08)" }}
            >
              Iniciar sesión
            </a>
          </div>
        </div>
      </div>
    </>
  )
}

function AcordeonMovil({
  label,
  abierto,
  onToggle,
  children,
}: {
  label: string
  abierto: boolean
  onToggle: () => void
  children: React.ReactNode
}) {
  return (
    <div className="px-3">
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={abierto}
        className="w-full flex items-center justify-between py-2.5 text-sm font-medium"
        style={{ color: "#CBD5E1" }}
      >
        {label}
        <span className="text-[10px] transition-transform duration-200" style={{ transform: abierto ? "rotate(180deg)" : undefined }}>▾</span>
      </button>
      <div className="grid transition-[grid-template-rows] duration-200 ease-out" style={{ gridTemplateRows: abierto ? "1fr" : "0fr" }}>
        <div className="overflow-hidden">
          <div className="pb-2 ml-2 flex flex-col gap-1">{children}</div>
        </div>
      </div>
    </div>
  )
}

function MenuDesplegable({
  label,
  abierto,
  activo = false,
  onToggle,
  children,
}: {
  label: string
  abierto: boolean
  activo?: boolean
  onToggle: () => void
  children: React.ReactNode
}) {
  return (
    <div className="relative">
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={abierto}
        className={`flex items-center gap-1 px-3 py-1.5 rounded-lg transition-colors hover:text-white ${activo ? "bg-white/10 text-white" : ""}`}
      >
        {label}
        <span className="text-[10px] transition-transform" style={{ transform: abierto ? "rotate(180deg)" : undefined }}>▾</span>
      </button>
      {abierto && (
        <div
          className="absolute top-full left-0 mt-1 min-w-[12rem] rounded-xl border p-2 shadow-2xl"
          style={{ background: "#0B1120", borderColor: "rgba(255,255,255,0.1)", zIndex: 50 }}
        >
          {children}
        </div>
      )}
    </div>
  )
}

// Mismo fondo oscuro y grilla sutil que cierre-contacto.tsx (sin destellos de
// color, acá no hacen falta) para que la franja final de la página —ese
// bloque + este footer— se sienta continua, sin quiebre de color entre
// ambos aunque sean dos componentes separados (este también se usa solo,
// sin CierreContacto antes, en las páginas por rubro).
export function FooterLanding() {
  return (
    <footer className="relative w-full" style={{ width: "100vw", marginInline: "calc(50% - 50vw)", background: "#070B14", zIndex: 1 }}>
      <div className="absolute inset-0 pointer-events-none" aria-hidden="true" style={{
        backgroundImage:
          "linear-gradient(rgba(148,197,255,0.05) 1px, transparent 1px), linear-gradient(90deg, rgba(148,197,255,0.05) 1px, transparent 1px)",
        backgroundSize: "42px 42px",
        maskImage: "radial-gradient(ellipse 80% 100% at 50% 0%, black 30%, transparent 85%)",
        WebkitMaskImage: "radial-gradient(ellipse 80% 100% at 50% 0%, black 30%, transparent 85%)",
      }} />

      <div className="relative max-w-6xl mx-auto px-4 sm:px-6 pt-12 pb-8 border-t border-white/10 flex flex-col md:flex-row md:justify-between gap-10">
        <div className="shrink-0">
          <Image src="/nelyx-logotipo-sinfondo.png" alt="Nelyx" width={657} height={157} className="h-7 w-auto object-contain" />
        </div>

        <div className="grid grid-cols-3 gap-4 sm:gap-12 md:gap-16">
          <div>
            <p className="text-sm font-semibold text-white mb-3 font-sans">Producto</p>
            <ul className="space-y-2 text-sm font-sans" style={{ color: "#94A3B8" }}>
              <li><Link href="/presentacion/demo" className="hover:text-white transition-colors">Ver cómo funciona</Link></li>
              <li><Link href="/presentacion/precios" className="hover:text-white transition-colors">Precios</Link></li>
              <li><Link href="/blog" className="hover:text-white transition-colors">Blog</Link></li>
              <li><a href={`${URL_APP}/auth/login`} className="hover:text-white transition-colors">Iniciar sesión</a></li>
              {/* Oculto solo mientras GOOGLE_REVIEW_URL esté vacío (ver constantes.ts) */}
              {GOOGLE_REVIEW_URL && (
                <li>
                  <a href={GOOGLE_REVIEW_URL} target="_blank" rel="noopener noreferrer" className="hover:text-white transition-colors">
                    Déjanos tu reseña ⭐
                  </a>
                </li>
              )}
            </ul>
          </div>
          <div>
            <p className="text-sm font-semibold text-white mb-3 font-sans">Rubros</p>
            <ul className="space-y-2 text-sm font-sans" style={{ color: "#94A3B8" }}>
              {RUBROS_FOOTER.map((r) => (
                <li key={r.href}><Link href={r.href} className="hover:text-white transition-colors">{r.label}</Link></li>
              ))}
            </ul>
          </div>
          <div>
            <p className="text-sm font-semibold text-white mb-3 font-sans">Legal</p>
            <ul className="space-y-2 text-sm font-sans" style={{ color: "#94A3B8" }}>
              <li><Link href="/legal/privacidad" className="hover:text-white transition-colors">Privacidad</Link></li>
              <li><Link href="/legal/terminos" className="hover:text-white transition-colors">Términos</Link></li>
              <li>
                <a href={linkWhatsApp()} target="_blank" rel="noopener noreferrer" className="hover:text-white transition-colors">
                  Hablar por WhatsApp
                </a>
              </li>
            </ul>
          </div>
        </div>
      </div>

      <div className="relative max-w-6xl mx-auto px-4 sm:px-6 border-t border-white/10 mt-10 pt-6 pb-6 text-center text-xs font-sans" style={{ color: "#475569" }}>
        Nelyx © {new Date().getFullYear()}
      </div>
    </footer>
  )
}
