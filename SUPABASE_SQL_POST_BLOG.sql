-- ============================================================
-- NELYX — Migración: blog de Nelyx (nelyx.cl/blog)
-- Ejecutar en Supabase → SQL Editor
-- ============================================================

CREATE TABLE IF NOT EXISTS "PostBlog" (
  "id"               TEXT      NOT NULL DEFAULT gen_random_uuid()::text,
  "slug"             TEXT      NOT NULL,
  "titulo"           TEXT      NOT NULL,
  "resumen"          TEXT      NOT NULL,
  "contenido"        TEXT      NOT NULL,
  "imagenPortada"    TEXT,
  "metaDescripcion"  TEXT,
  "autorNombre"      TEXT,
  "publicado"        BOOLEAN   NOT NULL DEFAULT false,
  "fechaPublicacion" TIMESTAMP,
  "createdAt"        TIMESTAMP NOT NULL DEFAULT NOW(),
  "updatedAt"        TIMESTAMP NOT NULL,
  CONSTRAINT "PostBlog_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "PostBlog_slug_key" ON "PostBlog"("slug");
CREATE INDEX IF NOT EXISTS "PostBlog_publicado_fechaPublicacion_idx"
  ON "PostBlog"("publicado", "fechaPublicacion");

ALTER TABLE "PostBlog" ENABLE ROW LEVEL SECURITY;

-- Verificar
-- SELECT * FROM "PostBlog" ORDER BY "createdAt" DESC LIMIT 5;
