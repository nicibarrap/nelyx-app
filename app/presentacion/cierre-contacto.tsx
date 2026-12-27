import { linkWhatsApp } from "./constantes"
import { IconoWhatsApp } from "./iconos"
import { FormularioDemo } from "./formulario-demo"

// Reemplaza el viejo cierre centrado (max-w-md, un solo CTA arriba del
// formulario) por la tarjeta de 2 columnas pedida — mismo fondo oscuro y
// grilla sutil que "Por qué Nelyx" (ver por-que-nelyx.tsx) para que la
// franja oscura final de la página (este bloque + el footer) se sienta
// continua, sin quiebre de color entre ambos.
export function CierreContacto({ titulo = "¿Listo para empezar?" }: { titulo?: string }) {
  return (
    <section
      className="w-full pt-20 md:pt-28 pb-16 px-4 sm:px-6 relative overflow-x-clip"
      style={{ width: "100vw", marginInline: "calc(50% - 50vw)", background: "#070B14" }}
    >
      <div className="absolute inset-0 pointer-events-none" aria-hidden="true" style={{
        backgroundImage:
          "linear-gradient(rgba(148,197,255,0.05) 1px, transparent 1px), linear-gradient(90deg, rgba(148,197,255,0.05) 1px, transparent 1px)",
        backgroundSize: "42px 42px",
        maskImage: "radial-gradient(ellipse 80% 60% at 50% 50%, black 30%, transparent 85%)",
        WebkitMaskImage: "radial-gradient(ellipse 80% 60% at 50% 50%, black 30%, transparent 85%)",
      }} />
      <div className="absolute rounded-full pointer-events-none" aria-hidden="true" style={{
        width: 420, height: 420, top: "-10%", right: "-8%",
        background: "radial-gradient(circle, rgba(52,211,153,0.14), transparent 70%)", filter: "blur(70px)",
      }} />
      <div className="absolute rounded-full pointer-events-none" aria-hidden="true" style={{
        width: 380, height: 380, bottom: "-15%", left: "-6%",
        background: "radial-gradient(circle, rgba(56,189,248,0.12), transparent 70%)", filter: "blur(70px)",
      }} />

      <div className="relative max-w-5xl mx-auto">
        <div className="bg-white/[0.03] backdrop-blur-sm border border-white/10 rounded-3xl p-6 sm:p-8 md:p-12">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
            <div className="lg:col-span-5">
              <h2 className="font-heading text-3xl md:text-4xl font-bold text-white tracking-tight">{titulo}</h2>
              <p className="text-slate-400 mt-3 leading-relaxed font-sans">
                Activa tu primer mes gratis o conversa con nuestro equipo para agendar una demo.
              </p>
              <a
                href={linkWhatsApp()}
                target="_blank"
                rel="noopener noreferrer"
                className="bg-emerald-500 hover:bg-emerald-400 text-white font-semibold rounded-xl px-6 py-3.5 mt-6 inline-flex items-center justify-center gap-2.5 w-full sm:w-auto transition-colors"
              >
                <IconoWhatsApp className="w-5 h-5" color="#fff" /> Hablar por WhatsApp
              </a>
            </div>

            {/* Separador — horizontal con texto en celular/tablet, línea
                vertical en escritorio (lg:border-l en la columna derecha). */}
            <div className="lg:hidden flex items-center gap-3">
              <span className="flex-1 border-t border-white/10" />
              <span className="text-xs text-slate-500 font-sans shrink-0">o te contactamos nosotros:</span>
              <span className="flex-1 border-t border-white/10" />
            </div>

            <div className="lg:col-span-7 lg:border-l lg:border-white/10 lg:pl-12">
              <h3 className="font-heading text-xl font-semibold text-white">¿Prefieres que te contactemos?</h3>
              <p className="text-sm text-slate-400 mt-1 mb-5 font-sans">Déjanos tus datos y te escribimos para coordinar tu demo.</p>
              <FormularioDemo variante="incrustado" />
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
