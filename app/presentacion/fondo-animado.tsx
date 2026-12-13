// Fondo de esferas de gradiente que flotan lentamente — la misma idea
// visual que el usuario señaló como "wow" en ensigna-llc.com. Son círculos
// grandes, muy desenfocados (blur), cada uno con su propio keyframe de
// traslación/escala para que no se muevan todos sincronizados. Sin
// librerías: solo CSS, así que no pesa nada y no bloquea el primer pintado.
export function FondoAnimado() {
  return (
    <div className="absolute inset-0 overflow-hidden pointer-events-none" style={{ zIndex: 0 }}>
      <style>{`
        @keyframes flotar1 { 0%,100% { transform: translate(0,0) scale(1); } 50% { transform: translate(40px,-60px) scale(1.08); } }
        @keyframes flotar2 { 0%,100% { transform: translate(0,0) scale(1); } 50% { transform: translate(-50px,40px) scale(0.94); } }
        @keyframes flotar3 { 0%,100% { transform: translate(0,0) scale(1); } 50% { transform: translate(30px,50px) scale(1.05); } }
        @keyframes flotar4 { 0%,100% { transform: translate(0,0) scale(1); } 50% { transform: translate(-35px,-30px) scale(0.96); } }
        @media (prefers-reduced-motion: reduce) {
          .orbe { animation: none !important; }
        }
      `}</style>
      <div className="orbe absolute rounded-full" style={{
        width: 420, height: 420, top: "-8%", left: "-6%",
        background: "radial-gradient(circle, rgba(56,189,248,0.55), transparent 70%)",
        filter: "blur(60px)", animation: "flotar1 18s ease-in-out infinite",
      }} />
      <div className="orbe absolute rounded-full" style={{
        width: 360, height: 360, top: "10%", right: "-8%",
        background: "radial-gradient(circle, rgba(129,140,248,0.5), transparent 70%)",
        filter: "blur(60px)", animation: "flotar2 22s ease-in-out infinite",
      }} />
      <div className="orbe absolute rounded-full" style={{
        width: 300, height: 300, bottom: "-5%", left: "18%",
        background: "radial-gradient(circle, rgba(236,72,153,0.4), transparent 70%)",
        filter: "blur(55px)", animation: "flotar3 20s ease-in-out infinite",
      }} />
      <div className="orbe absolute rounded-full" style={{
        width: 260, height: 260, bottom: "15%", right: "12%",
        background: "radial-gradient(circle, rgba(52,211,153,0.35), transparent 70%)",
        filter: "blur(50px)", animation: "flotar4 16s ease-in-out infinite",
      }} />
    </div>
  )
}
