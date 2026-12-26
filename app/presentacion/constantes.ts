// Dominio público de marketing — las páginas de /presentacion y /legal son
// las mismas tanto si se sirven desde nelyx.cl como desde app.nelyx.cl (no
// hay rewrite de por medio, a diferencia de "/"), así que su `canonical`
// siempre debe apuntar acá explícitamente para evitar contenido duplicado.
export const MARKETING_URL = "https://nelyx.cl"

// Datos de contacto para la página pública de presentación (QR, link de
// WhatsApp). Centralizados acá para cambiarlos en un solo lugar.
export const NUMERO_WHATSAPP = "56947779910"
export const MENSAJE_WHATSAPP_DEFAULT = "Hola, quiero más información sobre Nelyx"

export function linkWhatsApp(mensaje: string = MENSAJE_WHATSAPP_DEFAULT) {
  return `https://wa.me/${NUMERO_WHATSAPP}?text=${encodeURIComponent(mensaje)}`
}

// Vacíos a propósito: la cuenta de Instagram todavía no existe y el Google
// Business Profile está en proceso de verificación. Los botones que los usan
// en la landing se ocultan solos mientras estén vacíos (ver page.tsx) — completar
// acá apenas existan, sin tocar el resto del componente.
export const INSTAGRAM_URL = ""
export const GOOGLE_REVIEW_URL = "https://g.page/r/CVPd75Hnfpf6EBM/review"
