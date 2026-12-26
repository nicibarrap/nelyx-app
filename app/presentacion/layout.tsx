import { Analytics } from "@vercel/analytics/next"
import { GoogleAnalytics } from "@next/third-parties/google"
import { TrackeoConversion } from "./trackeo-conversion"

// Layout propio solo para las páginas públicas de marketing (/presentacion,
// /presentacion/demo/*, /presentacion/para/*, /presentacion/precios) —
// deliberadamente NO en app/layout.tsx (que envuelve también /dashboard y
// /admin): Clarity graba sesiones y arma heatmaps del DOM, y /dashboard
// muestra datos reales de cada negocio (ventas, stock, deudas) — grabar eso
// a un servicio externo sería una filtración de datos de clientes. Acá
// adentro, en cambio, todo lo que se ve es contenido público o la demo con
// datos de ejemplo, así que no hay nada sensible que proteger.
export default function PresentacionLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      {children}
      <Analytics />
      <TrackeoConversion />
      {process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID && (
        <GoogleAnalytics gaId={process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID} />
      )}
      {process.env.NEXT_PUBLIC_CLARITY_PROJECT_ID && (
        <script
          dangerouslySetInnerHTML={{
            __html: `
              (function(c,l,a,r,i,t,y){
                c[a]=c[a]||function(){(c[a].q=c[a].q||[]).push(arguments)};
                t=l.createElement(r);t.async=1;t.src="https://www.clarity.ms/tag/"+i;
                y=l.getElementsByTagName(r)[0];y.parentNode.insertBefore(t,y);
              })(window, document, "clarity", "script", "${process.env.NEXT_PUBLIC_CLARITY_PROJECT_ID}");
            `,
          }}
        />
      )}
    </>
  )
}
