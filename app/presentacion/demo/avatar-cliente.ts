// Mismos 8 colores y la misma fórmula de hash que components/clientes usa
// de verdad (AVATAR_COLORS + getAvatarColor) — compartido entre la pantalla
// de Clientes y la de Venta de la demo, para que el avatar se vea igual en
// las dos en vez de inventar dos aproximaciones distintas.
const AVATAR_COLORS = ["bg-sky-500", "bg-emerald-500", "bg-violet-500", "bg-amber-500", "bg-red-500", "bg-pink-500", "bg-teal-500", "bg-orange-500"]

export function getAvatarColor(nombre: string): string {
  const code = (nombre.charCodeAt(0) || 0) + (nombre.charCodeAt(1) || 0)
  return AVATAR_COLORS[code % AVATAR_COLORS.length]
}

export function getIniciales(nombre: string): string {
  const partes = nombre.split(" ")
  return ((partes[0]?.[0] ?? "") + (partes[1]?.[0] ?? "")).toUpperCase()
}
