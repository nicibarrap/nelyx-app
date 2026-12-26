"use client"
import { useState } from "react"
import { Plus, Minus } from "lucide-react"
import { linkWhatsApp } from "./constantes"
import { IconoWhatsApp } from "./iconos"

const PREGUNTAS = [
  {
    pregunta: "¿Cuánto cuesta usar Nelyx?",
    respuesta:
      "El primer mes es gratis, sin tarjeta. Después tiene un plan mensual simple, sin contrato de permanencia — escríbenos por WhatsApp y te contamos el valor exacto para tu negocio.",
  },
  {
    pregunta: "¿Necesito instalar algo?",
    respuesta:
      "No. Nelyx funciona 100% en la nube desde el navegador de tu celular, tablet o computador — sin descargar nada ni requerir equipos especiales.",
  },
  {
    pregunta: "¿Mis datos están seguros?",
    respuesta:
      "Sí. Cada negocio ve solo su propia información, separada de la de otros negocios. Tú decides qué puede ver y hacer cada empleado con su propio acceso.",
  },
  {
    pregunta: "¿Puedo dar acceso a mis empleados?",
    respuesta:
      "Sí, con su propio PIN y permisos por módulo — por ejemplo, que puedan registrar ventas pero no ver los reportes.",
  },
  {
    pregunta: "¿Qué pasa si no me convence?",
    respuesta:
      "No hay contrato de permanencia. El primer mes es gratis para probarlo tranquilo, y puedes dejar de usarlo cuando quieras.",
  },
  {
    pregunta: "¿Funciona para mi tipo de negocio?",
    respuesta:
      "Sí — lo usan almacenes, botillerías, ferreterías y otros tipos de pyme y emprendimiento en Chile.",
  },
]

function PreguntaItem({
  pregunta,
  respuesta,
  abierta,
  onToggle,
}: {
  pregunta: string
  respuesta: string
  abierta: boolean
  onToggle: () => void
}) {
  return (
    <div
      className={`rounded-2xl border bg-white shadow-sm transition-colors duration-200 ${
        abierta ? "border-sky-400 ring-2 ring-sky-400/15" : "border-[#E2E8F0] hover:border-slate-300"
      }`}
    >
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={abierta}
        className="w-full flex items-center justify-between gap-4 px-5 py-4 text-left"
      >
        <span className="font-sans text-sm sm:text-base font-semibold text-[#0F172A]">{pregunta}</span>
        {abierta ? (
          <Minus className="w-5 h-5 shrink-0 text-slate-500" strokeWidth={1.75} />
        ) : (
          <Plus className="w-5 h-5 shrink-0 text-slate-500" strokeWidth={1.75} />
        )}
      </button>
      <div className="grid transition-[grid-template-rows] duration-200 ease-out" style={{ gridTemplateRows: abierta ? "1fr" : "0fr" }}>
        <div className="overflow-hidden">
          <p className="px-5 pb-4 text-sm text-[#475569] font-sans leading-relaxed">{respuesta}</p>
        </div>
      </div>
    </div>
  )
}

// Fondo claro (#F8FAFC) para alternar con el oscuro de "Por qué Nelyx" justo
// arriba — mismo truco de franja de ancho completo que el resto de secciones
// (ver vista-funciones.tsx). Acordeón controlado (una pregunta abierta a la
// vez) en vez del <details> nativo que tenía antes: la transición animada de
// alto que pidió el usuario necesita el mismo patrón grid-template-rows 0fr/1fr
// que ya usa AcordeonMovil en nav-footer-landing.tsx.
export function FaqLanding() {
  const [abierta, setAbierta] = useState<string | null>(null)

  return (
    <section
      id="faq"
      className="scroll-mt-24 w-full py-20 md:py-28 px-4 sm:px-6"
      style={{ width: "100vw", marginInline: "calc(50% - 50vw)", background: "#F8FAFC" }}
    >
      <div className="max-w-6xl mx-auto lg:grid lg:grid-cols-12 lg:gap-12 items-start">
        <div className="lg:col-span-5 lg:sticky lg:top-28">
          <p className="text-xs font-semibold tracking-wider uppercase text-blue-600 font-sans">Preguntas frecuentes</p>
          <h2 className="font-heading text-3xl md:text-4xl font-bold text-[#0F172A] tracking-tight mt-2">
            Todo lo que necesitas saber
          </h2>
          <p className="text-[#475569] mt-3 font-sans">¿Tienes otra duda? Escríbenos directo.</p>

          <div className="bg-white border border-[#E2E8F0] shadow-sm rounded-2xl p-5 mt-6">
            <div className="flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-emerald-500" />
              <span className="text-xs font-medium text-emerald-600 font-sans">En línea</span>
            </div>
            <p className="text-sm text-[#475569] mt-1.5 font-sans">Respondemos en menos de 10 minutos</p>
            <a
              href={linkWhatsApp()}
              target="_blank"
              rel="noopener noreferrer"
              className="text-sm font-semibold text-emerald-600 hover:text-emerald-700 inline-flex items-center gap-2 mt-3 font-sans"
            >
              <IconoWhatsApp className="w-4 h-4" /> Conversar por WhatsApp →
            </a>
          </div>
        </div>

        <div className="lg:col-span-7 mt-10 lg:mt-0 space-y-3">
          {PREGUNTAS.map((p) => (
            <PreguntaItem
              key={p.pregunta}
              pregunta={p.pregunta}
              respuesta={p.respuesta}
              abierta={abierta === p.pregunta}
              onToggle={() => setAbierta(abierta === p.pregunta ? null : p.pregunta)}
            />
          ))}
        </div>
      </div>
    </section>
  )
}
