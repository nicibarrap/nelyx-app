-- ============================================================
-- NELYX — Migración: ancho/alto de la imagen de portada del blog
-- Ejecutar en Supabase → SQL Editor
-- (ya aplicada en producción el 2026-12-30)
-- ============================================================

ALTER TABLE "PostBlog" ADD COLUMN IF NOT EXISTS "imagenPortadaAncho" INTEGER;
ALTER TABLE "PostBlog" ADD COLUMN IF NOT EXISTS "imagenPortadaAlto" INTEGER;

-- Verificar
-- SELECT slug, "imagenPortada", "imagenPortadaAncho", "imagenPortadaAlto" FROM "PostBlog" ORDER BY "createdAt" DESC LIMIT 5;
