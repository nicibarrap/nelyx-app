"use server"
// ══════════════════════════════════════════════════════════════════════
// Único punto de entrada para "¿qué sabemos de este código de barras?",
// usado tanto por Escanear productos nuevos (modo individual) como por la
// carga colaborativa — ambos solo llaman a buscarProductoPorCodigoBarras,
// así que cualquier fuente que se sume acá beneficia a los dos sin tocar
// ninguna otra parte del código.
//
// Orden de búsqueda (se usa el primer resultado que aparezca):
//  1. CatalogoProducto (lib/catalogo-global.ts) — lo que CUALQUIER cuenta
//     de Nelyx ya confirmó antes para este mismo código. Es información
//     propia (nunca depende de internet) y la más relevante para un
//     almacén chileno, así que va primero.
//  2. Open Food Facts / Open Beauty Facts / Open Products Facts — mismo
//     proyecto, misma API, gratis y sin llave (solo piden identificarse
//     con un User-Agent propio). OFF cubre alimentos, OBF cosmética/
//     cuidado personal, OPF el resto (limpieza, varios).
//  3. UPCitemdb — catálogo general gratis sin llave, pero con un límite
//     bajo (~100 consultas/día en total, compartido por todo Nelyx), así
//     que va último entre los automáticos: no conviene gastarlo en algo
//     que ya resuelven las fuentes anteriores.
//  4. Wikidata — gratis, sin llave, pero muy poca cobertura de productos
//     de consumo masivo (mucho más orientada a marcas/entidades famosas).
//     Es el último recurso, casi nunca va a acertar, pero no cuesta nada
//     intentarlo.
//
// Ninguna fuente cubre todo lo que vende un almacén chileno, así que el
// resultado "no encontrado" sigue siendo normal — ver CatalogoProducto en
// schema.prisma para cómo esta app va llenando ese hueco con el tiempo.
// ══════════════════════════════════════════════════════════════════════
import { auth } from "@/lib/auth"
import { sugerirCategoria } from "@/lib/sugerencias-producto"
import { clasificarDesdeTags } from "@/lib/clasificacion-openfoodfacts"
import { verificarCuentaActivaOExpulsar } from "@/lib/sesion-activa"
import { obtenerProductoGlobal, registrarProductoGlobal } from "@/lib/catalogo-global"

const USER_AGENT = "Nelyx - Plataforma de gestion para almacenes chilenos - https://nelyx.vercel.app"

const FUENTES_OPEN_FACTS = [
  "https://world.openfoodfacts.org",
  "https://world.openbeautyfacts.org",
  "https://world.openproductsfacts.org",
]

const normalizar = (s: string) => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "")

export type ProductoEncontrado = { nombre: string; categoria: string | null; emoji: string | null }

async function buscarEnOpenFacts(base: string, codigo: string): Promise<ProductoEncontrado | null> {
  try {
    const res = await fetch(`${base}/api/v2/product/${encodeURIComponent(codigo)}.json`, {
      headers: { "User-Agent": USER_AGENT },
      signal: AbortSignal.timeout(6000), // no dejar a alguien esperando eterno si la red anda lenta
    })
    if (!res.ok) return null
    const data = await res.json()
    if (data?.status !== 1 || !data?.product) return null

    const nombreCrudo: string | undefined = data.product.product_name_es || data.product.product_name || data.product.generic_name_es || data.product.generic_name
    if (!nombreCrudo?.trim()) return null

    // Estas bases a veces solo tienen cargado el nombre de la variante/sabor,
    // sin el nombre genérico del producto ni la marca (ej. "Gold Lúcuma y
    // Nueces" en vez de "Soprole Gold Lúcuma y Nueces", o "Tradición" en vez
    // de "Nescafé Tradición") — si la marca no aparece ya en el nombre, se la
    // antepone para que el producto quede identificable.
    const primeraMarca = (data.product.brands as string | undefined)?.split(",")[0]?.trim()
    const nombre = primeraMarca && !normalizar(nombreCrudo).includes(normalizar(primeraMarca))
      ? `${primeraMarca} ${nombreCrudo.trim()}`
      : nombreCrudo.trim()

    // 1° intento: la clasificación real de la fuente (trae también el
    // emoji, ver MAPEO_CLASIFICACION). 2° intento (respaldo): nuestro propio
    // sistema de palabras clave sobre el nombre, para cuando no trae una
    // categoría que reconozcamos — ahí no hay emoji todavía, lo resuelve
    // getEmojiProducto() en el cliente a partir del nombre/categoría.
    const clasificacion = clasificarDesdeTags(data.product.categories_tags)
    const categoria = clasificacion.categoria ?? sugerirCategoria(nombre).categoria

    return { nombre, categoria, emoji: clasificacion.emoji }
  } catch {
    return null // timeout, sin internet, o código no encontrado — todos se tratan igual: "no se pudo autocompletar"
  }
}

