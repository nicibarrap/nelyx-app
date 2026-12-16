"use server"
// ══════════════════════════════════════════════════════════════════════
// Carga colaborativa de productos — dos personas de la misma cuenta (el
// dueño y un empleado, cada uno desde su propio dispositivo) completando
// el MISMO lote de productos nuevos a la vez: una escanea con la pistola,
// la otra va completando precio/costo/vencimiento. Ver el comentario de
// LoteCarga en prisma/schema.prisma para el porqué del diseño (sondeo en
// vez de un canal en tiempo real).
// ══════════════════════════════════════════════════════════════════════
import { auth } from "@/lib/auth"
import { db } from "@/lib/db"
import { revalidatePath } from "next/cache"
import * as Sentry from "@sentry/nextjs"
import { esSoloLectura, tieneAcceso } from "@/lib/permisos"
import { verificarCuentaActivaOExpulsar } from "@/lib/sesion-activa"
import { registrarMovimientoStock } from "@/lib/stock"
import { registrarProductoGlobal } from "@/lib/catalogo-global"
import { buscarProductoPorCodigoBarras } from "@/app/actions/openfoodfacts-acciones"
import { sugerirClasificacionIA } from "@/lib/emoji-ia"

async function getSession() {
  const session = await auth()
  if (!session?.user?.id) throw new Error("No autorizado")
  await verificarCuentaActivaOExpulsar(session)
  return session
}

async function getSessionEscritura() {
  const session = await getSession()
  if (!tieneAcceso(session.user.modulosPermitidos, "productos")) {
    throw new Error("No tienes acceso a este módulo")
  }
  if (esSoloLectura(session.user.modulosPermitidos, "productos")) {
    throw new Error("Tu acceso a este módulo es solo de lectura")
  }
  return session
}

function nombreSesion(session: Awaited<ReturnType<typeof getSession>>) {
  return session.user.name || (session.user.esEmpleado ? "Empleado" : "Dueño de cuenta")
}

export type EntradaLote = { cantidad: number; costo: number | null; fechaVencimiento: string | null }

export type ItemLoteCargaDTO = {
  id: string
  codigoBarras: string
  nombre: string
  categoria: string | null
  precio: number | null
  descripcion: string | null
  entradas: EntradaLote[]
  escaneadoPorNombre: string
  actualizadoPorNombre: string | null
}

export type LoteCargaDTO = {
  id: string
  estado: string
  creadoPorNombre: string
  items: ItemLoteCargaDTO[]
}

/** El campo Json siempre debería traer la forma correcta (solo esta misma
 * acción escribe acá), pero igual se valida al leer — un dato corrupto o
 * de una versión futura del formato nunca debe tirar abajo el sondeo. */
function parseEntradas(valor: unknown): EntradaLote[] {
  if (!Array.isArray(valor)) return []
  return valor
    .filter((e): e is Record<string, unknown> => !!e && typeof e === "object")
    .map((e) => ({
      cantidad: typeof e.cantidad === "number" && e.cantidad > 0 ? Math.floor(e.cantidad) : 0,
      costo: typeof e.costo === "number" && e.costo >= 0 ? e.costo : null,
      fechaVencimiento: typeof e.fechaVencimiento === "string" ? e.fechaVencimiento : null,
    }))
}

function aDTO(item: { id: string; codigoBarras: string; nombre: string; categoria: string | null; precio: unknown; descripcion: string | null; entradas: unknown; escaneadoPorNombre: string; actualizadoPorNombre: string | null }): ItemLoteCargaDTO {
  return {
    id: item.id,
    codigoBarras: item.codigoBarras,
    nombre: item.nombre,
    categoria: item.categoria,
    precio: item.precio != null ? Number(item.precio) : null,
    descripcion: item.descripcion,
    entradas: parseEntradas(item.entradas),
    escaneadoPorNombre: item.escaneadoPorNombre,
    actualizadoPorNombre: item.actualizadoPorNombre,
  }
}

/** Lotes todavía en construcción de esta cuenta — para ofrecer "continuar
 * el que ya empezaste" en vez de crear uno nuevo sin querer cada vez que
 * alguien entra a la pantalla (eso dejaría lotes duplicados sueltos). */
