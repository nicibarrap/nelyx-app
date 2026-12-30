const { withSentryConfig } = require("@sentry/nextjs/config")

/** @type {import('next').NextConfig} */
const nextConfig = {
  images: { unoptimized: true },
  // Identificador de este build — Vercel expone VERCEL_GIT_COMMIT_SHA al
  // proceso de build (no solo al runtime), así que cada deploy nuevo lo
  // reemplaza en el bundle del cliente Y en las funciones serverless (la
  // función entera se reemplaza en cada deploy, no solo el valor). Sirve
  // para que el cliente note cuándo el servidor ya está en una versión
  // distinta a la que tiene cargada — ver ActualizacionDisponible.
  env: { NEXT_PUBLIC_BUILD_ID: process.env.VERCEL_GIT_COMMIT_SHA ?? String(Date.now()) },
  // Encabezados de seguridad del navegador — protecciones de bajo riesgo
  // que Next.js no activa solo. La Content-Security-Policy vive aparte, en
  // middleware.ts + lib/csp.ts (necesita un nonce distinto por request,
  // algo que este archivo — estático, sin acceso a cada request — no puede
  // generar), y por ahora corre en modo Report-Only: solo reporta
  // violaciones a la consola del navegador, todavía no bloquea nada.
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          // Nadie puede meter la app dentro de un <iframe> de otro sitio
          // (protege contra clickjacking — clics disfrazados sobre botones reales).
          { key: "X-Frame-Options", value: "DENY" },
          // El navegador no debe "adivinar" el tipo de un archivo servido
          // distinto al que la app declaró.
          { key: "X-Content-Type-Options", value: "nosniff" },
          // No filtra la URL completa (con ids, tokens en query, etc.) al
          // salir a un sitio externo — solo el origen.
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          // Fuerza HTTPS en visitas futuras durante 2 años, incluidos
          // subdominios — Vercel ya sirve todo por HTTPS, esto solo evita
          // que un navegador intente por HTTP alguna vez.
          { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" },
          // Cámara: se necesita (self) para el escáner de código de
          // barras — el resto de permisos del navegador que la app no usa
          // quedan desactivados por defecto.
          { key: "Permissions-Policy", value: "camera=(self), microphone=(), geolocation=(), usb=()" },
        ],
      },
    ]
  },
}

// Sin SENTRY_AUTH_TOKEN (necesita una cuenta de Sentry creada), esto no
// sube source maps ni cambia nada del build — sigue siendo un build
// normal de Next.js. Ver SENTRY_SETUP.md.
module.exports = withSentryConfig(nextConfig, {
  org: process.env.SENTRY_ORG,
  project: process.env.SENTRY_PROJECT,
  authToken: process.env.SENTRY_AUTH_TOKEN,
  silent: true,
  webpack: { treeshake: { removeDebugLogging: true } },
})
