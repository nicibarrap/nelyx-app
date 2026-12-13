// Datos fijos de ejemplo para la demo pública (/presentacion/demo/*).
// A propósito NO son datos reales ni vienen de la base de datos: esta
// demo la puede abrir cualquiera que escanee el QR, sin sesión — nunca
// debe acercarse a Prisma ni a una Server Action real. Todo lo que se ve
// acá es un negocio ficticio ("Almacén Don Beto") cocinado a mano.

export const NEGOCIO_DEMO = "Almacén Don Beto"

export type ProductoDemo = { id: string; nombre: string; categoria: string; precio: number; stock: number; emoji: string }

export const PRODUCTOS_DEMO: ProductoDemo[] = [
  { id: "p1", nombre: "Coca-Cola 1.5L", categoria: "Bebidas", precio: 1800, stock: 24, emoji: "🥤" },
  { id: "p2", nombre: "Pan de molde", categoria: "Panadería", precio: 2200, stock: 12, emoji: "🍞" },
  { id: "p3", nombre: "Leche entera 1L", categoria: "Lácteos", precio: 1350, stock: 30, emoji: "🥛" },
  { id: "p4", nombre: "Cerveza Cristal 6pack", categoria: "Bebidas", precio: 5500, stock: 8, emoji: "🍺" },
  { id: "p5", nombre: "Papas fritas 150g", categoria: "Snacks", precio: 1900, stock: 3, emoji: "🥔" },
  { id: "p6", nombre: "Detergente 1L", categoria: "Aseo", precio: 3200, stock: 15, emoji: "🧴" },
  { id: "p7", nombre: "Huevos x12", categoria: "Lácteos", precio: 3800, stock: 18, emoji: "🥚" },
  { id: "p8", nombre: "Arroz 1kg", categoria: "Despensa", precio: 1650, stock: 40, emoji: "🍚" },
]

export type ClienteDemo = { id: string; nombre: string; telefono: string; totalComprado: number; deuda: number }

export const CLIENTES_DEMO: ClienteDemo[] = [
  { id: "c1", nombre: "María Soto", telefono: "+56 9 1234 5678", totalComprado: 184500, deuda: 0 },
  { id: "c2", nombre: "Pedro Jiménez", telefono: "+56 9 8765 4321", totalComprado: 92300, deuda: 15000 },
  { id: "c3", nombre: "Rosa Muñoz", telefono: "+56 9 5555 1212", totalComprado: 276900, deuda: 8000 },
  { id: "c4", nombre: "Juan Pérez", telefono: "+56 9 4444 7890", totalComprado: 41200, deuda: 0 },
]

export type VentaDemo = { id: string; hora: string; cliente: string; total: number; metodoPago: string }

export const VENTAS_HOY_DEMO: VentaDemo[] = [
  { id: "v1", hora: "09:12", cliente: "María Soto", total: 5900, metodoPago: "Efectivo" },
  { id: "v2", hora: "10:47", cliente: "Venta sin cliente", total: 2200, metodoPago: "Efectivo" },
  { id: "v3", hora: "12:03", cliente: "Pedro Jiménez", total: 11300, metodoPago: "Tarjeta" },
  { id: "v4", hora: "14:30", cliente: "Rosa Muñoz", total: 8100, metodoPago: "Efectivo" },
]

export const CAJA_DEMO = {
  abierta: true,
  montoApertura: 50000,
  horaApertura: "08:30",
  ventasEfectivo: VENTAS_HOY_DEMO.filter((v) => v.metodoPago === "Efectivo").reduce((s, v) => s + v.total, 0),
  ventasTarjeta: VENTAS_HOY_DEMO.filter((v) => v.metodoPago === "Tarjeta").reduce((s, v) => s + v.total, 0),
}

export const RESUMEN_DEMO = {
  ventasHoy: VENTAS_HOY_DEMO.reduce((s, v) => s + v.total, 0),
  cantidadVentasHoy: VENTAS_HOY_DEMO.length,
  productosStockBajo: PRODUCTOS_DEMO.filter((p) => p.stock <= 5).length,
  clientesConDeuda: CLIENTES_DEMO.filter((c) => c.deuda > 0).length,
  // Resto de las filas de "Resumen del día" (mismo patrón que
  // /dashboard/resumen) — números de ejemplo, no derivados de nada más.
  gastosHoy: 18200,
  cobrosHoy: 15000,
  movimientosHoy: 7,
  cxcCreadasHoy: 1,
  alertasPendientes: 3,
}

// ── Datos para el resumen enriquecido (landing + /presentacion/demo/resumen) ──

export const GRAFICO_MENSUAL_DEMO = [
  { dia: "1", ventas: 620000, gastos: 410000 },
  { dia: "5", ventas: 780000, gastos: 380000 },
  { dia: "10", ventas: 690000, gastos: 520000 },
  { dia: "15", ventas: 910000, gastos: 460000 },
  { dia: "20", ventas: 840000, gastos: 510000 },
  { dia: "25", ventas: 1050000, gastos: 490000 },
  { dia: "29", ventas: 1250000, gastos: 870000 },
]

export const GASTOS_MAYORES_DEMO = [
  { categoria: "Mercadería", monto: 420000 },
  { categoria: "Arriendo", monto: 250000 },
  { categoria: "Luz", monto: 80000 },
  { categoria: "Transporte", monto: 65000 },
]

export const PRODUCTOS_MAS_VENDIDOS_DEMO = [
  { nombre: "Coca-Cola 1.5L", emoji: "🥤", monto: 184500, pct: 34 },
  { nombre: "Cerveza Cristal 6pack", emoji: "🍺", monto: 148200, pct: 27 },
  { nombre: "Pan de molde", emoji: "🍞", monto: 96400, pct: 18 },
]

export const VENTAS_POR_DIA_DEMO = [
  { dia: "Lun", pct: 55 },
  { dia: "Mar", pct: 60 },
  { dia: "Mié", pct: 58 },
  { dia: "Jue", pct: 68 },
  { dia: "Vie", pct: 100 },
  { dia: "Sáb", pct: 92 },
  { dia: "Dom", pct: 40 },
]

export const CUANDO_VENDES_MAS_DEMO = {
  diaTop: "Viernes",
  horaTop: "18:00 – 20:00",
  nota: "Casi el doble que un día cualquiera de semana.",
}

export type EventoCalendarioDemo = { tipo: "Costo fijo" | "Recordatorio" | "Tarea"; titulo: string; fecha: string; monto?: number }

export const EVENTOS_CALENDARIO_DEMO: EventoCalendarioDemo[] = [
  { tipo: "Costo fijo", titulo: "Pago arriendo", fecha: "15 Jun", monto: 250000 },
  { tipo: "Recordatorio", titulo: "Pedido a Proveedor ABC", fecha: "18 Jun" },
  { tipo: "Tarea", titulo: "Hacer inventario de bebidas", fecha: "20 Jun" },
]
