// Panel claro con 3 datos — a propósito solo afirmaciones que ya son ciertas
// hoy (no métricas medidas de uso real, que todavía no existen): nada de
// "3x más rápido" o "80% menos tiempo" inventado. Rompe el ritmo de
// secciones todas oscuras, como en los sitios de referencia usados para
// este rediseño, sin inventar prueba social que Nelyx todavía no tiene.
const DATOS = [
  { numero: "15 min", texto: "para tener tu cuenta lista y empezar a vender" },
  { numero: "$0", texto: "el primer mes, sin tarjeta ni contrato" },
  { numero: "100%", texto: "en la nube — nada que instalar ni un equipo especial" },
]

export function StatsLanding() {
  return (
    <section className="w-full mt-16 rounded-3xl py-10 px-6 sm:px-10" style={{ background: "#EEF2F6" }}>
      <div className="max-w-4xl mx-auto grid grid-cols-1 sm:grid-cols-3 gap-8 sm:gap-6">
        {DATOS.map((d) => (
          <div key={d.numero} className="text-center sm:text-left">
            <p className="font-display text-4xl sm:text-5xl font-bold" style={{ color: "#0B1220" }}>{d.numero}</p>
            <p className="text-sm mt-2" style={{ color: "#475569" }}>{d.texto}</p>
          </div>
        ))}
      </div>
    </section>
  )
}