/** Catálogo general (no especializado en alimentos/cosmética) — gratis,
 * sin llave, pero con cuota diaria baja compartida por toda la app, así
 * que solo se consulta cuando nada anterior encontró nada. Sin categoría
 * propia confiable que valga la pena parsear: se usa el mismo adivinador
 * de palabras clave que de respaldo en Open Facts. */
async function buscarEnUpcItemDb(codigo: string): Promise<ProductoEncontrado | null> {
  try {
    const res = await fetch(`https://api.upcitemdb.com/prod/trial/lookup?upc=${encodeURIComponent(codigo)}`, {
      headers: { "User-Agent": USER_AGENT, Accept: "application/json" },
      signal: AbortSignal.timeout(6000),
    })
    if (!res.ok) return null
    const data = await res.json()
    const item = data?.items?.[0]
    const nombre: string | undefined = item?.title
    if (!nombre?.trim()) return null
    const categoria = sugerirCategoria(nombre).categoria
    return { nombre: nombre.trim(), categoria, emoji: null }
  } catch {
    return null
  }
}

/** Último recurso: Wikidata tiene muy poca cobertura de productos de
 * consumo masivo (está pensada para entidades/marcas notables, no para
 * "qué hay en la góndola"), pero es gratis y sin llave, así que no cuesta
 * nada intentarlo antes de darse por vencido. */
async function buscarEnWikidata(codigo: string): Promise<ProductoEncontrado | null> {
  try {
    const query = `SELECT ?itemLabel WHERE { ?item wdt:P3962 "${codigo}". SERVICE wikibase:label { bd:serviceParam wikibase:language "es,en". } } LIMIT 1`
    const res = await fetch(`https://query.wikidata.org/sparql?format=json&query=${encodeURIComponent(query)}`, {
      headers: { "User-Agent": USER_AGENT, Accept: "application/sparql-results+json" },
      signal: AbortSignal.timeout(6000),
    })
    if (!res.ok) return null
    const data = await res.json()
    const nombre: string | undefined = data?.results?.bindings?.[0]?.itemLabel?.value
    if (!nombre?.trim()) return null
    const categoria = sugerirCategoria(nombre).categoria
    return { nombre: nombre.trim(), categoria, emoji: null }
  } catch {
    return null
  }
}

export async function buscarProductoPorCodigoBarras(codigoBarras: string): Promise<ProductoEncontrado | null> {
  // Sin esto, esta Server Action quedaba como un proxy abierto: cualquiera
  // en internet (sin cuenta en Nelyx) podía llamarla directo para hacer
  // consultas gratis a través del servidor de Nelyx, sin límite — arriesgando
  // que estas fuentes terminen bloqueando el User-Agent/IP de Nelyx por
  // volumen ajeno al uso real de la app.
  const session = await auth()
  if (!session?.user?.id) throw new Error("No autorizado")
  await verificarCuentaActivaOExpulsar(session)
  const codigo = codigoBarras.trim()
  if (!codigo) return null

  const yaConocido = await obtenerProductoGlobal(codigo).catch(() => null)
  if (yaConocido) return yaConocido

  for (const base of FUENTES_OPEN_FACTS) {
    const resultado = await buscarEnOpenFacts(base, codigo)
    if (resultado) {
      // Se espera a que termine de guardarse (es un insert local, rápido) —
      // en un entorno serverless, una escritura "fire and forget" puede
      // quedar cortada a mitad de camino apenas se manda la respuesta. Es
      // una mejora para la próxima vez que cualquiera escanee este mismo
      // código (ver CatalogoProducto en schema.prisma), nunca el motivo de
      // esta consulta, así que un error acá no debe impedir devolver el
      // resultado (registrarProductoGlobal ya nunca lanza).
      await registrarProductoGlobal(codigo, resultado.nombre, resultado.categoria)
      return resultado
    }
  }

  const porUpcItemDb = await buscarEnUpcItemDb(codigo)
  if (porUpcItemDb) {
    await registrarProductoGlobal(codigo, porUpcItemDb.nombre, porUpcItemDb.categoria)
    return porUpcItemDb
  }

  const porWikidata = await buscarEnWikidata(codigo)
  if (porWikidata) {
    await registrarProductoGlobal(codigo, porWikidata.nombre, porWikidata.categoria)
    return porWikidata
  }

  return null
}
