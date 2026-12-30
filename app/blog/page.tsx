import type { Metadata } from "next"
import Image from "next/image"
import Link from "next/link"
import { db } from "@/lib/db"
import { NavLanding, FooterLanding } from "@/app/presentacion/nav-footer-landing"

const TITULO_SEO = "Blog de Nelyx — gestión y finanzas para pymes chilenas"
const DESCRIPCION = "Artículos prácticos sobre ventas, stock, caja y finanzas para dueños de almacenes, botillerías, ferreterías y otros pequeños negocios en Chile."

export const metadata: Metadata = {
  title: TITULO_SEO,
  description: DESCRIPCION,
  alternates: { canonical: "https://nelyx.cl/blog" },
  openGraph: {
    title: TITULO_SEO,
    description: DESCRIPCION,
    url: "https://nelyx.cl/blog",
    siteName: "Nelyx",
    locale: "es_CL",
    type: "website",
  },
}

function formatFecha(fecha: Date) {
  return fecha.toLocaleDateString("es-CL", { day: "2-digit", month: "long", year: "numeric" })
}

export default async function BlogPage() {
  const posts = await db.postBlog.findMany({
    where: { publicado: true },
    orderBy: { fechaPublicacion: "desc" },
    select: { slug: true, titulo: true, resumen: true, imagenPortada: true, fechaPublicacion: true },
  })

  return (
    <div className="min-h-dvh flex flex-col relative overflow-x-clip" style={{ background: "#030b1f" }}>
      <NavLanding />

      <main className="bg-white flex-1">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 py-14 sm:py-20">
          <div className="max-w-2xl">
            <h1 className="text-3xl sm:text-4xl font-bold text-slate-900 tracking-tight">Blog de Nelyx</h1>
            <p className="text-slate-600 mt-3 text-base sm:text-lg leading-relaxed">{DESCRIPCION}</p>
          </div>

          {posts.length === 0 ? (
            <p className="text-slate-500 mt-12 text-sm">Todavía no hay artículos publicados — vuelve pronto.</p>
          ) : (
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6 mt-10">
              {posts.map(post => (
                <Link key={post.slug} href={`/blog/${post.slug}`} className="group flex flex-col rounded-2xl border border-slate-200 overflow-hidden hover:border-emerald-300 hover:shadow-lg transition-all">
                  <div className="relative aspect-[16/10] bg-slate-100 overflow-hidden">
                    {post.imagenPortada ? (
                      <Image
                        src={post.imagenPortada}
                        alt={post.titulo}
                        fill
                        sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw"
                        className="object-cover group-hover:scale-105 transition-transform duration-300"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-4xl">📝</div>
                    )}
                  </div>
                  <div className="p-5 flex-1 flex flex-col">
                    {post.fechaPublicacion && <p className="text-[11px] font-semibold text-emerald-700">{formatFecha(post.fechaPublicacion)}</p>}
                    <h2 className="text-base font-bold text-slate-900 mt-1.5 leading-snug group-hover:text-emerald-700 transition-colors">{post.titulo}</h2>
                    <p className="text-sm text-slate-600 mt-2 leading-relaxed line-clamp-3">{post.resumen}</p>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </div>
      </main>

      <FooterLanding />
    </div>
  )
}
