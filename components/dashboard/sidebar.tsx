"use client"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { useState, useEffect } from "react"
import { ChevronLeft } from "lucide-react"
import { tieneAcceso, esSoloLectura } from "@/lib/permisos"
import { contarNoLeidosAdmin } from "@/app/actions/soporte-acciones"
import { contarNuevasSugerenciasAdmin } from "@/app/actions/sugerencias-acciones"
import { useNavegacionPendiente } from "@/components/dashboard/navegacion-provider"

// Click normal (sin modificadores) de un link del Sidebar: navega a través
// de navegarA (ver navegacion-provider.tsx) en vez de dejar que el <Link>
// maneje la transición por su cuenta — necesario para que el estado
// "cargando módulo" sobreviva aunque el <Link> que el usuario tocó se
// desmonte a mitad de camino (pasa con la vista previa flotante del riel
// colapsado, que se cierra sola al sacar el mouse). Ctrl/Cmd/Shift/clic
// derecho/clic de rueda se dejan pasar sin interceptar, para no romper
// "abrir en pestaña nueva" y el resto de los atajos nativos del navegador.
function esClickNormal(e: React.MouseEvent) {
  return !e.defaultPrevented && e.button === 0 && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey
}

const NAV_PRINCIPAL = [
  { href: "/dashboard/resumen",     icon: "◈", label: "Resumen",     activo: true, moduloKey: "resumen" },
  { href: "/dashboard/venta",       icon: "🛒", label: "Venta",       activo: true, moduloKey: "venta" },
  { href: "/dashboard/movimientos/nuevo", matchHref: "/dashboard/movimientos", icon: "⇄", label: "Movimientos", activo: true, moduloKey: "movimientos" },
  { href: "/dashboard/caja",        icon: "▤", label: "Caja",        activo: true, moduloKey: "caja" },
  { href: "/dashboard/productos",   icon: "▣", label: "Productos",   activo: true, moduloKey: "productos" },
  { href: "/dashboard/deudas",      icon: "◎", label: "Deudas",      activo: true, moduloKey: "deudas" },
  { href: "/dashboard/alertas",     icon: "🔔", label: "Alertas",     activo: true, moduloKey: "alertas" },
  { href: "/dashboard/costos-fijos", icon: "🏠", label: "Costos fijos",activo: true, moduloKey: "costos-fijos" },
]
const NAV_FINANZAS = [
  { href: "/dashboard/clientes", icon: "◉", label: "Clientes", activo: true, moduloKey: "clientes" },
  { href: "/dashboard/proveedores", icon: "◈", label: "Proveedores", activo: true, moduloKey: "proveedores" },
  { href: "/dashboard/cuentas-cobrar", icon: "⊙", label: "Cuentas cobrar", activo: true, moduloKey: "cuentas-cobrar" },
  { href: "/dashboard/reportes", icon: "▦", label: "Reportes", activo: true, moduloKey: "reportes" },
]
const NAV_EXTRA = [
  { href: "/dashboard/calendario", icon: "📅", label: "Calendario", activo: true, moduloKey: "calendario" },
  { href: "/dashboard/aprende", icon: "📚", label: "Aprende",    activo: true, moduloKey: "aprende" },
  { href: "/dashboard/configuracion", icon: "⚙️", label: "Configuración", activo: true, moduloKey: "configuracion" },
]

type NavItemProps = { href: string; matchHref?: string; icon: string; label: string; badge?: string; activo?: boolean; collapsed?: boolean; moduloKey?: string; modulosPermitidos?: string[] | null }

