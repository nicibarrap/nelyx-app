export type AcentoRubro = "emerald" | "violet" | "amber"

export type TarjetaBeneficio = {
  id: string
  titulo: string
  texto: string
}

export type Rubro = {
  slug: string
  acento: AcentoRubro
  // Usado en textos ("hecho para tu almacén o minimarket")
  nombreSingular: string
  tituloSeo: string
  tituloSocial: string
  descripcionSeo: string
  keywords: string[]
  badge: string
  h1: string
  h1Destacado: string
  subcopy: string
  beneficiosBadge: string
  beneficiosTitulo: string
  beneficiosSubtitulo: string
  tarjetas: [TarjetaBeneficio, TarjetaBeneficio, TarjetaBeneficio, TarjetaBeneficio]
  cierreTitulo: string
}

// Contenido real de Nelyx adaptado a cada rubro — ningún módulo o función acá
// es exclusivo del rubro, son los mismos de siempre (venta, stock, caja,
// cobranza), solo con el ejemplo y el énfasis que le sirve a ese negocio. Ver
// RUBROS_FOOTER en ../nav-footer-landing.tsx para los enlaces cruzados entre
// estas páginas.
export const RUBROS: Rubro[] = [
  {
    slug: "almacenes",
    acento: "emerald",
    nombreSingular: "almacén o minimarket",
    tituloSeo: "Sistema de ventas y stock para almacenes y minimarkets en Chile",
    tituloSocial: "Nelyx — sistema de ventas y stock para almacenes y minimarkets",
    descripcionSeo:
      "Registra ventas, controla el stock de tu almacén o minimarket y lleva el fiado de tus clientes desde el celular. Primer mes gratis.",
    keywords: ["sistema de ventas para almacenes", "software para minimarket", "control de stock para almacén en Chile"],
    badge: "NELYX PARA ALMACENES Y MINIMARKETS",
    h1: "El sistema de ventas y stock hecho para tu",
    h1Destacado: "almacén o minimarket",
    subcopy:
      "Controla tus ventas, el stock y el fiado de tus vecinos de siempre. Cobra a tiempo enviando recordatorios amables por WhatsApp y lleva tus cuentas claras desde tu computador o celular.",
    beneficiosBadge: "HECHO PARA ALMACENES Y MINIMARKETS",
    beneficiosTitulo: "Diseñado para el día a día de tu almacén",
    beneficiosSubtitulo: "Herramientas prácticas pensadas para atender rápido, llevar el fiado en orden y cuadrar tu caja sin errores.",
    tarjetas: [
      { id: "venta", titulo: "Venta rápida en mostrador", texto: "Registra ventas con un toque o escaneando códigos de barra. Suma productos por peso y cobra rápido." },
      { id: "fiado", titulo: "Fiado y Centro de Cobranza", texto: "Lleva la cuenta de tus vecinos habituales, asigna límites de crédito y gestiona recordatorios de cobranza." },
      { id: "stock", titulo: "Control de Stock y Vencimientos", texto: "Controla el inventario de abarrotes, lácteos y bebidas. Recibe alertas de productos agotados o por vencer." },
      { id: "caja", titulo: "Cierre de Caja sin descuadres", texto: "Cuadra el efectivo, tarjetas y transferencias en minutos al terminar el turno, sin calculadora ni errores." },
    ],
    cierreTitulo: "¿Listo para ordenar tu almacén?",
  },
  {
    slug: "botillerias",
    acento: "violet",
    nombreSingular: "botillería",
    tituloSeo: "Sistema de ventas y stock para botillerías en Chile",
    tituloSocial: "Nelyx — sistema de ventas y stock para botillerías",
    descripcionSeo:
      "Registra ventas rápido en la hora punta, controla el stock por categoría y cuadra la caja de tu botillería desde el celular. Primer mes gratis.",
    keywords: ["sistema de ventas para botillerías", "software para botillería Chile", "control de stock para botillería"],
    badge: "NELYX PARA BOTILLERÍAS",
    h1: "El sistema de ventas y stock hecho para tu",
    h1Destacado: "botillería",
    subcopy:
      "Atiende rápido en la hora de más movimiento, vende packs con un solo toque y cuadra la caja al instante sin descuadres. Todo controlado desde tu celular o computador.",
    beneficiosBadge: "HECHO PARA BOTILLERÍAS",
    beneficiosTitulo: "Diseñado para el ritmo de tu botillería",
    beneficiosSubtitulo: "Atiende rápido en hora punta, controla tus turnos nocturnos y cuadra el efectivo de la caja en 2 minutos.",
    tarjetas: [
      { id: "venta", titulo: "Venta rápida en hora punta", texto: "Atiende a tus clientes en segundos. Vende packs, promos y licores con un toque, y recibe pagos sin perder tiempo." },
      { id: "cuadratura", titulo: "Cuadratura de Caja por turno", texto: "Controla el flujo de caja por turno nocturno. Monitorea retiros parciales de efectivo y asegura que el saldo final cuadre al centavo." },
      { id: "stock", titulo: "Stock por categoría y alertas", texto: "Controla cervezas, destilados, bebidas y cigarrillos. Recibe alertas automáticas de stock crítico antes de que empiece el fin de semana." },
      { id: "permisos", titulo: "Permisos por vendedor y turno", texto: "Asigna permisos específicos para cajeros y personal de noche. Define quién puede abrir caja, anular ventas o ver reportes." },
    ],
    cierreTitulo: "¿Listo para acelerar tu botillería?",
  },
  {
    slug: "ferreterias",
    acento: "amber",
    nombreSingular: "ferretería",
    tituloSeo: "Sistema de ventas, stock y margen para ferreterías en Chile",
    tituloSocial: "Nelyx — sistema de ventas, stock y margen para ferreterías",
    descripcionSeo:
      "Controla el costo y margen real de cada producto, tu catálogo y tus clientes frecuentes en tu ferretería desde el celular. Primer mes gratis.",
    keywords: ["sistema de ventas para ferretería", "software para ferretería Chile", "control de stock y margen ferretería"],
    badge: "NELYX PARA FERRETERÍAS",
    h1: "El sistema de ventas, stock y margen hecho para tu",
    h1Destacado: "ferretería",
    subcopy:
      "Controla miles de productos sin perder el orden, maneja costos y márgenes reales por ítem, y recibe alertas automáticas de stock bajo antes de quedarte sin vender.",
    beneficiosBadge: "HECHO PARA FERRETERÍAS",
    beneficiosTitulo: "Diseñado para el control de tu ferretería",
    beneficiosSubtitulo: "Ordena miles de productos por SKU, conoce tu margen real por ítem y lleva las cuentas de tus clientes frecuentes.",
    tarjetas: [
      { id: "catalogo", titulo: "Catálogo grande y búsqueda por SKU", texto: "Encuentra al instante herramientas, fijaciones y materiales por código, nombre o pasillo." },
      { id: "margen", titulo: "Costo y margen real por producto", texto: "Conoce exactamente cuánto ganas en cada venta descontando el costo real de adquisición (FIFO)." },
      { id: "cxc", titulo: "Cuentas por cobrar a contratistas", texto: "Lleva el saldo de maestros, contratistas y clientes frecuentes con límites de crédito y cobranza." },
      { id: "alertas", titulo: "Alertas de reposición y stock bajo", texto: "Evita perder ventas de clavos, discos o adhesivos con avisos automáticos antes de quedarte sin stock." },
    ],
    cierreTitulo: "¿Listo para controlar tu ferretería?",
  },
]

export function getRubro(slug: string): Rubro | undefined {
  return RUBROS.find((r) => r.slug === slug)
}
