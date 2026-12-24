// Datos de contacto para la página pública de presentación (QR, link de
// WhatsApp). Centralizados acá para cambiarlos en un solo lugar.
export const NUMERO_WHATSAPP = "56947779910"
export const MENSAJE_WHATSAPP_DEFAULT = "Hola, vi el código QR de Nelyx y quiero más información"

export function linkWhatsApp(mensaje: string = MENSAJE_WHATSAPP_DEFAULT) {
  return `https://wa.me/${NUMERO_WHATSAPP}?text=${encodeURIComponent(mensaje)}`
}

// Vacíos a propósito: la cuenta de Instagram todavía no existe y el Google
// Business Profile está en proceso de verificación. Los botones que los usan
// en la landing se ocultan solos mientras estén vacíos (ver page.tsx) — completar
// acá apenas existan, sin tocar el resto del componente.
export const INSTAGRAM_URL = ""
export const GOOGLE_REVIEW_URL = ""