export async function obtenerLotesCargaAbiertos() {
  const session = await getSession()
  const lotes = await db.loteCarga.findMany({
    where: { userId: session.user.id, estado: "abierto" },
    orderBy: { updatedAt: "desc" },
    include: { _count: { select: { items: true } } },
  })
  return lotes.map((l) => ({ id: l.id, creadoPorNombre: l.creadoPorNombre, createdAt: l.createdAt.toISOString(), cantidadItems: l._count.items }))
}

export async function crearLoteCarga(): Promise<string> {
  const session = await getSessionEscritura()
  const lote = await db.loteCarga.create({
    data: { userId: session.user.id, creadoPorNombre: nombreSesion(session) },
  })
  return lote.id
}

/** Esto es lo que sondea cada dispositivo cada pocos segundos — ver
 * CargaColaborativaClient. Lectura simple: cualquiera con acceso (aunque
 * sea solo lectura) puede ver cómo va el lote, aunque no pueda editarlo. */
export async function obtenerLoteCarga(loteId: string): Promise<LoteCargaDTO | null> {
  const session = await getSession()
  const lote = await db.loteCarga.findFirst({
    where: { id: loteId, userId: session.user.id },
    include: { items: { orderBy: { createdAt: "asc" } } },
  })
  if (!lote) return null
  return { id: lote.id, estado: lote.estado, creadoPorNombre: lote.creadoPorNombre, items: lote.items.map(aDTO) }
}

async function obtenerLoteEditable(loteId: string, session: Awaited<ReturnType<typeof getSessionEscritura>>) {
  const lote = await db.loteCarga.findFirst({ where: { id: loteId, userId: session.user.id } })
  if (!lote) throw new Error("Lote no encontrado")
  if (lote.estado !== "abierto") throw new Error("Este lote ya se confirmó o se descartó")
  return lote
}

/** Escanea (pistola o cámara, mismo patrón que "Escanear productos
 * nuevos") un código dentro de un lote compartido. Si el código ya está en
 * este lote, NO lo duplica — le agrega una entrada más (otro vencimiento/
 * cantidad del mismo producto, ej. una segunda partida de leche). Si el
 * código ya es un producto existente del catálogo, trae su nombre/
 * categoría/precio reales en vez de preguntarle a Open Food Facts. */
export async function escanearItemLoteCarga(loteId: string, codigoBarrasCrudo: string) {
  const session = await getSessionEscritura()
  await obtenerLoteEditable(loteId, session)
  const codigoBarras = codigoBarrasCrudo.trim()
  if (!codigoBarras) throw new Error("Código vacío")
  const nombreActor = nombreSesion(session)

  const existente = await db.itemLoteCarga.findUnique({ where: { loteId_codigoBarras: { loteId, codigoBarras } } })
  if (existente) {
    return conEntradasBloqueadas(existente.id, session, (entradas) => {
      entradas.push({ cantidad: 1, costo: null, fechaVencimiento: null })
      return entradas
    })
  }

  const productoYaExistente = await db.producto.findFirst({ where: { userId: session.user.id, codigoBarras } })

  let nombre = productoYaExistente?.nombre ?? ""
  let categoria = productoYaExistente?.categoria ?? null
  const precio = productoYaExistente?.precio != null ? Number(productoYaExistente.precio) : null

  if (!productoYaExistente) {
    const encontrado = await buscarProductoPorCodigoBarras(codigoBarras).catch(() => null)
    if (encontrado) {
      nombre = encontrado.nombre
      categoria = encontrado.categoria
    }
    if (!categoria && nombre) {
      const sugerido = await sugerirClasificacionIA(nombre).catch(() => null)
      if (sugerido) categoria = sugerido.categoria
    }
  }

  try {
    const creado = await db.itemLoteCarga.create({
      data: {
        loteId, codigoBarras, nombre, categoria, precio,
        entradas: [{ cantidad: 1, costo: null, fechaVencimiento: null }] as any,
        escaneadoPorNombre: nombreActor,
      },
    })
    return aDTO(creado)
  } catch (err: any) {
    // Dos (o más) colaboradores escanearon el mismo código nuevo casi al
    // mismo tiempo: el `findUnique` de más arriba no vio todavía la fila
    // del otro, así que ambos intentan crearla — @@unique([loteId,
    // codigoBarras]) deja pasar solo al primero. En vez de que el resto
    // reciba un error crudo de Prisma, se tratan igual que un reescaneo
    // normal del mismo código (agregan su propia entrada al item que el
    // otro ya alcanzó a crear).
    if (err?.code === "P2002") {
      const yaCreado = await db.itemLoteCarga.findUniqueOrThrow({ where: { loteId_codigoBarras: { loteId, codigoBarras } } })
      return conEntradasBloqueadas(yaCreado.id, session, (entradas) => {
        entradas.push({ cantidad: 1, costo: null, fechaVencimiento: null })
        return entradas
      })
    }
    throw err
  }
}

