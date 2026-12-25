// Marco de laptop en CSS puro, sin imagen — envuelve una vista real del
// producto (VistaPreviaResumen) para lograr el efecto "device mockup" de
// un sitio pulido, sin inventar una captura de pantalla falsa con módulos
// que Nelyx no tiene.
export function LaptopMockup({ children }: { children: React.ReactNode }) {
  return (
    <div className="w-full">
      <div className="rounded-xl border-[6px] sm:border-8 p-1.5 sm:p-2" style={{ borderColor: "#1E293B", background: "#0B1220" }}>
        <div className="rounded-lg overflow-hidden">{children}</div>
      </div>
      <div className="h-2.5 sm:h-3 mx-auto rounded-b-2xl" style={{ width: "94%", background: "linear-gradient(180deg, #1E293B, #0F172A)" }} />
      <div className="h-1 mx-auto rounded-full mt-1" style={{ width: "36%", background: "#334155" }} />
    </div>
  )
}
