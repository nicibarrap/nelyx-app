// Centro de Aprendizaje — pestaña "Videos". Cada entrada es un video
// "oculto" (no listado) subido a YouTube — ver docs/AUDITORIA_CHECKLIST.md
// o preguntarle a Nelyx antes de sacar uno de la lista, ya que el link
// puede estar compartido con clientes. Agregar uno nuevo es solo sumar un
// objeto acá; no requiere cambios de schema ni deploy de otro tipo.

export type VideoAprende = {
  titulo: string
  descripcion: string
  youtubeId: string
  categoria: string
}

export const VIDEOS_APRENDE: VideoAprende[] = [
  {
    titulo: "Cómo cargar tu catálogo escaneando productos",
    descripcion: "Escanea cada código con la pistola, completa precio, costo y stock en el Excel, y súbelo para crear todos tus productos de una sola vez.",
    youtubeId: "IuRFsEv19CY",
    categoria: "Productos",
  },
]

export const CATEGORIAS_VIDEOS_APRENDE = Array.from(new Set(VIDEOS_APRENDE.map(v => v.categoria)))
