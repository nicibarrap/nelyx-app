import type { Metadata } from "next"
import { auth } from "@/lib/auth"
import { db } from "@/lib/db"
import { calcularProximoVencimientoPorProducto } from "@/lib/lotes"
import { unidadesVendidas } from "@/lib/utils"
import { ProductosClient } from "@/components/productos/productos-client"

export const metadata: Metadata = { title: "Productos" }

export default async function ProductosPage() {
  const session = await auth()

  const [productosRaw, movimientos, devoluciones, vencimientos, categoriasPersonalizadas, unidadesPersonalizadas, lotesCargaAbiertos] = await Promise.all([
    db.producto.findMany({
      where: { userId: session!.user.id },
      orderBy: { createdAt: "desc" },
      // select explícito: la lista nunca muestra imagenBase64 (confirmado -
      // no se usa en ningún lado del componente), y esa cadena puede pesar
      // bastante por cada producto, así que no tiene sentido traerla aquí.
      select: {
        id: true, nombre: true, precio: true, costo: true, descripcion: true,
        categoria: true, emoji: true, sku: true, codigoBarras: true, stock: true, stockMinimo: true,
        unidadMedida: true, unidadPersonalizada: true, formaVenta: true, controlaInventario: true,
        unidadVentaCantidad: true, unidadVentaTipo: true, ventaMinima: true, activo: true, createdAt: true,
      },
    }),
    // groupBy en vez de traer cada movimiento de venta histórico: un negocio
    // con meses/años de ventas podía significar decenas de miles de filas
    // descargadas y sumadas en JS en cada visita a esta página — la suma
    // ahora la hace la base de datos.
    db.movimiento.groupBy({
      by: ["productoId"],
      where: { userId: session!.user.id, tipo: "VENTA", productoId: { not: null } },
      // _count.cantidad cuenta solo las filas con ese campo no-nulo (ventas
      // registradas después de que existiera) — la diferencia con _count._all
      // son ventas de antes, donde no quedó guardada la cantidad real.
      _count: { _all: true, cantidad: true },
      _sum: { monto: true, utilidad: true, cantidad: true },
    }),
    // Aparte de la de arriba: una DEVOLUCION resta del total/utilidad del
    // producto (ver registrarCambioProducto) pero nunca debe sumar al
    // conteo de "vendidos" — no es una venta nueva, es la reversión de
    // otra. Por eso va en su propio groupBy, sin _count, en vez de meterla
    // junto a VENTA en el groupBy de arriba.
    db.movimiento.groupBy({
      by: ["productoId"],
      where: { userId: session!.user.id, tipo: "DEVOLUCION", productoId: { not: null } },
      _sum: { monto: true, utilidad: true },
    }),
    calcularProximoVencimientoPorProducto(session!.user.id),
    db.categoriaPersonalizada.findMany({
      where: { userId: session!.user.id, tipo: "PRODUCTO" },
      select: { nombre: true },
      orderBy: { nombre: "asc" }
    }),
    db.categoriaPersonalizada.findMany({
      where: { userId: session!.user.id, tipo: "UNIDAD_MEDIDA" },
      select: { nombre: true },
      orderBy: { nombre: "asc" }
    }),
    // Para el aviso "tienes un lote sin terminar" — el lote colaborativo
    // vive en su propia tabla (ver LoteCarga/ItemLoteCarga en el schema),
    // así que un lote abierto nunca aparece acá como Producto todavía.
    db.loteCarga.findMany({
      where: { userId: session!.user.id, estado: "abierto" },
      select: { _count: { select: { items: true } } },
    }),
  ])

  // Ventas, ingresos y utilidad por producto — ya vienen agregados por la
  // DB (groupBy). La utilidad se suma directo del snapshot que ya guardó
  // cada venta (movimiento.utilidad) en vez de recalcularla acá con el
  // margen y precio ACTUALES del producto — eso quedaba mal para
  // productos por peso (cada venta es una cantidad distinta, no "1
  // unidad") y además ignoraba que el costo pudo haber cambiado desde
  // entonces.
  const ventasPorProducto: Record<string, { count: number; total: number; utilidad: number; unidades: number }> = {}
  for (const g of movimientos) {
    if (!g.productoId) continue
    const unidades = unidadesVendidas(g._count._all, g._count.cantidad, g._sum.cantidad)
    ventasPorProducto[g.productoId] = { count: g._count._all, total: Number(g._sum.monto ?? 0), utilidad: Number(g._sum.utilidad ?? 0), unidades }
  }
  for (const g of devoluciones) {
    if (!g.productoId) continue
    const actual = ventasPorProducto[g.productoId] ?? { count: 0, total: 0, utilidad: 0, unidades: 0 }
    actual.total += Number(g._sum.monto ?? 0)
    actual.utilidad += Number(g._sum.utilidad ?? 0)
    ventasPorProducto[g.productoId] = actual
  }

  const productosData = productosRaw.map(p => ({
    id: p.id,
    nombre: p.nombre,
    precio: p.precio ? Number(p.precio) : null,
    costo: p.costo ? Number(p.costo) : null,
    descripcion: p.descripcion,
    categoria: p.categoria,
    emoji: p.emoji,
    sku: p.sku,
    codigoBarras: p.codigoBarras,
    stock: p.stock,
    stockMinimo: p.stockMinimo,
    unidadMedida: p.unidadMedida,
    unidadPersonalizada: p.unidadPersonalizada,
    formaVenta: p.formaVenta,
    controlaInventario: p.controlaInventario,
    unidadVentaCantidad: p.unidadVentaCantidad,
    unidadVentaTipo: p.unidadVentaTipo,
    ventaMinima: p.ventaMinima,
    activo: p.activo,
    createdAt: p.createdAt,
    ventasCount: ventasPorProducto[p.id]?.count ?? 0,
    unidadesVendidas: ventasPorProducto[p.id]?.unidades ?? 0,
    ingresosTotal: ventasPorProducto[p.id]?.total ?? 0,
    utilidadTotal: ventasPorProducto[p.id]?.utilidad ?? 0,
    proximoVencimiento: vencimientos.get(p.id) ?? null,
  }))

  const customCategorias = categoriasPersonalizadas.map(c => c.nombre)
  const customUnidades = unidadesPersonalizadas.map(u => u.nombre)

  const itemsEnLotesAbiertos = lotesCargaAbiertos.reduce((suma, l) => suma + l._count.items, 0)

  return (
    <ProductosClient
      productosData={productosData}
      customCategorias={customCategorias}
      customUnidades={customUnidades}
      lotesCargaAbiertosCount={lotesCargaAbiertos.length}
      itemsEnLotesAbiertos={itemsEnLotesAbiertos}
    />
  )
}
