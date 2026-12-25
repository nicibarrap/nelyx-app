export type Rubro = {
  slug: string
  // Usado en textos ("hecho para tu almacén o minimarket")
  nombreSingular: string
  tituloSeo: string
  tituloSocial: string
  descripcionSeo: string
  keywords: string[]
  h1: string
  subcopy: string
  bullets: string[]
}

// Contenido real de Nelyx adaptado a cada rubro — ningún módulo o función acá
// es exclusivo del rubro, son los mismos de siempre (venta, stock, caja,
// cobranza), solo con el ejemplo y el énfasis que le sirve a ese negocio. Ver
// RUBROS_FOOTER en ../nav-footer-landing.tsx para los enlaces cruzados entre
// estas páginas.
export const RUBROS: Rubro[] = [
  {
    slug: "almacenes",
    nombreSingular: "almacén o minimarket",
    tituloSeo: "Sistema de ventas y stock para almacenes y minimarkets en Chile",
    tituloSocial: "Nelyx — sistema de ventas y stock para almacenes y minimarkets",
    descripcionSeo:
      "Registra ventas, controla el stock de tu almacén o minimarket y lleva el fiado de tus clientes desde el celular. Primer mes gratis.",
    keywords: ["sistema de ventas para almacenes", "software para minimarket", "control de stock para almacén en Chile"],
    h1: "El sistema de ventas y stock hecho para tu almacén o minimarket",
    subcopy:
      "Registra cada venta en segundos, controla el stock de cientos de productos chicos y lleva el fiado de tus clientes de siempre — todo desde el celular. Primer mes gratis, tu cuenta lista en 15 minutos.",
    bullets: [
      "Venta rápida en el mostrador, por nombre o código de barras",
      "Stock de cientos de productos sin perderte, con alertas de stock bajo",
      "Fiado a tus clientes de siempre, con recordatorios automáticos",
      "Cierre de caja diario sin cuadrar a mano",
    ],
  },
  {
    slug: "botillerias",
    nombreSingular: "botillería",
    tituloSeo: "Sistema de ventas y stock para botillerías en Chile",
    tituloSocial: "Nelyx — sistema de ventas y stock para botillerías",
    descripcionSeo:
      "Registra ventas rápido en la hora punta, controla el stock por categoría y cuadra la caja de tu botillería desde el celular. Primer mes gratis.",
    keywords: ["sistema de ventas para botillerías", "software para botillería Chile", "control de stock para botillería"],
    h1: "El sistema de ventas y stock hecho para tu botillería",
    subcopy:
      "Registra ventas rápido en la hora de más movimiento, controla el stock por categoría (bebidas, cervezas, cigarrillos) y cuadra la caja sin perder tiempo — todo desde el celular. Primer mes gratis, tu cuenta lista en 15 minutos.",
    bullets: [
      "Venta rápida incluso en la hora de más movimiento",
      "Stock por categoría: bebidas, cervezas, cigarrillos y más",
      "Cuadratura de caja automática, clave con tanto efectivo",
      "Fiado a clientes de confianza, con historial de pagos",
    ],
  },
  {
    slug: "ferreterias",
    nombreSingular: "ferretería",
    tituloSeo: "Sistema de ventas, stock y margen para ferreterías en Chile",
    tituloSocial: "Nelyx — sistema de ventas, stock y margen para ferreterías",
    descripcionSeo:
      "Controla el costo y margen real de cada producto, tu catálogo y tus clientes frecuentes en tu ferretería desde el celular. Primer mes gratis.",
    keywords: ["sistema de ventas para ferretería", "software para ferretería Chile", "control de stock y margen ferretería"],
    h1: "El sistema de ventas, stock y margen hecho para tu ferretería",
    subcopy:
      "Controla el costo y margen real de cada producto, maneja un catálogo grande sin perderte y lleva la cuenta de tus clientes frecuentes — todo desde el celular. Primer mes gratis, tu cuenta lista en 15 minutos.",
    bullets: [
      "Catálogo grande de productos sin perder el orden",
      "Costo y margen real por producto (FIFO), para saber qué te conviene vender",
      "Cuentas por cobrar a clientes frecuentes y constructoras, con recordatorios",
      "Cierre de caja diario sin cuadrar a mano",
    ],
  },
]

export function getRubro(slug: string): Rubro | undefined {
  return RUBROS.find((r) => r.slug === slug)
}
