"use server"
import { revalidatePath } from "next/cache"
import { db } from "@/lib/db"
import { auth } from "@/lib/auth"
import { verificarCuentaActivaOExpulsar } from "@/lib/sesion-activa"
import { sanitizarHtmlBlog, generarSlugBlog } from "@/lib/blog"

async function getAdminSession() {
  const session = await auth()
  if (!session || session.user.role !== "ADMIN" || session.user.esEmpleado) throw new Error("No autorizado")
  await verificarCuentaActivaOExpulsar(session)
  return session
}

function revalidarBlog(slugAnterior?: string | null) {
  revalidatePath("/admin/blog")
  revalidatePath("/blog")
  // sitemap.ts no tiene revalidate propio — sin esto, Google no se entera de
  // un post nuevo hasta el próximo deploy en vez de al publicarlo.
  revalidatePath("/sitemap.xml")
  if (slugAnterior) revalidatePath(`/blog/${slugAnterior}`)
}

export async function listarPostsBlogAdmin() {
  await getAdminSession()
  return db.postBlog.findMany({ orderBy: { createdAt: "desc" } })
}

export async function obtenerPostBlogAdmin(id: string) {
  await getAdminSession()
  const post = await db.postBlog.findUnique({ where: { id } })
  if (!post) throw new Error("Post no encontrado")
  return post
}

export async function crearPostBlog(datos: {
  titulo: string
  resumen: string
  contenido: string
  imagenPortada: string | null
  imagenPortadaAncho: number | null
  imagenPortadaAlto: number | null
  metaDescripcion: string | null
  autorNombre: string | null
}) {
  const session = await getAdminSession()
  const titulo = datos.titulo.trim()
  if (!titulo) throw new Error("El título es obligatorio")
  if (!datos.resumen.trim()) throw new Error("El resumen es obligatorio")

  const slugBase = generarSlugBlog(titulo)
  if (!slugBase) throw new Error("El título no genera una URL válida — probá con otro")

  // Mismo título puede repetirse (ej. una segunda parte) — se desambigua con
  // un sufijo numérico en vez de rechazar la publicación.
  let slug = slugBase
  let intento = 1
  while (await db.postBlog.findUnique({ where: { slug }, select: { id: true } })) {
    intento += 1
    slug = `${slugBase}-${intento}`
  }

  const post = await db.postBlog.create({
    data: {
      slug,
      titulo,
      resumen: datos.resumen.trim(),
      contenido: sanitizarHtmlBlog(datos.contenido),
      imagenPortada: datos.imagenPortada,
      imagenPortadaAncho: datos.imagenPortadaAncho,
      imagenPortadaAlto: datos.imagenPortadaAlto,
      metaDescripcion: datos.metaDescripcion?.trim() || null,
      autorNombre: datos.autorNombre?.trim() || session.user.name || null,
    },
  })
  revalidarBlog()
  return post
}

export async function actualizarPostBlog(
  id: string,
  datos: {
    titulo: string
    resumen: string
    contenido: string
    imagenPortada: string | null
    imagenPortadaAncho: number | null
    imagenPortadaAlto: number | null
    metaDescripcion: string | null
    autorNombre: string | null
  }
) {
  await getAdminSession()
  const titulo = datos.titulo.trim()
  if (!titulo) throw new Error("El título es obligatorio")
  if (!datos.resumen.trim()) throw new Error("El resumen es obligatorio")

  const actual = await db.postBlog.findUnique({ where: { id }, select: { slug: true } })
  if (!actual) throw new Error("Post no encontrado")

  const post = await db.postBlog.update({
    where: { id },
    data: {
      titulo,
      resumen: datos.resumen.trim(),
      contenido: sanitizarHtmlBlog(datos.contenido),
      imagenPortada: datos.imagenPortada,
      imagenPortadaAncho: datos.imagenPortadaAncho,
      imagenPortadaAlto: datos.imagenPortadaAlto,
      metaDescripcion: datos.metaDescripcion?.trim() || null,
      autorNombre: datos.autorNombre?.trim() || null,
    },
  })
  revalidarBlog(actual.slug)
  return post
}

export async function cambiarPublicacionPostBlog(id: string, publicado: boolean) {
  await getAdminSession()
  const actual = await db.postBlog.findUnique({ where: { id }, select: { slug: true, fechaPublicacion: true } })
  if (!actual) throw new Error("Post no encontrado")

  const post = await db.postBlog.update({
    where: { id },
    data: {
      publicado,
      // La primera vez que se publica se fija la fecha — si se despublica y
      // se vuelve a publicar después, se mantiene la fecha original en vez
      // de simular que es un artículo nuevo.
      fechaPublicacion: publicado && !actual.fechaPublicacion ? new Date() : undefined,
    },
  })
  revalidarBlog(actual.slug)
  return post
}

export async function eliminarPostBlog(id: string) {
  await getAdminSession()
  const post = await db.postBlog.delete({ where: { id } })
  revalidarBlog(post.slug)
  return post
}
