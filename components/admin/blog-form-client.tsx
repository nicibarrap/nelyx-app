"use client"
import { useRouter } from "next/navigation"
import { useState, useTransition } from "react"
import { toast } from "sonner"
import { EditorBlog } from "@/components/shared/editor-blog"
import { subirImagenBlog, validarImagenBlog } from "@/lib/blog-cliente"
import { crearPostBlog, actualizarPostBlog, cambiarPublicacionPostBlog } from "@/app/actions/blog-acciones"

type PostExistente = {
  id: string
  titulo: string
  resumen: string
  contenido: string
  imagenPortada: string | null
  imagenPortadaAncho: number | null
  imagenPortadaAlto: number | null
  metaDescripcion: string | null
  autorNombre: string | null
  publicado: boolean
  slug: string
}

export function BlogFormClient({ postExistente }: { postExistente?: PostExistente }) {
  const router = useRouter()
  const [titulo, setTitulo] = useState(postExistente?.titulo ?? "")
  const [resumen, setResumen] = useState(postExistente?.resumen ?? "")
  const [contenido, setContenido] = useState(postExistente?.contenido ?? "")
  const [imagenPortada, setImagenPortada] = useState<string | null>(postExistente?.imagenPortada ?? null)
  const [imagenPortadaAncho, setImagenPortadaAncho] = useState<number | null>(postExistente?.imagenPortadaAncho ?? null)
  const [imagenPortadaAlto, setImagenPortadaAlto] = useState<number | null>(postExistente?.imagenPortadaAlto ?? null)
  const [metaDescripcion, setMetaDescripcion] = useState(postExistente?.metaDescripcion ?? "")
  const [autorNombre, setAutorNombre] = useState(postExistente?.autorNombre ?? "")
  const [subiendoPortada, setSubiendoPortada] = useState(false)
  const [pending, start] = useTransition()

  async function subirPortada(file: File) {
    const error = validarImagenBlog(file)
    if (error) { toast.error(error); return }
    setSubiendoPortada(true)
    try {
      const { url, ancho, alto } = await subirImagenBlog(file)
      setImagenPortada(url)
      setImagenPortadaAncho(ancho)
      setImagenPortadaAlto(alto)
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "No se pudo subir la imagen")
    } finally {
      setSubiendoPortada(false)
    }
  }

  function guardar(publicarAhora: boolean) {
    if (!titulo.trim()) { toast.error("Ponele un título al artículo"); return }
    if (!resumen.trim()) { toast.error("El resumen es obligatorio (se usa en el listado y como descripción para buscadores)"); return }

    start(async () => {
      try {
        const datos = {
          titulo,
          resumen,
          contenido,
          imagenPortada,
          imagenPortadaAncho,
          imagenPortadaAlto,
          metaDescripcion: metaDescripcion || null,
          autorNombre: autorNombre || null,
        }
        const post = postExistente
          ? await actualizarPostBlog(postExistente.id, datos)
          : await crearPostBlog(datos)

        if (publicarAhora && !post.publicado) await cambiarPublicacionPostBlog(post.id, true)
        if (!publicarAhora && postExistente?.publicado) await cambiarPublicacionPostBlog(post.id, false)

        toast.success(publicarAhora ? "Artículo publicado" : "Guardado como borrador")
        router.push("/admin/blog")
        router.refresh()
      } catch (e) {
        toast.error(e instanceof Error ? e.message : "No se pudo guardar")
      }
    })
  }

  return (
    <div className="space-y-4 pb-10">
      <div>
        <label className="text-xs font-semibold text-[var(--c-text3)]">Título</label>
        <input
          value={titulo}
          onChange={e => setTitulo(e.target.value)}
          placeholder="Ej: 5 errores comunes al llevar el control de stock de tu almacén"
          className="w-full h-11 mt-1 bg-[var(--c-input)] border border-[var(--c-border)] rounded-xl px-3 text-sm text-[var(--c-text)] placeholder:text-[var(--c-text4)] outline-none focus:border-emerald-500"
        />
      </div>

      <div>
        <label className="text-xs font-semibold text-[var(--c-text3)]">Resumen (se muestra en el listado del blog)</label>
        <textarea
          value={resumen}
          onChange={e => setResumen(e.target.value)}
          maxLength={300}
          rows={2}
          placeholder="2-3 líneas que resuman de qué trata el artículo"
          className="w-full mt-1 bg-[var(--c-input)] border border-[var(--c-border)] rounded-xl px-3 py-2 text-sm text-[var(--c-text)] placeholder:text-[var(--c-text4)] outline-none focus:border-emerald-500 resize-none"
        />
      </div>

      <div>
        <label className="text-xs font-semibold text-[var(--c-text3)]">Imagen de portada</label>
        <div className="mt-1 flex items-center gap-3">
          {imagenPortada ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={imagenPortada} alt="Portada" className="w-24 h-16 object-cover rounded-lg border border-[var(--c-border)]" />
          ) : (
            <div className="w-24 h-16 rounded-lg border border-dashed border-[var(--c-border)] flex items-center justify-center text-[10px] text-[var(--c-text4)]">Sin imagen</div>
          )}
          <label className="text-xs font-semibold text-emerald-600 hover:text-emerald-500 cursor-pointer">
            {subiendoPortada ? "Subiendo…" : imagenPortada ? "Cambiar imagen" : "Subir imagen"}
            <input type="file" accept="image/png,image/jpeg,image/webp,image/gif" className="hidden"
              onChange={e => { const f = e.target.files?.[0]; if (f) subirPortada(f); e.target.value = "" }} />
          </label>
        </div>
      </div>

      <div>
        <label className="text-xs font-semibold text-[var(--c-text3)]">Contenido</label>
        <div className="mt-1">
          <EditorBlog contenidoInicial={contenido} onChange={setContenido} />
        </div>
      </div>

      <details className="group">
        <summary className="text-xs font-semibold text-[var(--c-text3)] cursor-pointer select-none">SEO avanzado (opcional)</summary>
        <div className="mt-2 space-y-3">
          <div>
            <label className="text-xs font-semibold text-[var(--c-text3)]">Meta descripción (para Google — si se deja vacío, se usa el resumen)</label>
            <textarea
              value={metaDescripcion}
              onChange={e => setMetaDescripcion(e.target.value)}
              maxLength={160}
              rows={2}
              className="w-full mt-1 bg-[var(--c-input)] border border-[var(--c-border)] rounded-xl px-3 py-2 text-sm text-[var(--c-text)] outline-none focus:border-emerald-500 resize-none"
            />
          </div>
          <div>
            <label className="text-xs font-semibold text-[var(--c-text3)]">Autor (se muestra en el artículo)</label>
            <input
              value={autorNombre}
              onChange={e => setAutorNombre(e.target.value)}
              className="w-full h-10 mt-1 bg-[var(--c-input)] border border-[var(--c-border)] rounded-xl px-3 text-sm text-[var(--c-text)] outline-none focus:border-emerald-500"
            />
          </div>
        </div>
      </details>

      <div className="flex items-center gap-2 pt-2 sticky bottom-0 bg-[var(--c-bg)] py-3 border-t border-[var(--c-border2)]">
        <button disabled={pending} onClick={() => guardar(false)}
          className="h-10 px-4 border border-[var(--c-border)] text-[var(--c-text)] text-sm font-semibold rounded-xl hover:bg-[var(--c-hover)] disabled:opacity-50">
          Guardar borrador
        </button>
        <button disabled={pending} onClick={() => guardar(true)}
          className="h-10 px-4 bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-white text-sm font-semibold rounded-xl">
          {pending ? "Guardando…" : postExistente?.publicado ? "Guardar cambios" : "Publicar"}
        </button>
      </div>
    </div>
  )
}
