import type { AcentoRubro } from "./datos-rubros"

// Mapa de clases/colores por acento de rubro — centralizado acá porque se usa
// en el nav (punto de color en el dropdown "Rubros"), el Hero (badge + glow
// de la ventana de la app) y la sección "Diseñado para..." (borde de la
// primera tarjeta + ícono de cabecera). Tailwind no permite interpolar el
// nombre de la clase (`bg-${acento}-500` no lo detecta el compilador), así
// que cada clase necesaria va completa y explícita acá.
export const ACENTOS: Record<
  AcentoRubro,
  {
    dot: string
    textoDestacado: string
    badge: string
    tituloDestacado: string
    glow: string
    ventana: string
    iconoCabecera: string
    tarjetaDestacada: string
    botonPrimario: string
  }
> = {
  emerald: {
    dot: "bg-emerald-400",
    textoDestacado: "text-emerald-400",
    badge: "bg-emerald-500/10 border border-emerald-500/25 text-emerald-400",
    tituloDestacado: "text-emerald-400",
    glow: "bg-emerald-500/20",
    ventana: "border-emerald-400/30 shadow-[0_0_60px_-15px_rgba(16,185,129,0.35)]",
    iconoCabecera: "bg-emerald-500",
    tarjetaDestacada: "border-emerald-400/60",
    botonPrimario: "bg-emerald-500 hover:bg-emerald-400",
  },
  violet: {
    dot: "bg-violet-400",
    textoDestacado: "text-violet-400",
    badge: "bg-violet-500/10 border border-violet-500/25 text-violet-300",
    tituloDestacado: "text-violet-400",
    glow: "bg-violet-600/25",
    ventana: "border-violet-400/30 shadow-[0_0_60px_-15px_rgba(124,58,237,0.4)]",
    iconoCabecera: "bg-violet-600",
    tarjetaDestacada: "border-violet-400/60",
    botonPrimario: "bg-violet-600 hover:bg-violet-500",
  },
  amber: {
    dot: "bg-amber-400",
    textoDestacado: "text-amber-400",
    badge: "bg-amber-500/10 border border-amber-500/25 text-amber-400",
    tituloDestacado: "text-amber-400",
    glow: "bg-amber-500/20",
    ventana: "border-amber-400/30 shadow-[0_0_60px_-15px_rgba(245,158,11,0.35)]",
    iconoCabecera: "bg-amber-600",
    tarjetaDestacada: "border-amber-400/60",
    botonPrimario: "bg-amber-600 hover:bg-amber-500",
  },
}