function NavItem({ href, matchHref, icon, label, badge, activo, collapsed, moduloKey, modulosPermitidos }: NavItemProps) {
  const pathname = usePathname()
  const { navegarA } = useNavegacionPendiente()
  // matchHref: para Movimientos, el link va directo al formulario (como
  // Venta) pero el ítem debe seguir "activo" también al ver el historial
  // (/dashboard/movimientos) — sin esto, el resaltado del sidebar se perdía
  // apenas se entraba al historial desde cualquier otro lado de la app.
  const base = matchHref ?? href
  const isActive = pathname === base || (base !== "#" && pathname.startsWith(base + "/"))
  const sinPermiso = !!moduloKey && !tieneAcceso(modulosPermitidos, moduloKey)
  const soloLectura = !!moduloKey && esSoloLectura(modulosPermitidos, moduloKey)

  // Un módulo sin permiso se oculta del todo, no se muestra "candado" — el
  // dueño decide qué módulos existen para cada empleado, y mostrar el
  // nombre de un módulo bloqueado ya revela información que el dueño puede
  // no querer que ese empleado sepa que existe.
  if (sinPermiso) return null

  if (!activo || badge === "Pronto") {
    return (
      <div className="flex items-center gap-3 px-3 py-2 rounded-xl text-xs text-[var(--c-text4)] cursor-not-allowed select-none">
        <span className="text-sm w-5 text-center opacity-30">{icon}</span>
        {!collapsed && (
          <>
            <span className="flex-1">{label}</span>
            {badge && (
              <span className="text-[10px] px-2 py-0.5 rounded-full bg-[var(--c-card2)] text-[var(--c-text4)] border border-[var(--c-border2)] font-medium">
                {badge}
              </span>
            )}
          </>
        )}
      </div>
    )
  }

  return (
    <Link href={href} prefetch={false}
      onClick={e => { if (esClickNormal(e)) { e.preventDefault(); navegarA(href) } }}
      className={`flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs font-medium transition-all group ${
        isActive
          ? "bg-sky-500/10 text-sky-400 border border-sky-500/20 shadow-sm"
          : "text-[var(--c-text2)] hover:text-[var(--c-text)] hover:bg-[var(--c-card2)]"
      }`}>
      <span className={`text-sm w-5 text-center ${isActive ? "text-sky-400" : "text-[var(--c-text3)] group-hover:text-[var(--c-text2)]"}`}>
        {icon}
      </span>
      {!collapsed && <span className="flex-1">{label}</span>}
      {!collapsed && soloLectura && <span className="text-[10px] text-[var(--c-text4)]" title="Solo puedes ver, no modificar">👁</span>}
      {!collapsed && isActive && <span className="w-1.5 h-1.5 rounded-full bg-sky-400" />}
    </Link>
  )
}

function SectionLabel({ label, collapsed }: { label: string; collapsed: boolean }) {
  return !collapsed
    ? <p className="text-[10px] text-[var(--c-text4)] uppercase tracking-widest font-semibold px-3 pt-5 pb-1.5">{label}</p>
    : <div className="h-3" />
}

