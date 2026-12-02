-- ============================================================
-- NELYX — Agrega "nombre" (rótulo libre) a CierreCaja
-- Ejecutar en Supabase → SQL Editor
--
-- Por qué: hasta ahora una caja abierta solo se identificaba por quién la
-- abrió (abiertoPorNombre). Con varios operadores abriendo cajas en
-- paralelo (ej. feria con ayudantes), el dueño necesita poder ponerle un
-- rótulo propio a cada una ("Caja 1", "Mostrador", etc.) para
-- diferenciarlas, sin que tenga nada que ver con quién la operó.
--
-- Columna nullable, sin default: no toca ninguna fila existente, solo
-- queda disponible para las cajas que se abran de ahora en más.
-- ============================================================

ALTER TABLE "CierreCaja" ADD COLUMN IF NOT EXISTS "nombre" TEXT;
