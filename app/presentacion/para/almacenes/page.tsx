import type { Metadata } from "next"
import { MARKETING_URL } from "../../constantes"
import { getRubro } from "../datos-rubros"
import { PaginaRubro } from "../pagina-rubro"

const rubro = getRubro("almacenes")!

export const metadata: Metadata = {
  title: rubro.tituloSeo,
  description: rubro.descripcionSeo,
  keywords: rubro.keywords,
  alternates: { canonical: `${MARKETING_URL}/presentacion/para/almacenes` },
  openGraph: {
    title: rubro.tituloSocial,
    description: rubro.descripcionSeo,
    url: `${MARKETING_URL}/presentacion/para/almacenes`,
    siteName: "Nelyx",
    locale: "es_CL",
    type: "website",
    images: [{ url: "/og-nelyx.png", width: 1200, height: 630, alt: "Nelyx" }],
  },
  twitter: {
    card: "summary_large_image",
    title: rubro.tituloSocial,
    description: rubro.descripcionSeo,
    images: ["/og-nelyx.png"],
  },
}

export default function PaginaAlmacenes() {
  return <PaginaRubro rubro={rubro} />
}
