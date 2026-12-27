"use client"
import Link from "next/link"
import { useState, useTransition } from "react"
import { toast } from "sonner"
import { cambiarPublicacionPostBlog, eliminarPostBlog } from "@/app/actions/blog-acciones"

type Post = {
  id: string; slug: string; titulo: string; resumen: string; publicado: boolean
  fechaPublicacion: string | null; createdAt: string
}

function formatFecha(iso: string) {
  return new Date(iso).toLocaleDateString("es-CL", { day: "2-digit", month: "short", year: "numeric" })
}

export function BlogAdminClient({ postsIniciales }: { postsIniciales: Post[] }) {
  const [posts, setPosts] = useState(postsIniciales)
  const [pendingId, setPendingId] = useState<string | null>(null)
  const [pending, start] = useTransition()

  function togglePublicado(post: Post) {
    setPendingId(post.id)
    start(async () => {
      try {
        await cambiarPublicacionPostBlog(post.id, !post.publicado)
        setPosts(prev => prev.map(p => p.id === post.id ? { ...p, publicado: !p.publicado } : p))
        toast.success(post.publicado ? "Artículo despublicado" : "Artículo publicado")
      } catch (e) {
        toast.error(e instanceof Error ? e.message : "No se pudo actualizar")
      } finally {
        setPendingId(null)
      }
    })
  }

  function eliminar(post: Post) {
    if (!window.confirm(`¿Eliminar "${post.titulo}"? Esta acción no se puede deshacer.`)) return
    setPendingId(post.id)
    start(async () => {
      try {
        await eliminarPostBlog(post.id)
        setPosts(prev => prev.filter(p => p.id !== post.id))
        toast.success("Artículo eliminado")
      } catch (e) {
        toast.error(e instanceof Error ? e.message : "No se pudo eliminar")
      } finally {
        setPendingId(null)
      }
    })
  }

  return (
    <div className="space-y-4 animate-fade-up pb-6">
      <div className="flex flex-col gap-3">
        <Link href="/dashboard/resumen" className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--c-text3)] hover:text-sky-400 transition-colors w-fit">
          ← Volver al Dashboard
        </Link>
        <div className="flex items-start justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold text-[var(--c-text)] tracking-tight">Blog</h1>
            <p className="text-sm text-[var(--c-text3)] mt-0.5">Artículos públicos en nelyx.cl/blog.</p>
          </div>
          <Link href="/admin/blog/nuevo" className="flex-shrink-0 h-9 px-3.5 bg-emerald-500 hover:bg-emerald-400 text-white text-xs font-semibold rounded-xl inline-flex items-center">
            + Nuevo artículo
          </Link>
        </div>
      </div>

      {posts.length === 0 ? (
        <div className="bg-[var(--c-card)] border border-[var(--c-border)] rounded-2xl py-12 text-center text-sm text-[var(--c-text4)]">
          Todavía no hay artículos — creá el primero.
        </div>
      ) : (
        <div className="space-y-3">
          {posts.map(post => (
            <div key={post.id} className="bg-[var(--c-card)] border border-[var(--c-border)] rounded-2xl p-5">
              <div className="flex items-start justify-between gap-3 flex-wrap">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <p className="text-sm font-bold text-[var(--c-text)]">{post.titulo}</p>
                    <span className={`flex-shrink-0 text-[10px] font-bold px-2 py-0.5 rounded-full border ${
                      post.publicado ? "bg-emerald-500/10 text-emerald-400 border-emerald-500/20" : "bg-slate-500/10 text-slate-400 border-slate-500/20"
                    }`}>
                      {post.publicado ? "Publicado" : "Borrador"}
                    </span>
                  </div>
                  <p className="text-xs text-[var(--c-text3)] mt-1 line-clamp-2">{post.resumen}</p>
                  <p className="text-[10px] text-[var(--c-text4)] mt-1.5">
                    {post.publicado && post.fechaPublicacion ? `Publicado ${formatFecha(post.fechaPublicacion)}` : `Creado ${formatFecha(post.createdAt)}`}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2 mt-3 flex-wrap">
                <Link href={`/admin/blog/${post.id}`} className="h-8 px-3 border border-[var(--c-border)] text-[var(--c-text)] text-xs font-semibold rounded-lg hover:bg-[var(--c-hover)] inline-flex items-center">
                  Editar
                </Link>
                {post.publicado && (
                  <a href={`https://nelyx.cl/blog/${post.slug}`} target="_blank" rel="noopener noreferrer"
                    className="h-8 px-3 border border-[var(--c-border)] text-[var(--c-text)] text-xs font-semibold rounded-lg hover:bg-[var(--c-hover)] inline-flex items-center">
                    Ver en vivo ↗
                  </a>
                )}
                <button disabled={pending && pendingId === post.id} onClick={() => togglePublicado(post)}
                  className="h-8 px-3 border border-[var(--c-border)] text-[var(--c-text)] text-xs font-semibold rounded-lg hover:bg-[var(--c-hover)] disabled:opacity-50">
                  {post.publicado ? "Despublicar" : "Publicar"}
                </button>
                <button disabled={pending && pendingId === post.id} onClick={() => eliminar(post)}
                  className="h-8 px-3 text-red-500 text-xs font-semibold rounded-lg hover:bg-red-500/10 disabled:opacity-50">
                  Eliminar
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
