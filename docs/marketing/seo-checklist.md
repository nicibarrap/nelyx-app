# SEO — checklist

## Hecho en el código (2026-12-23)

- [x] `/` (dominio raíz) ya no redirige directo a `/auth/login` para quien
      no tiene sesión — ahora manda a `/presentacion` (la landing pública).
      Antes Google (y cualquiera que compartiera el link pelado del
      dominio) solo veía un formulario de login.
- [x] `app/robots.ts` — permite rastrear `/` y `/presentacion`, bloquea
      `/dashboard`, `/admin`, `/api`, `/auth` (contenido privado de cada
      cuenta, no aporta nada indexado).
- [x] `app/sitemap.ts` — lista `/presentacion`, `/presentacion/demo`,
      `/legal/privacidad`, `/legal/terminos`.
- [x] Metadatos completos en `/presentacion`: `description`, `keywords`,
      Open Graph, Twitter Card, `canonical`, y datos estructurados
      (JSON-LD `SoftwareApplication`) para que Google entienda qué es
      Nelyx.
- [x] `metadataBase` en el layout raíz (para que las imágenes OG/Twitter
      con ruta relativa resuelvan bien).

## Hecho en el código (2026-12-24)

- [x] Dominio raíz `nelyx.cl` (y `www.nelyx.cl`, que redirige a `nelyx.cl`)
      conectado al proyecto en Vercel como dominio de marketing —
      `app.nelyx.cl` sigue siendo el dominio del producto. `middleware.ts`
      sirve la landing directo en `nelyx.cl/` (rewrite interno a
      `/presentacion`, sin cambiar la URL); quien ya tiene sesión y entra
      por ese dominio se manda al dashboard en `app.nelyx.cl`. **Falta un
      paso fuera del código: agregar el registro DNS en el proveedor donde
      vive `nelyx.cl` (Cloudflare) — ver más abajo.**
- [x] `canonical`, Open Graph y el JSON-LD de `/presentacion` ahora apuntan
      a `https://nelyx.cl/` en vez de `app.nelyx.cl/presentacion`.
- [x] Landing ampliada con tres secciones nuevas: "Por qué Nelyx"
      (beneficios), misión y visión. Texto borrador — revisar y ajustar el
      tono/contenido libremente, no es contenido legal ni definitivo.
- [x] Botones de Instagram y "dejanos tu opinión en Google" ya están en el
      código (`app/presentacion/constantes.ts`), pero **ocultos a propósito**
      hasta completar `INSTAGRAM_URL` y `GOOGLE_REVIEW_URL` — la cuenta de
      Instagram todavía no existe y el link de reseña de Google depende de
      que el Google Business Profile quede verificado primero.
- [ ] Secciones de **Equipo** y **Testimonios/reseñas de clientes**:
      deliberadamente no incluidas todavía — necesitan contenido real (fotos,
      nombres, opiniones genuinas); no se debe mostrar gente o reseñas
      inventadas.

## Hecho fuera del código (2026-12-26)

- [x] **DNS de `nelyx.cl`**: verificado en Vercel — el registro A de la raíz
      apunta a `76.76.21.21` y el dominio está `verified: true`,
      `misconfigured: false`. `nelyx.cl` ya sirve la landing en producción.

## Hecho en el código (2026-12-26)

- [x] Soporte para Google Analytics (GA4) en `app/presentacion/layout.tsx`,
      mismo patrón que Clarity: se carga solo si existe
      `NEXT_PUBLIC_GA_MEASUREMENT_ID`, solo en `/presentacion`. Los eventos
      de conversión que ya se mandaban a Vercel Analytics
      (`click_whatsapp`, `submit_demo_form`) ahora también se mandan a GA4,
      para poder usarlos como conversión en una futura campaña de Google
      Ads. **Falta un paso fuera del código: crear la propiedad GA4 y
      cargar el Measurement ID — ver más abajo.**

## Pendiente, fuera del código

- [ ] **Crear la propiedad de Google Analytics (GA4)** — el código ya está
      listo, solo falta:
      1. Crear una propiedad en [analytics.google.com](https://analytics.google.com)
         para `nelyx.cl` (Admin > Crear propiedad).
      2. Agregar un "flujo de datos" tipo Web con la URL `https://nelyx.cl`.
      3. Copiar el "ID de medición" (`G-XXXXXXXXXX`) y agregarlo como
         variable de entorno `NEXT_PUBLIC_GA_MEASUREMENT_ID` en Vercel
         (Settings → Environment Variables del proyecto `nelyx`), en
         Production. Redeploy para que tome efecto.
- [ ] **Dar de alta la propiedad en Google Search Console y enviar el
      sitemap** — el DNS y la landing en `nelyx.cl` ya están en producción,
      así que este paso ya se puede hacer:
      1. Ir a [search.google.com/search-console](https://search.google.com/search-console)
         y agregar la propiedad `nelyx.cl` (tipo "Dominio", verifica por
         DNS — Cloudflare permite agregar el TXT de verificación
         directamente) o tipo "Prefijo de URL" con `https://nelyx.cl`
         (verifica con el archivo HTML o la metaetiqueta).
      2. Una vez verificada, ir a Sitemaps y enviar
         `https://nelyx.cl/sitemap.xml`.
- [ ] **Google Business Profile** (gratis, es lo que hace aparecer en
      Google Maps y en los resultados locales):
      1. Crear en business.google.com/create.
      2. Categoría: "Software empresarial" o la más específica disponible.
      3. Como Nelyx es un SaaS sin local físico para clientes, configurar
         como negocio de servicio a domicilio/área de servicio (Chile, o
         las regiones donde ya hay clientes).
      4. Verificar (Google manda un código por video llamada, email o
         postal según el caso).
      5. Completar horario, teléfono, sitio web, logo, 1-2 fotos, y una
         descripción corta con palabras clave ("sistema de ventas y stock
         para negocios en Chile", "POS para pymes").
      6. Una vez verificado, copiar el link corto de "pedir una reseña" y
         completar `GOOGLE_REVIEW_URL` en `app/presentacion/constantes.ts`
         para que el botón aparezca solo en la landing.
- [ ] Crear la cuenta de Instagram y completar `INSTAGRAM_URL` en el mismo
      archivo cuando exista.
- [ ] Una imagen OG dedicada (1200×630), hoy se usa `nelyx-logo-full.png`
      como respaldo — se ve bien pero no está pensada para esa proporción.
