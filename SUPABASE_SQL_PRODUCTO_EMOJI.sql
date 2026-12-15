-- ============================================================
-- NELYX — Migración: emoji propio y editable por producto
-- (antes se recalculaba siempre en vivo desde nombre/categoría y
-- se perdía la elección específica de la IA o del usuario)
-- Ejecutar en Supabase → SQL Editor
-- ============================================================

ALTER TABLE "Producto" ADD COLUMN IF NOT EXISTS "emoji" TEXT;

-- Tabla ya existente — ya tiene RLS habilitado (ver SUPABASE_SQL_RLS.sql),
-- así que no hace falta volver a habilitarlo acá.

-- Verificar
-- SELECT id, nombre, emoji FROM "Producto" ORDER BY "createdAt" DESC LIMIT 5;
