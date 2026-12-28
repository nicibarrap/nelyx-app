// Clases de Tailwind (variantes arbitrarias por descendiente) para
// estilizar el HTML libre que produce el editor del blog — se usan tanto en
// el editor del panel admin (components/shared/editor-blog.tsx) como en la
// página pública del artículo (app/blog/[slug]/page.tsx), para que luzcan
// exactamente igual. Pensadas para fondo claro (el blog público usa tema
// claro, ver app/blog).
//
// Vive en components/ y no en lib/ a propósito: el content globbing de
// Tailwind (tailwind.config.js) solo escanea app/** y components/** — una
// versión anterior de esto vivía en lib/blog.ts y Tailwind nunca generaba
// las clases (quedaban "purgadas"), dejando el texto del artículo
// invisible (heredaba el color por defecto en vez de los explícitos de acá).
export const CLASES_CONTENIDO_BLOG =
  "[&_h2]:text-2xl [&_h2]:font-bold [&_h2]:text-slate-900 [&_h2]:mt-8 [&_h2]:mb-3 " +
  "[&_h3]:text-xl [&_h3]:font-bold [&_h3]:text-slate-900 [&_h3]:mt-6 [&_h3]:mb-2 " +
  "[&_h4]:text-lg [&_h4]:font-bold [&_h4]:text-slate-900 [&_h4]:mt-5 [&_h4]:mb-2 " +
  "[&_p]:mb-4 [&_p]:leading-relaxed [&_p]:text-slate-700 " +
  "[&_ul]:list-disc [&_ul]:pl-6 [&_ul]:mb-4 [&_ul]:text-slate-700 " +
  "[&_ol]:list-decimal [&_ol]:pl-6 [&_ol]:mb-4 [&_ol]:text-slate-700 " +
  "[&_li]:mb-1 " +
  "[&_a]:underline [&_a]:text-emerald-700 [&_a]:font-medium " +
  "[&_blockquote]:border-l-4 [&_blockquote]:border-emerald-300 [&_blockquote]:pl-4 [&_blockquote]:italic [&_blockquote]:text-slate-600 [&_blockquote]:my-4 " +
  "[&_img]:rounded-xl [&_img]:my-5 [&_img]:w-full " +
  "[&_strong]:font-bold [&_strong]:text-slate-900 " +
  "[&_pre]:bg-slate-900 [&_pre]:text-slate-100 [&_pre]:rounded-lg [&_pre]:p-4 [&_pre]:overflow-x-auto [&_pre]:my-4 [&_pre]:text-sm"
