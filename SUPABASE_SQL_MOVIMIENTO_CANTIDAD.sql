-- ============================================================================
-- MIGRACIÓN: Cantidad real por Movimiento (fix "Vendidos (total)" en Productos)
-- Ejecutar COMPLETO en el SQL Editor de Supabase ANTES de desplegar el código.
--
-- Columna nueva, nullable, sin valor por defecto que reescriba filas
-- existentes — no borra ni modifica ningún dato ya guardado.
-- ============================================================================

ALTER TABLE "Movimiento" ADD COLUMN IF NOT EXISTS "cantidad" INTEGER;
