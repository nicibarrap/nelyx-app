-- ============================================================
-- NELYX — Migración: Catálogo global de productos (código de barras →
-- nombre/categoría/emoji), compartido entre todas las cuentas.
-- Ejecutar en Supabase → SQL Editor
-- ============================================================

CREATE TABLE IF NOT EXISTS "CatalogoProducto" (
  "codigoBarras" TEXT      NOT NULL,
  "nombre"       TEXT      NOT NULL,
  "categoria"    TEXT,
  "emoji"        TEXT,
  "createdAt"    TIMESTAMP NOT NULL DEFAULT NOW(),
  CONSTRAINT "CatalogoProducto_pkey" PRIMARY KEY ("codigoBarras")
);

ALTER TABLE "CatalogoProducto" ENABLE ROW LEVEL SECURITY;

-- Verificar
-- SELECT * FROM "CatalogoProducto" ORDER BY "createdAt" DESC LIMIT 20;
