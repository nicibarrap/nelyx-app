-- ============================================================
-- NELYX — Migración: Carga colaborativa de productos
-- Ejecutar en Supabase → SQL Editor
-- ============================================================

CREATE TABLE IF NOT EXISTS "LoteCarga" (
  "id"              TEXT      NOT NULL DEFAULT gen_random_uuid()::text,
  "userId"          TEXT      NOT NULL,
  "estado"          TEXT      NOT NULL DEFAULT 'abierto',
  "creadoPorNombre" TEXT      NOT NULL,
  "createdAt"       TIMESTAMP NOT NULL DEFAULT NOW(),
  "updatedAt"       TIMESTAMP NOT NULL DEFAULT NOW(),
  CONSTRAINT "LoteCarga_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "LoteCarga_userId_fkey"
    FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS "LoteCarga_userId_estado_idx"
  ON "LoteCarga"("userId", "estado");

CREATE TABLE IF NOT EXISTS "ItemLoteCarga" (
  "id"                   TEXT      NOT NULL DEFAULT gen_random_uuid()::text,
  "loteId"               TEXT      NOT NULL,
  "codigoBarras"         TEXT      NOT NULL,
  "nombre"               TEXT      NOT NULL,
  "categoria"            TEXT,
  "precio"               DECIMAL(12,2),
  "descripcion"          TEXT,
  "entradas"             JSONB     NOT NULL DEFAULT '[]',
  "escaneadoPorNombre"   TEXT      NOT NULL,
  "actualizadoPorNombre" TEXT,
  "createdAt"            TIMESTAMP NOT NULL DEFAULT NOW(),
  "updatedAt"            TIMESTAMP NOT NULL DEFAULT NOW(),
  CONSTRAINT "ItemLoteCarga_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "ItemLoteCarga_loteId_fkey"
    FOREIGN KEY ("loteId") REFERENCES "LoteCarga"("id") ON DELETE CASCADE,
  CONSTRAINT "ItemLoteCarga_loteId_codigoBarras_key"
    UNIQUE ("loteId", "codigoBarras")
);

CREATE INDEX IF NOT EXISTS "ItemLoteCarga_loteId_idx"
  ON "ItemLoteCarga"("loteId");

ALTER TABLE "LoteCarga" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "ItemLoteCarga" ENABLE ROW LEVEL SECURITY;

-- Verificar
-- SELECT * FROM "LoteCarga" ORDER BY "createdAt" DESC LIMIT 5;
-- SELECT * FROM "ItemLoteCarga" LIMIT 10;
