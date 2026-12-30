// Content-Security-Policy en modo Report-Only: por ahora solo reporta
// violaciones a la consola del navegador (Network/Security en devtools), no
// bloquea nada — next.config.js explicaba por qué no se había agregado antes
// (una CSP mal armada rompe el scanner de código de barras, el service
// worker o Sentry en silencio). Esta lista sale de revisar el código real,
// no de adivinar: @zxing/library (escáner, sin worker/wasm, cámara
// controlada por Permissions-Policy, no por CSP), Sentry (instrumentation-client.ts,
// org "nelyx" región US), Microsoft Clarity y Google Analytics (ambos
// opcionales vía env var, mismo patrón — ver app/presentacion/layout.tsx),
// Vercel Analytics (mismo origen, /_vercel/insights, no necesita host
// aparte), imágenes subidas a Vercel Blob (blog, comprobantes, adjuntos de
// soporte), y los videos de YouTube embebidos en /dashboard/aprende.
//
// script-src usa 'strict-dynamic': un script con el nonce correcto (los
// inline de app/layout.tsx y el de Clarity) puede cargar otros scripts
// dinámicamente (ej. el <script> que el snippet de Clarity crea con
// document.createElement) y esos hijos quedan confiados automáticamente,
// sin necesitar su propio nonce. 'https:' al final es el respaldo estándar
// para navegadores viejos que no entienden 'strict-dynamic' ni los nonces
// (los ignoran y caen a este esquema en vez de quedar sin política).
export function construirCSP(nonce: string): string {
  const directivas = [
    `default-src 'self'`,
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic' https://www.clarity.ms https://www.googletagmanager.com https:`,
    // Sin nonce acá a propósito: la app usa style={{}} en decenas de
    // componentes, y un navegador IGNORA 'unsafe-inline' en TODA la
    // directiva (atributos incluidos) apenas detecta un nonce u hash en esa
    // misma directiva — se confirmó probando en el navegador real, donde
    // agregar el nonce disparaba una violación de CSP en cada style={{}} de
    // la página. Sin un nonce en style-src, 'unsafe-inline' sigue vigente
    // y cubre esos atributos como corresponde.
    `style-src 'self' 'unsafe-inline'`,
    // cdn.jsdelivr.net: EmojiConsistente (components/shared/emoji-consistente.tsx)
    // reemplaza todos los emojis de texto por SVGs de Twemoji desde ahí, en
    // TODA la app (está en el layout raíz) — sin esto se reportaría una
    // violación en cada pantalla con al menos un emoji.
    `img-src 'self' data: blob: https://*.public.blob.vercel-storage.com https://img.youtube.com https://cdn.jsdelivr.net`,
    `font-src 'self'`,
    `connect-src 'self' https://*.ingest.us.sentry.io https://www.clarity.ms https://www.google-analytics.com https://*.analytics.google.com`,
    `frame-src https://www.youtube.com`,
    `frame-ancestors 'none'`,
    `object-src 'none'`,
    `base-uri 'self'`,
    `form-action 'self'`,
  ]
  return directivas.join("; ")
}