async function obtenerItemEditable(itemId: string, session: Awaited<ReturnType<typeof getSessionEscritura>>) {
  const item = await db.itemLoteCarga.findFirst({ where: { id: itemId }, include: { lote: true } })
  if (!item || item.lote.userId !== session.user.id) throw new Error("Producto no encontrado")
  if (item.lote.estado !== "abierto") throw new Error("Este lote ya se confirmó o se descartó")
  return item
}

/**
 * `entradas` es un solo campo JSON compartido por todas las entradas de un
 * item — escanear/agregar/editar/eliminar una entrada siempre hace
 * lee-modifica-escribe sobre ESE MISMO campo. Sin un lock, dos escrituras
 * cercanas (dos dispositivos completando el mismo producto a la vez, o
 * incluso una sola persona tabulando rápido entre cantidad → costo →
 * vencimiento) pueden leer el valor viejo antes de que la otra confirme el
 * suyo — la que escribe después "gana" y la otra se pierde en silencio.
 * `SELECT ... FOR UPDATE` serializa esas escrituras (la segunda transacción
 * espera a que la primera confirme y recién ahí lee) — mismo mecanismo que
 * ya usa registrarMovimientoStock (lib/stock.ts) para Producto.stock. */
async function conEntradasBloqueadas(
  itemId: string,
  session: Awaited<ReturnType<typeof getSessionEscritura>>,
  fn: (entradas: EntradaLote[]) => EntradaLote[],
): Promise<ItemLoteCargaDTO> {
  return db.$transaction(async (tx) => {
    const filas = await tx.$queryRaw<{ entradas: unknown; loteUserId: string; loteEstado: string }[]>`
      SELECT i.entradas AS entradas, l."userId" AS "loteUserId", l.estado AS "loteEstado"
      FROM "ItemLoteCarga" i JOIN "LoteCarga" l ON l.id = i."loteId"
      WHERE i.id = ${itemId} FOR UPDATE OF i
    `
    const fila = filas[0]
    if (!fila || fila.loteUserId !== session.user.id) throw new Error("Producto no encontrado")
    if (fila.loteEstado !== "abierto") throw new Error("Este lote ya se confirmó o se descartó")
    const entradas = fn(parseEntradas(fila.entradas))
    const actualizado = await tx.itemLoteCarga.update({
      where: { id: itemId },
      data: { entradas: entradas as any, actualizadoPorNombre: nombreSesion(session) },
    })
    return aDTO(actualizado)
  })
}

export async function actualizarItemLoteCarga(itemId: string, cambios: { nombre?: string; categoria?: string | null; precio?: number | null; descripcion?: string | null }) {
  const session = await getSessionEscritura()
  await obtenerItemEditable(itemId, session)
  const data: Record<string, unknown> = { actualizadoPorNombre: nombreSesion(session) }
  if (cambios.nombre !== undefined) data.nombre = cambios.nombre.trim()
  if (cambios.categoria !== undefined) data.categoria = cambios.categoria?.trim() || null
  if (cambios.precio !== undefined) data.precio = cambios.precio
  if (cambios.descripcion !== undefined) data.descripcion = cambios.descripcion?.trim() || null
  const actualizado = await db.itemLoteCarga.update({ where: { id: itemId }, data })
  return aDTO(actualizado)
}

export async function actualizarEntradaLoteCarga(itemId: string, index: number, cambios: Partial<EntradaLote>) {
  const session = await getSessionEscritura()
  return conEntradasBloqueadas(itemId, session, (entradas) => {
    if (index < 0 || index >= entradas.length) throw new Error("Entrada no encontrada")
    entradas[index] = { ...entradas[index], ...cambios }
    return entradas
  })
}

/** "+ Otro vencimiento" — para cuando ya se escaneó el producto pero se
 * quiere agregar a mano una segunda partida sin volver a pasar la pistola. */
