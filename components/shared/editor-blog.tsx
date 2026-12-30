"use client"
// Editor de texto enriquecido para el blog (/admin/blog) — Tiptap con lo
// justo para un artículo: títulos, negrita/cursiva, listas, cita, link e
// imágenes. El HTML que entrega (vía onChange) NO es confiable por sí solo:
// siempre se vuelve a sanitizar en el servidor (ver sanitizarHtmlBlog en
// lib/blog.ts) antes de guardarse.
import { useEditor, EditorContent } from "@tiptap/react"
import StarterKit from "@tiptap/starter-kit"
import ImageExtension from "@tiptap/extension-image"
import LinkExtension from "@tiptap/extension-link"
import Placeholder from "@tiptap/extension-placeholder"
import { useRef, useState } from "react"
import { toast } from "sonner"
import { subirImagenBlog } from "@/lib/blog-cliente"
import { CLASES_CONTENIDO_BLOG } from "@/components/shared/clases-contenido-blog"

function BotonBarra({ activo, onClick, children, title }: { activo?: boolean; onClick: () => void; children: React.ReactNode; title: string }) {
  return (
    <button
      type="button"
      title={title}
      onMouseDown={e => e.preventDefault()}
      onClick={onClick}
      className={`h-8 min-w-8 px-2 rounded-lg text-xs font-bold transition-colors ${
        activo ? "bg-emerald-500/15 text-emerald-700" : "text-slate-500 hover:bg-slate-100"
      }`}
    >
      {children}
    </button>
  )
}

export function EditorBlog({ contenidoInicial, onChange }: { contenidoInicial: string; onChange: (html: string) => void }) {
  const [subiendoImagen, setSubiendoImagen] = useState(false)
  const inputImagenRef = useRef<HTMLInputElement>(null)

  const editor = useEditor({
    extensions: [
      StarterKit.configure({ heading: { levels: [2, 3, 4] } }),
      ImageExtension,
      LinkExtension.configure({ openOnClick: false, autolink: true }),
      Placeholder.configure({ placeholder: "Escribí el artículo acá…" }),
    ],
    content: contenidoInicial,
    immediatelyRender: false,
    onUpdate: ({ editor }) => onChange(editor.getHTML()),
    editorProps: {
      attributes: {
        class: `min-h-[320px] outline-none ${CLASES_CONTENIDO_BLOG}`,
      },
    },
  })

  if (!editor) return null

  async function agregarImagen(file: File, alt: string) {
    setSubiendoImagen(true)
    try {
      const { url } = await subirImagenBlog(file)
      editor!.chain().focus().setImage({ src: url, alt }).run()
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "No se pudo subir la imagen")
    } finally {
      setSubiendoImagen(false)
    }
  }

  function agregarLink() {
    const url = window.prompt("URL del link:")
    if (!url) return
    editor!.chain().focus().extendMarkRange("link").setLink({ href: url }).run()
  }

  return (
    <div className="border border-[var(--c-border)] rounded-2xl overflow-hidden bg-white">
      <div className="flex flex-wrap items-center gap-0.5 p-1.5 border-b border-[var(--c-border)] bg-slate-50">
        <BotonBarra title="Título" activo={editor.isActive("heading", { level: 2 })} onClick={() => editor.chain().focus().toggleHeading({ level: 2 }).run()}>H2</BotonBarra>
        <BotonBarra title="Subtítulo" activo={editor.isActive("heading", { level: 3 })} onClick={() => editor.chain().focus().toggleHeading({ level: 3 }).run()}>H3</BotonBarra>
        <span className="w-px h-5 bg-[var(--c-border)] mx-1" />
        <BotonBarra title="Negrita" activo={editor.isActive("bold")} onClick={() => editor.chain().focus().toggleBold().run()}><span className="font-bold">N</span></BotonBarra>
        <BotonBarra title="Cursiva" activo={editor.isActive("italic")} onClick={() => editor.chain().focus().toggleItalic().run()}><span className="italic">K</span></BotonBarra>
        <span className="w-px h-5 bg-[var(--c-border)] mx-1" />
        <BotonBarra title="Lista con viñetas" activo={editor.isActive("bulletList")} onClick={() => editor.chain().focus().toggleBulletList().run()}>•—</BotonBarra>
        <BotonBarra title="Lista numerada" activo={editor.isActive("orderedList")} onClick={() => editor.chain().focus().toggleOrderedList().run()}>1.</BotonBarra>
        <BotonBarra title="Cita" activo={editor.isActive("blockquote")} onClick={() => editor.chain().focus().toggleBlockquote().run()}>&ldquo;&rdquo;</BotonBarra>
        <span className="w-px h-5 bg-[var(--c-border)] mx-1" />
        <BotonBarra title="Link" activo={editor.isActive("link")} onClick={agregarLink}>🔗</BotonBarra>
        <BotonBarra title="Imagen" onClick={() => inputImagenRef.current?.click()}>{subiendoImagen ? "…" : "🖼"}</BotonBarra>
        <input
          ref={inputImagenRef}
          type="file"
          accept="image/png,image/jpeg,image/webp,image/gif"
          className="hidden"
          onChange={e => {
            const file = e.target.files?.[0]
            if (file) {
              const alt = window.prompt("Descripción breve de la imagen (alt, para SEO y accesibilidad):")
              if (alt !== null) agregarImagen(file, alt)
            }
            e.target.value = ""
          }}
        />
      </div>
      <div className="p-4">
        <EditorContent editor={editor} />
      </div>
    </div>
  )
}
