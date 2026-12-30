import type { Metadata, Viewport } from "next"
import { cookies, headers } from "next/headers"
import { Inter, Plus_Jakarta_Sans } from "next/font/google"
import { SessionProvider } from "next-auth/react"
import { Toaster } from "sonner"
import { EmojiConsistente } from "@/components/shared/emoji-consistente"
import "./globals.css"

// Variables CSS expuestas en <html> — Tailwind las referencia en
// tailwind.config.js (theme.fontFamily.sans / .heading). Antes se cargaban
// con un @import de Google Fonts suelto en globals.css (Inter) y otro
// dentro de nav-footer-landing.tsx (Space Grotesk, solo para /presentacion):
// next/font/google las descarga en build y sirve self-hosted, sin el salto
// de red extra a fonts.googleapis.com.
const inter = Inter({ subsets: ["latin"], weight: ["400", "500", "600", "700"], variable: "--font-inter", display: "swap" })
const plusJakarta = Plus_Jakarta_Sans({ subsets: ["latin"], weight: ["600", "700", "800"], variable: "--font-plus-jakarta", display: "swap" })

const BASE_URL = process.env.NEXT_PUBLIC_APP_URL || "https://app.nelyx.cl"

export const metadata: Metadata = {
  metadataBase: new URL(BASE_URL),
  title: { default: "Nelyx", template: "%s — Nelyx" },
  description: "Gestión financiera para emprendedores y pequeños negocios",
  manifest: "/manifest.json",
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "Nelyx",
  },
  verification: {
    google: "h0dJLmzF0NjMl1QVYZj36bjBJ5yA-lIKLdhpu69_g7M",
  },
}

export const viewport: Viewport = {
  themeColor: "#0B1220",
  width: "device-width",
  initialScale: 1,
  // Sin maximumScale fijo en 1 — bloqueaba el pellizco para hacer zoom en
  // toda la app, justo el tipo de ajuste que más pesa para el público real
  // (dueños de local, a veces con vista cansada, leyendo montos y stock).
}

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  // El tema se lee de una cookie (no solo localStorage) para que el HTML
  // ya nazca con la clase correcta desde el servidor — antes dependía de
  // un script en el cliente que corriera antes del primer pintado, lo que
  // en una recarga podía perderse (ej. storage bloqueado/particionado en
  // ciertos navegadores móviles) y la página volvía a verse oscura aunque
  // la persona hubiera elegido claro.
  const cookieStore = await cookies()
  const esClaro = cookieStore.get("nelyx-theme")?.value === "light"
  // El middleware genera un nonce por request y lo manda en este header
  // (ver middleware.ts) — hace falta pasarlo a mano a cada <script> inline
  // de acá abajo para que la CSP (lib/csp.ts) los deje ejecutar.
  const nonce = (await headers()).get("x-nonce") ?? undefined

  return (
    <html lang="es" className={`${inter.variable} ${plusJakarta.variable} ${esClaro ? "light" : ""}`} suppressHydrationWarning>
      <head>
        {/* Migración de la preferencia vieja (solo localStorage) a la
            cookie, para quienes ya habían elegido modo claro antes de
            este cambio — una sola vez, después el servidor manda. */}
        {/* suppressHydrationWarning: React borra el valor de nonce del DOM
            después de hidratar (para que no quede legible leyendo el HTML ya
            cargado) — eso hace que el nonce real del server y el "" del
            cliente no calcen, aunque no sea un bug real. Mismo criterio que
            usan los propios ejemplos de Next.js para CSP con nonce. */}
        <script nonce={nonce} suppressHydrationWarning dangerouslySetInnerHTML={{ __html: `
          try {
            if (!document.documentElement.classList.contains('light') && localStorage.getItem('nelyx-theme') === 'light') {
              document.documentElement.classList.add('light')
              document.cookie = 'nelyx-theme=light; path=/; max-age=31536000; samesite=lax'
            }
          } catch (e) {}
        `}} />
        {/* Después de cada despliegue, el navegador de alguien que ya tenía
            la app abierta puede quedar apuntando a archivos .js viejos que
            ya no existen en el servidor — se veía en Sentry como
            "Cannot read properties of undefined (reading 'call')" en
            páginas al azar, también como "UnrecognizedActionError: Server
            Action ... was not found on the server" o como "An unexpected
            response was received from the server" cuando esa persona
            alcanza a enviar un formulario (Server Action) justo durante o
            después del deploy. Antes esto recargaba la página sola (con
            guarda de 10s contra loops) — pero si justo estaba a mitad de
            llenar un formulario, lo perdía sin aviso. Ahora solo despacha
            el evento que ActualizacionDisponible escucha para mostrar el
            botón "Actualizar": la persona decide cuándo recargar. Este
            script queda acá (en el layout raíz, que envuelve todo,
            login incluido) porque el error puede pasar en cualquier
            pantalla — pero el componente que de verdad muestra el aviso
            vive solo en los layouts de /dashboard y /admin: en el login
            nadie tiene un formulario largo a medio llenar que perder, así
            que no tiene sentido mostrarle ese aviso ahí a alguien que
            todavía ni inició sesión. */}
        <script nonce={nonce} suppressHydrationWarning dangerouslySetInnerHTML={{ __html: `
          (function(){
            try {
              function esErrorDeClienteDesactualizado(msg) {
                if (!msg) return false;
                return /Loading chunk [\\d]+ failed|ChunkLoadError|Cannot read properties of undefined \\(reading 'call'\\)|Importing a module script failed|was not found on the server|unexpected response was received from the server/i.test(msg);
              }
              function avisarActualizacion(msg) {
                if (!esErrorDeClienteDesactualizado(msg)) return;
                window.dispatchEvent(new Event('nelyx:actualizacion-disponible'));
              }
              window.addEventListener('error', function(e){ avisarActualizacion(e && e.message); });
              window.addEventListener('unhandledrejection', function(e){
                var msg = e && e.reason && (e.reason.message || String(e.reason));
                avisarActualizacion(msg);
              });
            } catch (e) {}
          })();
        ` }} />
        {/* PWA */}
        <link rel="icon" href="/favicon.png" type="image/png" />
        <link rel="apple-touch-icon" href="/icons/icon-192.png" />
        <meta name="apple-mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-status-bar-style" content="black-translucent" />
        <meta name="mobile-web-app-capable" content="yes" />
      </head>
      <body>
        <SessionProvider>
          {children}
          <EmojiConsistente />
          <Toaster richColors position="top-right" />
          {/* Register service worker */}
          <script nonce={nonce} suppressHydrationWarning dangerouslySetInnerHTML={{ __html: `
            if('serviceWorker' in navigator){
              window.addEventListener('load',function(){
                navigator.serviceWorker.register('/sw.js').catch(function(){});
              });
            }
          `}} />
        </SessionProvider>
      </body>
    </html>
  )
}
