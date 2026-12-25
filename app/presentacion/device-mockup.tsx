import { formatCLP } from "@/lib/utils"

// Marco de laptop + celular en CSS puro (sin imágenes) — envuelve la vista
// real del producto (VistaPreviaResumen) para lograr el efecto "device
// mockup" que se ve en sitios de referencia, sin inventar una captura de
// pantalla falsa con módulos que Nelyx no tiene. La barra de navegador con
// "nelyx.cl" dentro de la pantalla del laptop deja explícito que es un
// sitio real, no una maqueta genérica.
export function DispositivosMockup({ children }: { children: React.ReactNode }) {
  return (
    <div className="relative w-full sm:pb-8 sm:pr-10">
      {/* Laptop */}
      <div className="rounded-xl border-[8px] sm:border-[10px] shadow-2xl" style={{ borderColor: "#1E2A44", background: "#0B1220" }}>
        {/* Barra de navegador — deja claro que es un sitio real, no una app genérica */}
        <div className="flex items-center gap-2 px-3 py-2 rounded-t-sm" style={{ background: "#0F1B38" }}>
          <span className="w-2.5 h-2.5 rounded-full" style={{ background: "#F87171" }} />
          <span className="w-2.5 h-2.5 rounded-full" style={{ background: "#FBBF24" }} />
          <span className="w-2.5 h-2.5 rounded-full" style={{ background: "#4ADE80" }} />
          <span className="ml-2 px-3 py-0.5 rounded-md text-[10px] truncate" style={{ background: "rgba(255,255,255,0.06)", color: "#64748B" }}>
            app.nelyx.cl
          </span>
        </div>
        {/* El padding derecho (solo desde sm) reserva el espacio donde se
            superpone el celular, para que tape fondo del navegador y no una
            tarjeta real del panel (antes la tarjeta "Disponible" quedaba
            tapada). En celular angosto no hay celular flotante que tape
            nada, así que no se reserva espacio — ahí el panel usa el ancho
            completo y no trunca texto. */}
        <div className="rounded-b-sm overflow-hidden p-2" style={{ background: "#0B1220" }}>
          <div className="sm:pr-[19%]">{children}</div>
        </div>
      </div>
      {/* Base del laptop */}
      <div className="h-3 sm:h-4 mx-auto rounded-b-2xl" style={{ width: "92%", background: "linear-gradient(180deg, #1E2A44, #0B1220)" }} />
      <div className="h-1.5 mx-auto rounded-full mt-1" style={{ width: "28%", background: "#334155" }} />

      {/* Celular flotante — contenido propio (no repite el panel del laptop)
          para que se note que Nelyx también funciona desde el celular.
          Oculto en celular angosto: ahí quien mira la página ya está en un
          celular, y no hay espacio reservado en el panel para que no se
          vea tapando una tarjeta real. */}
      <div className="hidden sm:block absolute bottom-0 right-0 w-[24%] rounded-[1.1rem] border-[5px] shadow-2xl" style={{ borderColor: "#1E2A44", background: "#0B1220" }}>
        <div className="w-8 h-1 mx-auto my-1.5 rounded-full" style={{ background: "#1E2A44" }} />
        <PantallaCelular />
      </div>
    </div>
  )
}

function PantallaCelular() {
  return (
    <div className="rounded-b-[0.8rem] overflow-hidden p-3" style={{ background: "rgba(5,12,35,0.95)" }}>
      <p className="text-[9px] font-bold tracking-wide" style={{ color: "#38BDF8" }}>NELYX</p>
      <p className="text-[9px] mt-2" style={{ color: "#64748B" }}>Ventas hoy</p>
      <p className="text-sm font-bold" style={{ color: "#4ADE80" }}>↑ +18% {formatCLP(1250000)}</p>
      <p className="text-[9px] mt-2" style={{ color: "#64748B" }}>Caja actual</p>
      <p className="text-sm font-bold text-white">{formatCLP(380000)}</p>
    </div>
  )
}
