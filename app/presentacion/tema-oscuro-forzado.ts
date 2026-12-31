import type { CSSProperties } from "react"

// La demo pública está pensada y probada solo en oscuro (igual que la
// landing de /presentacion, que usa colores fijos en vez de variables).
// Pero acá SÍ se usan las variables --c-* de globals.css para reutilizar
// los mismos tonos que el dashboard real — y esas variables cambian de
// valor bajo la clase ".light" en <html>, que se aplica por una cookie
// GLOBAL del dominio (nelyx-theme), sin relación con tener sesión o no.
// Si quien escanea el QR tiene el navegador en modo claro (porque el
// dueño lo dejó así alguna vez en su cuenta real, por ejemplo), el fondo
// de la demo se aclaraba pero el texto escrito como "text-white" se
// quedaba blanco fijo — invisible. Esto redeclara las variables a sus
// valores oscuros en la raíz de la demo, pisando a ".light" aunque esté
// más arriba en el árbol.
export const TEMA_OSCURO_FORZADO: CSSProperties = {
  // @ts-expect-error — custom properties CSS, no son parte de CSSProperties
  "--c-bg": "#0B1220",
  "--c-sidebar": "#0F172A",
  "--c-card": "#111827",
  "--c-card2": "#172033",
  "--c-hover": "#1E293B",
  "--c-input": "#0D1526",
  "--c-border": "#243041",
  "--c-border2": "rgba(51,65,85,0.5)",
  "--c-text": "#F8FAFC",
  "--c-text2": "#CBD5E1",
  "--c-text3": "#94A3B8",
  // Más claro que el --c-text4 real del dashboard (#64748B): ese valor no
  // llega al contraste mínimo AA (4.5:1) contra los fondos oscuros propios
  // de esta demo/landing — Lighthouse lo marcó. Como esta constante solo
  // pisa las variables --c-* dentro de /presentacion (nunca el :root real
  // de globals.css), este cambio no afecta al dashboard de verdad.
  "--c-text4": "#829AB1",
  "--c-accent": "#3B82F6",
  "--c-primary": "#38BDF8",
  "--c-primary-hover": "#0EA5E9",
  "--c-primary-muted": "rgba(56,189,248,0.1)",
  "--c-success": "#34D399",
  "--c-success-muted": "rgba(52,211,153,0.1)",
  "--c-warning": "#FBBF24",
  "--c-warning-muted": "rgba(251,191,36,0.1)",
  "--c-destructive": "#F87171",
  "--c-destructive-muted": "rgba(248,113,113,0.1)",
  "--c-info": "#818CF8",
  "--c-info-muted": "rgba(129,140,248,0.1)",
  "--c-orange": "#FB923C",
  "--c-orange-muted": "rgba(251,146,60,0.1)",
  colorScheme: "dark",
}
