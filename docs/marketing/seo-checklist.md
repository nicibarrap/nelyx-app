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

## Pendiente, fuera del código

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
- [ ] Una imagen OG dedicada (1200×630), hoy se usa `nelyx-logo-full.png`
      como respaldo — se ve bien pero no está pensada para esa proporción.
- [ ] Decidir si en algún momento conviene mover el dominio de marketing al
      dominio raíz (`nelyx.cl`) en vez de un subdominio (`app.nelyx.cl`) —
      es más una decisión de marca/infraestructura que de código, no se
      tocó acá.
- [ ] Una vez que el cambio esté en producción: dar de alta la propiedad en
      [Google Search Console](https://search.google.com/search-console) y
      enviar el sitemap (`https://app.nelyx.cl/sitemap.xml`) para que
      Google empiece a indexar más rápido que esperando el rastreo normal.