export function Sidebar({ userRole, modulosPermitidos, esEmpleado }: { userRole: string; modulosPermitidos?: string[] | null; esEmpleado?: boolean }) {
  // Arranca siempre colapsado (solo íconos) en tablet y desktop — igual que
  // Chipax: el estado de reposo es el riel angosto, y recién al pasar el
  // mouse por encima aparece la vista previa con las etiquetas (ver
  // hoverExpanded más abajo). El usuario puede fijarlo expandido en
  // cualquier momento con el botón de siempre.
  const [collapsed, setCollapsed] = useState(true)
  const [mobileOpen, setMobileOpen] = useState(false)
  // Vista previa flotante al pasar el mouse por encima del riel colapsado
  // (solo escritorio/tablet) — igual que Chipax: el riel se queda en su
  // mismo ancho angosto (el contenido de la página no se mueve ni un
  // píxel), y por encima aparece una versión expandida con las etiquetas,
  // que se cierra sola al sacar el mouse.
  const [hoverExpanded, setHoverExpanded] = useState(false)
  const [noLeidosSoporte, setNoLeidosSoporte] = useState(0)
  const [nuevasSugerencias, setNuevasSugerencias] = useState(0)
  const pathname = usePathname()
  const { navegarA } = useNavegacionPendiente()

  // Cierra el menú móvil apenas cambia la ruta — sin esto, al tocar un
  // módulo desde el celular el menú se quedaba abierto encima de la
  // pantalla nueva en vez de cerrarse solo.
  //
  // OJO: la vista previa flotante (hoverExpanded) NO se cierra acá a
  // propósito. usePathname() cambia apenas Next.js hace commit de la
  // navegación — bastante antes de que el contenido de la página nueva
  // termine de cargar — así que cerrarla en este efecto hacía que la
  // vista previa desapareciera de golpe (incluso con el mouse todavía
  // encima) y dejara ver, por una fracción de segundo, la página VIEJA
  // (o el spinner de carga) de atrás, antes de que recién ahí apareciera
  // la página nueva. Dejarla cerrarse solo con onMouseLeave evita ese
  // parpadeo: se queda tapando todo hasta que el usuario saca el mouse,
  // momento en el que la navegación ya terminó en la gran mayoría de los casos.
  useEffect(() => { setMobileOpen(false) }, [pathname])

  // Número de mensajes de clientes sin leer, junto a "Soporte NELYX" — mismo
  // patrón de polling que ya usa el widget de soporte del lado del cliente.
  // Se marcan como leídos al abrir esa conversación (en /admin/soporte), así
  // que acá solo hace falta volver a consultar el total cada cierto tiempo.
  useEffect(() => {
    if (userRole !== "ADMIN" || esEmpleado) return
    let activo = true
    async function chequear() {
      const n = await contarNoLeidosAdmin().catch(() => 0)
      if (activo) setNoLeidosSoporte(n)
    }
    chequear()
    const interval = setInterval(chequear, 20000)
    return () => { activo = false; clearInterval(interval) }
  }, [userRole, esEmpleado])

  // Mismo patrón, para el número junto a "Sugerencias" — cuántas siguen
  // en estado "nueva" (sin que Nelyx las haya revisado todavía).
  useEffect(() => {
    if (userRole !== "ADMIN" || esEmpleado) return
    let activo = true
    async function chequear() {
      const n = await contarNuevasSugerenciasAdmin().catch(() => 0)
      if (activo) setNuevasSugerencias(n)
    }
    chequear()
    const interval = setInterval(chequear, 20000)
    return () => { activo = false; clearInterval(interval) }
  }, [userRole, esEmpleado])

  const SidebarContent = ({ isMobile = false, forceExpanded = false }: { isMobile?: boolean; forceExpanded?: boolean }) => {
    // efectivo: si este render debe verse "colapsado" (solo íconos) — nunca
    // en mobile, y nunca en la vista previa flotante (forceExpanded), que
    // siempre muestra todo aunque el riel real esté colapsado debajo.
    const efectivo = !isMobile && collapsed && !forceExpanded
    // mostrarControles: los botones de expandir/ocultar menú solo tienen
    // sentido en los dos renders "reales" (riel colapsado o sidebar
    // expandido) — en la vista previa flotante no aportan nada, ya que es
    // temporal y se cierra sola al sacar el mouse.
    const mostrarControles = !isMobile && !forceExpanded
    return (
    <>
      <div className={`px-4 py-5 border-b border-[var(--c-border2)] flex items-center ${efectivo ? "justify-center" : "justify-between"}`}>
        {!efectivo && (
          <>
            <img src="/logos/sidebar-wordmark-dark.png" alt="Nelyx" className="logo-dark h-7 sm:h-8 w-auto max-w-[150px] object-contain flex-shrink-0" />
            <img src="/logos/sidebar-wordmark-light.png" alt="Nelyx" className="logo-light h-7 sm:h-8 w-auto max-w-[150px] object-contain flex-shrink-0" />
          </>
        )}
        {mostrarControles && efectivo && (
          // El propio ícono expande el menú — así no compite por espacio
          // con un botón aparte dentro de una franja de apenas 64px, que
          // es justo lo que hacía que el botón de abrir quedara sin
          // espacio y pareciera "desaparecido".
          <button onClick={() => setCollapsed(false)} title="Expandir menú" className="p-1 rounded-lg hover:bg-[var(--c-card2)] transition-colors">
            <img src="/icon-x.png" alt="Expandir menú" className="logo-dark w-8 h-8 object-contain" />
            <img src="/icon-x-light.png" alt="Expandir menú" className="logo-light w-8 h-8 object-contain" />
          </button>
        )}
        {mostrarControles && !efectivo && (
          // Sin fondo ni caja a propósito — solo la flecha, para que lea
          // como un control sutil de la cabecera y no como un botón más.
          // El color usa las mismas variables de texto que el resto del
          // sidebar, así que ya se adapta solo: más clara en modo oscuro,
          // más oscura en modo claro.
          <button onClick={() => setCollapsed(true)} title="Ocultar menú" aria-label="Ocultar menú"
            className="ml-auto flex items-center justify-center w-6 h-6 text-[var(--c-text4)] hover:text-[var(--c-text2)] transition-all duration-200 hover:-translate-x-0.5">
            <ChevronLeft className="w-4 h-4" strokeWidth={2.5} />
          </button>
        )}
        {isMobile && (
          <button onClick={() => setMobileOpen(false)} className="text-[var(--c-text3)] hover:text-[var(--c-text)] text-lg w-8 h-8 flex items-center justify-center rounded-lg hover:bg-[var(--c-card2)]">×</button>
        )}
      </div>

      <nav className="flex-1 px-2 py-2 overflow-y-auto space-y-0.5">
        <SectionLabel label="Principal" collapsed={efectivo} />
        {NAV_PRINCIPAL.map(item => <NavItem key={item.href} {...item} collapsed={efectivo} modulosPermitidos={modulosPermitidos} />)}

        <SectionLabel label="Finanzas" collapsed={efectivo} />
        {NAV_FINANZAS.map(item => <NavItem key={item.href} {...item} collapsed={efectivo} modulosPermitidos={modulosPermitidos} />)}

        <SectionLabel label="Herramientas" collapsed={efectivo} />
        {NAV_EXTRA.map(item => <NavItem key={item.href} {...item} collapsed={efectivo} modulosPermitidos={modulosPermitidos} />)}

        {!esEmpleado && (
          <>
            <SectionLabel label="Equipo" collapsed={efectivo} />
            <NavItem href="/dashboard/usuarios" icon="👥" label="Usuarios" activo collapsed={efectivo} />
          </>
        )}

        {userRole === "ADMIN" && !esEmpleado && (
          <>
            <SectionLabel label="Administración" collapsed={efectivo} />
            {[
              { href: "/admin/clientes", icon: "👥", label: "Clientes NELYX", badge: 0 },
              { href: "/admin/soporte", icon: "💬", label: "Soporte NELYX", badge: noLeidosSoporte },
              { href: "/admin/sugerencias", icon: "💡", label: "Sugerencias", badge: nuevasSugerencias },
              { href: "/admin/blog", icon: "📝", label: "Blog", badge: 0 },
              { href: "/admin/presentacion", icon: "📱", label: "QR y compartir", badge: 0 },
            ].map(item => (
              <Link key={item.href} href={item.href}
                onClick={e => { if (esClickNormal(e)) { e.preventDefault(); navegarA(item.href) } }}
                className={`relative flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs font-medium transition-all ${
                  pathname === item.href
                    ? "bg-sky-500/10 text-sky-400 border border-sky-500/20"
                    : "text-[var(--c-text2)] hover:text-[var(--c-text)] hover:bg-[var(--c-card2)]"
                }`}>
                <span className="text-sm w-5 text-center">{item.icon}</span>
                {!efectivo && <span className="flex-1">{item.label}</span>}
                {item.badge > 0 && (
                  <span
                    className={`flex-shrink-0 flex items-center justify-center rounded-full bg-red-500 text-white text-[10px] font-bold leading-none ${
                      efectivo ? "absolute top-1 right-1 w-2 h-2" : "min-w-[18px] h-[18px] px-1"
                    }`}
                  >
                    {!efectivo && (item.badge > 99 ? "99+" : item.badge)}
                  </span>
                )}
              </Link>
            ))}
          </>
        )}
      </nav>

      {!efectivo && (
        <div className="px-4 py-3 border-t border-[var(--c-border2)]">
          <p className="text-[10px] text-[var(--c-text4)]">© {new Date().getFullYear()} Nelyx</p>
        </div>
      )}
    </>
    )
  }

  return (
    <>
      {/* Mobile toggle */}
      <button
        onClick={() => setMobileOpen(true)}
        className="md:hidden fixed top-3 left-3 z-40 w-9 h-9 bg-[var(--c-card)] border border-[var(--c-border)] rounded-xl flex items-center justify-center text-[var(--c-text2)] hover:text-[var(--c-text)] hover:border-sky-500/30 transition-all"
      >
        ☰
      </button>

      {/* Mobile overlay */}
      {mobileOpen && (
        <>
          <div className="fixed inset-0 bg-black/70 z-40 md:hidden backdrop-blur-sm" onClick={() => setMobileOpen(false)} />
          <aside className="fixed left-0 top-0 bottom-0 w-64 bg-[var(--c-sidebar)] border-r border-[var(--c-border2)] flex flex-col z-50 md:hidden">
            <SidebarContent isMobile={true} />
          </aside>
        </>
      )}

      {/* Desktop/tablet sidebar — el riel real, el que reserva espacio en
          el layout. Su ancho (w-16/w-60) es lo único que empuja el
          contenido de la página; la vista previa de abajo nunca lo toca. */}
      <aside
        onMouseEnter={() => { if (collapsed) setHoverExpanded(true) }}
        className={`hidden md:flex ${collapsed ? "w-16" : "w-60"} min-h-screen bg-[var(--c-sidebar)] border-r border-[var(--c-border2)] flex-col transition-all duration-300 flex-shrink-0`}
      >
        <SidebarContent />
      </aside>

      {/* Vista previa flotante al pasar el mouse por el riel colapsado —
          mismo patrón que Chipax: un velo semitransparente atrás y el
          menú completo (con etiquetas) por encima, en position:fixed, así
          que no empuja ni achica el contenido real de la página. Se cierra
          sola al sacar el mouse de ahí (o al navegar, o clickeando el velo). */}
      {collapsed && hoverExpanded && (
        <>
          <div className="hidden md:block fixed inset-0 bg-black/30 z-40 animate-fade-in" onClick={() => setHoverExpanded(false)} />
          <aside
            onMouseLeave={() => setHoverExpanded(false)}
            className="hidden md:flex fixed left-0 top-0 bottom-0 w-60 bg-[var(--c-sidebar)] border-r border-[var(--c-border2)] flex-col z-50 shadow-2xl animate-scale-in"
            style={{transformOrigin:"left center"}}
          >
            <SidebarContent forceExpanded />
          </aside>
        </>
      )}
    </>
  )
}
