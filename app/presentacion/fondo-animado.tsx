// Fondo de esferas de gradiente que flotan lentamente — la misma idea
// visual que el usuario señaló como "wow" en ensigna-llc.com. Son círculos
// grandes, muy desenfocados (blur), cada uno con su propio keyframe de
// traslación/escala para que no se muevan todos sincronizados. Sin
// librerías: solo CSS, así que no pesa nada y no bloquea el primer pintado.
//
// Encima de las esferas, unas manchas de luz más chicas y bien difuminadas
// que titilan muy suave — el efecto buscado es el de una luz vista a
// través de un vidrio empañado, no un punto nítido. Por eso cada una lleva
// su propio blur() y una oscilación de opacidad baja (nunca brillante del
// todo), para que se sientan parte del fondo y no un elemento en primer
// plano.
//
// "fixed" en vez de "absolute": así el fondo queda anclado al viewport,
// no al alto total de la página (que ahora es bastante más larga, con el
// resumen y el cierre). Con "absolute inset-0" las manchas quedaban
// repartidas sobre el alto completo del documento y terminaban cayendo en
// tramos sin nada alrededor (p.ej. en medio de una tarjeta, lejos de las
// esferas); fijo al viewport, siempre se ven cerca de contenido real.
const MANCHAS = [
  { top: "14%", left: "16%", size: 110, blur: 30, delay: "0s", dur: "7.5s" },
  { top: "66%", left: "80%", size: 130, blur: 34, delay: "1.4s", dur: "8.8s" },
  { top: "38%", left: "52%", size: 90, blur: 26, delay: "2.6s", dur: "6.8s" },
  { top: "82%", left: "20%", size: 100, blur: 28, delay: "0.9s", dur: "8s" },
  { top: "8%", left: "70%", size: 85, blur: 24, delay: "2s", dur: "7.2s" },
  { top: "54%", left: "6%", size: 105, blur: 30, delay: "3.3s", dur: "8.4s" },
]

export function FondoAnimado() {
  return (
    <div className="fixed inset-0 overflow-hidden pointer-events-none" style={{ zIndex: 0 }}>
      <style>{`
        @keyframes flotar1 { 0%,100% { transform: translate(0,0) scale(1); } 50% { transform: translate(40px,-60px) scale(1.08); } }
        @keyframes flotar2 { 0%,100% { transform: translate(0,0) scale(1); } 50% { transform: translate(-50px,40px) scale(0.94); } }
        @keyframes flotar3 { 0%,100% { transform: translate(0,0) scale(1); } 50% { transform: translate(30px,50px) scale(1.05); } }
        @keyframes flotar4 { 0%,100% { transform: translate(0,0) scale(1); } 50% { transform: translate(-35px,-30px) scale(0.96); } }
        @keyframes empanado { 0%,100% { opacity: 0.1; transform: scale(1); } 50% { opacity: 0.34; transform: scale(1.12); } }
        @media (prefers-reduced-motion: reduce) {
          .orbe, .mancha { animation: none !important; }
        }
      `}</style>
      {/* Grilla de cuadrados muy tenue, pedida como referencia para el
          encabezado — un repeating-linear-gradient, no una imagen, para
          que no pese nada. Va fija al viewport igual que las esferas, así
          que se nota en cualquier sección sin una franja opaca encima
          (como "Cómo funciona" o "Preguntas frecuentes") tapándola. */}
      <div className="absolute inset-0" style={{
        backgroundImage:
          "linear-gradient(rgba(148,197,255,0.07) 1px, transparent 1px), linear-gradient(90deg, rgba(148,197,255,0.07) 1px, transparent 1px)",
        backgroundSize: "42px 42px",
        maskImage: "radial-gradient(ellipse 70% 60% at 30% 20%, black 40%, transparent 85%)",
        WebkitMaskImage: "radial-gradient(ellipse 70% 60% at 30% 20%, black 40%, transparent 85%)",
      }} />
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
      {MANCHAS.map((m, i) => (
        <div key={i} className="mancha absolute rounded-full" style={{
          top: m.top, left: m.left, width: m.size, height: m.size,
          background: "radial-gradient(circle, rgba(186,230,253,0.9), transparent 70%)",
          filter: `blur(${m.blur}px)`,
          animation: `empanado ${m.dur} ease-in-out infinite`, animationDelay: m.delay,
        }} />
      ))}
    </div>
  )
}
