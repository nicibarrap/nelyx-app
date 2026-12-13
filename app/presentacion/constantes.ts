// Datos de contacto para la página pública de presentación (QR, link de
// WhatsApp). Centralizados acá para cambiarlos en un solo lugar.
export const NUMERO_WHATSAPP = "56947779910"
export const MENSAJE_WHATSAPP_DEFAULT = "Hola, vi el código QR de Nelyx y quiero más información"

export function linkWhatsApp(mensaje: string = MENSAJE_WHATSAPP_DEFAULT) {
  return `https://wa.me/${NUMERO_WHATSAPP}?text=${encodeURIComponent(mensaje)}`
}
