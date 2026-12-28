import type { Metadata } from "next"
import Link from "next/link"
import { BlogFormClient } from "@/components/admin/blog-form-client"

export const metadata: Metadata = { title: "Nuevo artículo — Admin" }

export default function NuevoPostBlogPage() {
  return (
    <div className="max-w-2xl mx-auto p-4 md:p-6 space-y-4 animate-fade-up">
      <Link href="/admin/blog" className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--c-text3)] hover:text-sky-400 transition-colors w-fit">
        ← Volver al blog
      </Link>
      <h1 className="text-2xl font-bold text-[var(--c-text)] tracking-tight">Nuevo artículo</h1>
      <BlogFormClient />
    </div>
  )
}
