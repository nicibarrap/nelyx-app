import { db } from "@/lib/db"
import { getEmojiProducto } from "@/lib/emojis"
import * as Sentry from "@sentry/nextjs"

// ══════════════════════════════════════════════════════════════════════
// Diccionario código de barras → nombre/categoría/emoji compartido entre
// TODAS las cuentas de Nelyx (ver el comentario de CatalogoProducto en
// schema.prisma para el porqué). Vive en lib/ (no es "use server") porque
// se llama desde DENTRO de Server Actions que ya hicieron su propio
// getSessionEscritura — igual que registrarMovimientoStock en lib/stock.ts
// — nunca se expone como su propio endpoint.
// ══════════════════════════════════════════════════════════════════════

/**
 * Guarda en el diccionario compartido la primera vez que se ve un código
 * de barras con nombre. "Primero en escribir, gana" — createMany con
 * skipDuplicates nunca pisa una entrada ya cargada por otra cuenta (ni por
 * la misma), así un typo propio nunca corrompe el dato para los demás ni
 * para una corrección futura de uno mismo. Nunca debe poder romper la
 * acción real (crear/editar un producto, confirmar un lote) por esto —
 * de ahí el try/catch: es una mejora para el futuro, no el objetivo de la
 * operación que la llama.
 */
export async function registrarProductoGlobal(codigoBarras: string | null | undefined, nombre: string, categoria: string | null): Promise<void> {
  const codigo = codigoBarras?.trim()
  const nombreLimpio = nombre?.trim()
  if (!codigo || !nombreLimpio) return
  try {
    const emoji = getEmojiProducto(nombreLimpio, categoria)
    await db.catalogoProducto.createMany({
      data: [{ codigoBarras: codigo, nombre: nombreLimpio, categoria, emoji: emoji === "📦" ? null : emoji }],
      skipDuplicates: true,
    })
  } catch (err) {
    Sentry.captureException(err, { extra: { codigo, nombreLimpio } })
  }
}

/** Lo que cualquier cuenta ya haya confirmado antes para este código —
 * ver buscarProductoPorCodigoBarras en app/actions/openfoodfacts-acciones.ts,
 * que consulta esto primero, antes de salir a las fuentes externas. */
export async function obtenerProductoGlobal(codigoBarras: string): Promise<{ nombre: string; categoria: string | null; emoji: string | null } | null> {
  const codigo = codigoBarras.trim()
  if (!codigo) return null
  const fila = await db.catalogoProducto.findUnique({ where: { codigoBarras: codigo } })
  if (!fila) return null
  return { nombre: fila.nombre, categoria: fila.categoria, emoji: fila.emoji }
}
