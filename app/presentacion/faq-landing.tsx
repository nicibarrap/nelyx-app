import { linkWhatsApp } from "./constantes"

// <details>/<summary> nativo: acordeón accesible (teclado y lectores de
// pantalla) sin necesitar "use client" ni estado — no hay nada acá que
// justifique un componente interactivo propio.
const PREGUNTAS = [
  {
    pregunta: "¿Cuánto cuesta usar Nelyx?",
    respuesta:
      "El primer mes es gratis, sin tarjeta. Después tiene un plan mensual simple, sin contrato de permanencia — escríbenos por WhatsApp y te contamos el valor exacto para tu negocio.",
  },
  {
    pregunta: "¿Necesito instalar algo?",
    respuesta:
      "No. Nelyx funciona en el navegador, desde el celular o el computador del local — nada que instalar ni un equipo especial que comprar.",
  },
  {
    pregunta: "¿Mis datos están seguros?",
    respuesta:
      "Sí. Cada negocio ve solo su propia información, separada de la de otros negocios. Vos decidís qué puede ver y hacer cada empleado con su propio acceso.",
  },
  {
    pregunta: "¿Puedo dar acceso a mis empleados?",
    respuesta:
      "Sí, con su propio PIN y permisos por módulo — por ejemplo, que puedan registrar ventas pero no ver los reportes.",
  },
  {
    pregunta: "¿Qué pasa si no me convence?",
    respuesta:
      "No hay contrato de permanencia. El primer mes es gratis para probarlo tranquilo, y podés dejar de usarlo cuando quieras.",
  },
  {
    pregunta: "¿Funciona para mi tipo de negocio?",
    respuesta:
      "Sí — lo usan almacenes, botillerías, ferreterías y otros tipos de pyme y emprendimiento en Chile.",
  },
]

export function FaqLanding() {
  return (
    <section className="w-full max-w-4xl mt-16">
      <div className="grid grid-cols-1 lg:grid-cols-[1fr_1.4fr] gap-8 lg:gap-12">
        <div className="text-center lg:text-left">
          <p className="text-xs font-semibold tracking-wider" style={{ color: "#38BDF8" }}>PREGUNTAS FRECUENTES</p>
          <h2 className="font-display text-2xl sm:text-3xl font-bold text-white mt-2">
            Todo lo que necesitas saber
          </h2>
          <p className="text-sm mt-3" style={{ color: "#94A3B8" }}>
            ¿Tenés otra duda? Escribinos directo.
          </p>
          <a
            href={linkWhatsApp()}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 mt-3 text-sm font-semibold"
            style={{ color: "#38BDF8" }}
          >
            💬 Hablar por WhatsApp →
          </a>
        </div>

        <div className="divide-y" style={{ borderColor: "rgba(255,255,255,0.1)" }}>
          {PREGUNTAS.map((p) => (
            <details key={p.pregunta} className="group py-4" style={{ borderColor: "rgba(255,255,255,0.1)" }}>
              <summary className="flex items-center justify-between gap-4 cursor-pointer list-none text-sm sm:text-base font-semibold text-white">
                {p.pregunta}
                <span className="shrink-0 transition-transform group-open:rotate-45" style={{ color: "#38BDF8" }}>+</span>
              </summary>
              <p className="text-sm mt-3" style={{ color: "#94A3B8" }}>{p.respuesta}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  )
}
