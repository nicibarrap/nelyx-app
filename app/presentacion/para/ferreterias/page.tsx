import type { Metadata } from "next"
import { MARKETING_URL } from "../../constantes"
import { getRubro } from "../datos-rubros"
import { PaginaRubro } from "../pagina-rubro"

const rubro = getRubro("ferreterias")!

export const metadata: Metadata = {
  title: rubro.tituloSeo,
  description: rubro.descripcionSeo,
  keywords: rubro.keywords,
  alternates: { canonical: `${MARKETING_URL}/presentacion/para/ferreterias` },
  openGraph: {
    title: rubro.tituloSocial,
    description: rubro.descripcionSeo,
    url: `${MARKETING_URL}/presentacion/para/ferreterias`,
    siteName: "Nelyx",
    locale: "es_CL",
    type: "website",
    images: [{ url: "/nelyx-logo-full.png", width: 1024, height: 1024, alt: "Nelyx" }],
  },
  twitter: {
    card: "summary",
    title: rubro.tituloSocial,
    description: rubro.descripcionSeo,
    images: ["/nelyx-logo-full.png"],
  },
}

export default function PaginaFerreterias() {
  return <PaginaRubro rubro={rubro} />
}
