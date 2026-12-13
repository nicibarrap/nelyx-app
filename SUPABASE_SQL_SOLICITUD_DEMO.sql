-- ============================================================
-- NELYX — Migración: rate limit del formulario público "Reservar demo"
-- (/presentacion, Server Action solicitarDemo)
-- Ejecutar en Supabase → SQL Editor
-- ============================================================

CREATE TABLE IF NOT EXISTS "IntentoSolicitudDemo" (
  "id"        TEXT      NOT NULL DEFAULT gen_random_uuid()::text,
  "ip"        TEXT      NOT NULL,
  "createdAt" TIMESTAMP NOT NULL DEFAULT NOW(),
  CONSTRAINT "IntentoSolicitudDemo_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "IntentoSolicitudDemo_ip_createdAt_idx"
  ON "IntentoSolicitudDemo"("ip", "createdAt");

ALTER TABLE "IntentoSolicitudDemo" ENABLE ROW LEVEL SECURITY;

-- Verificar
-- SELECT * FROM "IntentoSolicitudDemo" ORDER BY "createdAt" DESC LIMIT 5;
