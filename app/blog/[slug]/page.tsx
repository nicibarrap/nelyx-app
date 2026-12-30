import type { Metadata } from "next"
import Image from "next/image"
import Link from "next/link"
import { notFound } from "next/navigation"
import { db } from "@/lib/db"
import { sanitizarHtmlBlog } from "@/lib/blog"
import { CLASES_CONTENIDO_BLOG } from "@/components/shared/clases-contenido-blog"
import { NavLanding, FooterLanding } from "@/app/presentacion/nav-footer-landing"
import { linkWhatsApp } from "@/app/presentacion/constantes"

async function obtenerPostPublicado(slug: string) {
  return db.postBlog.findFirst({ where: { slug, publicado: true } })
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params
  const post = await obtenerPostPublicado(slug)
  if (!post) return {}

  const descripcion = post.metaDescripcion || post.resumen
  const url = `https://nelyx.cl/blog/${post.slug}`

  return {
    title: post.titulo,
    description: descripcion,
    alternates: { canonical: url },
    openGraph: {
      title: post.titulo,
      description: descripcion,
      url,
      siteName: "Nelyx",
      locale: "es_CL",
      type: "article",
      images: post.imagenPortada ? [{ url: post.imagenPortada }] : undefined,
      publishedTime: post.fechaPublicacion?.toISOString(),
    },
  }
}

function formatFecha(fecha: Date) {
  return fecha.toLocaleDateString("es-CL", { day: "2-digit", month: "long", year: "numeric" })
}

export default async function PostBlogPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const post = await obtenerPostPublicado(slug)
  if (!post) notFound()

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: post.titulo,
    description: post.metaDescripcion || post.resumen,
    image: post.imagenPortada ? [post.imagenPortada] : undefined,
    datePublished: post.fechaPublicacion?.toISOString(),
    dateModified: post.updatedAt.toISOString(),
    author: { "@type": "Person", name: post.autorNombre || "Nelyx" },
    publisher: { "@type": "Organization", name: "Nelyx" },
    mainEntityOfPage: { "@type": "WebPage", "@id": `https://nelyx.cl/blog/${post.slug}` },
  }

  return (
    <div className="min-h-dvh flex flex-col relative overflow-x-clip" style={{ background: "#030b1f" }}>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <NavLanding />

      <main className="bg-white flex-1">
        <article className="max-w-2xl mx-auto px-4 sm:px-6 py-12 sm:py-16">
          <Link href="/blog" className="text-xs font-semibold text-emerald-700 hover:text-emerald-600">← Volver al blog</Link>

          <h1 className="text-2xl sm:text-4xl font-bold text-slate-900 tracking-tight mt-4 leading-tight">{post.titulo}</h1>
          <p className="text-sm text-slate-500 mt-3">
            {post.autorNombre ? `${post.autorNombre} · ` : ""}
            {post.fechaPublicacion && formatFecha(post.fechaPublicacion)}
          </p>

          {post.imagenPortada && post.imagenPortadaAncho && post.imagenPortadaAlto ? (
            <Image
              src={post.imagenPortada}
              alt={post.titulo}
              width={post.imagenPortadaAncho}
              height={post.imagenPortadaAlto}
              sizes="(min-width: 672px) 672px, 100vw"
              className="w-full h-auto rounded-2xl mt-6 object-cover"
              priority
            />
          ) : post.imagenPortada ? (
            // Posts de antes de este cambio, sin ancho/alto guardado todavía
            // (next/image los necesita para reservar el espacio) — se suben
            // de nuevo la próxima vez que se edite el post.
            // eslint-disable-next-line @next/next/no-img-element
            <img src={post.imagenPortada} alt={post.titulo} className="w-full rounded-2xl mt-6 object-cover" />
          ) : null}

          <div
            className={`mt-8 ${CLASES_CONTENIDO_BLOG}`}
            dangerouslySetInnerHTML={{ __html: sanitizarHtmlBlog(post.contenido) }}
          />

          <div className="mt-12 rounded-2xl border border-emerald-200 bg-emerald-50 p-6 text-center">
            <p className="text-base font-bold text-slate-900">¿Tienes un almacén, botillería o ferretería?</p>
            <p className="text-sm text-slate-600 mt-1.5">Nelyx te ayuda a controlar ventas, caja y stock desde el celular o el computador.</p>
            <a href={linkWhatsApp()} target="_blank" rel="noopener noreferrer"
              className="inline-flex items-center justify-center h-11 px-6 mt-4 bg-emerald-500 hover:bg-emerald-400 text-white text-sm font-semibold rounded-xl transition-colors">
              Conocer Nelyx
            </a>
          </div>
        </article>
      </main>

      <FooterLanding />
    </div>
  )
}
