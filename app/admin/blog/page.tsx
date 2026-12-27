import type { Metadata } from "next"
import { listarPostsBlogAdmin } from "@/app/actions/blog-acciones"
import { BlogAdminClient } from "@/components/admin/blog-admin-client"

export const metadata: Metadata = { title: "Blog — Admin" }

export default async function BlogAdminPage() {
  const posts = await listarPostsBlogAdmin()
  return (
    <div className="max-w-2xl mx-auto p-4 md:p-6">
      <BlogAdminClient postsIniciales={JSON.parse(JSON.stringify(posts))} />
    </div>
  )
}