export async function agregarEntradaLoteCarga(itemId: string) {
  const session = await getSessionEscritura()
  return conEntradasBloqueadas(itemId, session, (entradas) => {
    entradas.push({ cantidad: 1, costo: null, fechaVencimiento: null })
    return entradas
  })
}

export async function eliminarEntradaLoteCarga(itemId: string, index: number) {
  const session = await getSessionEscritura()
  return conEntradasBloqueadas(itemId, session, (entradas) => {
    entradas.splice(index, 1)
    return entradas
  })
}

export async function eliminarItemLoteCarga(itemId: string) {
  const session = await getSessionEscritura()
  await obtenerItemEditable(itemId, session)
  await db.itemLoteCarga.delete({ where: { id: itemId } })
}

export async function cancelarLoteCarga(loteId: string) {
  const session = await getSessionEscritura()
  await obtenerLoteEditable(loteId, session)
  await db.loteCarga.update({ where: { id: loteId }, data: { estado: "cancelado" } })
}

/**
 * Convierte los items del lote en Productos/movimientos de stock REALES —
 * nunca una versión paralela: un producto nuevo se crea con los mismos
 * campos que crearProducto, y cada entrada (cantidad/costo/vencimiento) se
 * aplica con registrarMovimientoStock (tipo "reposicion"), el mismo punto
 * único que ya usa el resto de la app para tocar stock — así el costo
 * promedio ponderado, el Kardex y el vencimiento quedan exactamente igual
 * que si se hubiera repuesto a mano.
 *
 * Un item sin nombre o sin ninguna entrada válida queda "pendiente" (no se
 * toca) en vez de hacer fallar todo el lote. Un item que SÍ se procesó se
 * elimina del lote (sus datos ya quedaron guardados en Producto/Kardex, no
 * hace falta conservar la fila de staging) — así, si hay pendientes y se
 * vuelve a confirmar más tarde, nunca se duplica lo que ya se subió.
 */
export async function confirmarLoteCarga(loteId: string): Promise<{ creados: number; actualizados: number; pendientes: string[] }> {
  const session = await getSessionEscritura()
  const lote = await obtenerLoteEditable(loteId, session)
  const items = await db.itemLoteCarga.findMany({ where: { loteId: lote.id }, orderBy: { createdAt: "asc" } })

  let creados = 0
  let actualizados = 0
  const pendientes: string[] = []

  for (const item of items) {
    const entradas = parseEntradas(item.entradas).filter((e) => e.cantidad > 0)
    if (!item.nombre.trim() || entradas.length === 0) {
      pendientes.push(item.codigoBarras)
      continue
    }

    try {
      let producto = await db.producto.findFirst({ where: { userId: session.user.id, codigoBarras: item.codigoBarras } })
      let esNuevo = false
      if (!producto) {
        producto = await db.producto.create({
          data: {
            nombre: item.nombre.trim(),
            categoria: item.categoria,
            precio: item.precio,
            descripcion: item.descripcion,
            codigoBarras: item.codigoBarras,
            unidadMedida: "unidad",
            formaVenta: "unidad",
            controlaInventario: true,
            stock: 0,
            userId: session.user.id,
          },
        })
        esNuevo = true
      }

      for (const entrada of entradas) {
        await registrarMovimientoStock({
          productoId: producto.id,
          userId: session.user.id,
          tipo: "reposicion",
          cantidad: entrada.cantidad,
          costoUnitario: entrada.costo,
          fechaVencimiento: entrada.fechaVencimiento ? new Date(entrada.fechaVencimiento) : null,
          observacion: "Carga colaborativa de productos",
        })
      }

      if (esNuevo) creados++
      else actualizados++
      await registrarProductoGlobal(producto.codigoBarras, producto.nombre, producto.categoria)
      await db.itemLoteCarga.delete({ where: { id: item.id } })
    } catch (err) {
      Sentry.captureException(err, { extra: { loteId, codigoBarras: item.codigoBarras } })
      pendientes.push(item.codigoBarras)
    }
  }

  await db.loteCarga.update({
    where: { id: lote.id },
    data: { estado: pendientes.length === 0 ? "confirmado" : "abierto" },
  })

  revalidatePath("/dashboard/productos")
  revalidatePath("/dashboard/productos/escanear-nuevos")
  return { creados, actualizados, pendientes }
}
