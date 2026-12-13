// Fondo de esferas de gradiente que flotan lentamente — la misma idea
// visual que el usuario señaló como "wow" en ensigna-llc.com. Son círculos
// grandes, muy desenfocados (blur), cada uno con su propio keyframe de
// traslación/escala para que no se muevan todos sincronizados. Sin
// librerías: solo CSS, así que no pesa nada y no bloquea el primer pintado.
//
// Encima de las esferas, un puñado de partículas chicas que titilan
// (opacidad entre tenue y brillante, con un leve zoom) — da la sensación
// de "estrellas"/circuitos sin agregar movimiento de traslación, que ya
// cubren las esferas de abajo.
const PARTICULAS = [
  { top: "12%", left: "20%", size: 3, delay: "0s", dur: "3.2s" },
  { top: "22%", left: "72%", size: 2, delay: "0.6s", dur: "2.6s" },
  { top: "35%", left: "45%", size: 2, delay: "1.1s", dur: "3.8s" },
  { top: "48%", left: "85%", size: 3, delay: "0.3s", dur: "3s" },
  { top: "58%", left: "10%", size: 2, delay: "1.6s", dur: "2.8s" },
  { top: "65%", left: "60%", size: 3, delay: "0.9s", dur: "3.6s" },
  { top: "78%", left: "30%", size: 2, delay: "2.1s", dur: "3.1s" },
  { top: "85%", left: "78%", size: 2, delay: "1.4s", dur: "2.9s" },
  { top: "8%", left: "55%", size: 2, delay: "1.9s", dur: "3.4s" },
  { top: "40%", left: "5%", size: 3, delay: "0.4s", dur: "3.3s" },
]

export function FondoAnimado() {
  return (
    <div className="absolute inset-0 overflow-hidden pointer-events-none" style={{ zIndex: 0 }}>
      <style>{`
        @keyframes flotar1 { 0%,100% { transform: translate(0,0) scale(1); } 50% { transform: translate(40px,-60px) scale(1.08); } }
        @keyframes flotar2 { 0%,100% { transform: translate(0,0) scale(1); } 50% { transform: translate(-50px,40px) scale(0.94); } }
        @keyframes flotar3 { 0%,100% { transform: translate(0,0) scale(1); } 50% { transform: translate(30px,50px) scale(1.05); } }
        @keyframes flotar4 { 0%,100% { transform: translate(0,0) scale(1); } 50% { transform: translate(-35px,-30px) scale(0.96); } }
        @keyframes titilar { 0%,100% { opacity: 0.15; transform: scale(1); } 50% { opacity: 0.95; transform: scale(1.6); } }
        @media (prefers-reduced-motion: reduce) {
          .orbe, .particula { animation: none !important; }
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
      {PARTICULAS.map((p, i) => (
        <div key={i} className="particula absolute rounded-full" style={{
          top: p.top, left: p.left, width: p.size, height: p.size,
          background: "#bae6fd", boxShadow: "0 0 6px 1px rgba(186,230,253,0.8)",
          animation: `titilar ${p.dur} ease-in-out infinite`, animationDelay: p.delay,
        }} />
      ))}
    </div>
  )
}
