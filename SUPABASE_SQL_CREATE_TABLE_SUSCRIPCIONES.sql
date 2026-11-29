-- ============================================================================
-- SOLO DOCUMENTACIÓN — NO EJECUTAR CONTRA PRODUCCIÓN.
--
-- "PlanNelyx" y "SuscripcionNelyx" ya existen en producción (son de las
-- tablas más viejas del propio sistema de suscripciones de Nelyx), pero su
-- CREATE TABLE original nunca quedó registrado en este repo — solo había
-- ALTER TABLE sobre "SuscripcionNelyx" en SUPABASE_SQL_SUSCRIPCIONES_V2.sql,
-- asumiendo que la tabla ya existía. Su RLS sí estaba documentado (ver
-- SUPABASE_SQL_RLS.sql líneas 38 y 53) — este archivo completa lo que
-- faltaba, el CREATE TABLE, nada más.
--
-- Cada columna, tipo, default, índice y foreign key de abajo se reconstruyó
-- consultando el esquema real de producción (information_schema.columns,
-- pg_indexes, pg_constraint) el 2026-11-29 — no se adivinó nada. Usa
-- IF NOT EXISTS y nunca va a crear nada (las tablas ya existen). No agrega
-- el ENABLE ROW LEVEL SECURITY de nuevo porque ya está en SUPABASE_SQL_RLS.sql.
-- ============================================================================

-- ── PlanNelyx ────────────────────────────────────────────────────────────────
-- (planes editables: PR #186 — "Planes de suscripción editables"; su propia
-- migración nunca se documentó como archivo aparte)
CREATE TABLE IF NOT EXISTS "PlanNelyx" (
  "id"          TEXT          NOT NULL,
  "nombre"      TEXT          NOT NULL,
  "precio"      DECIMAL(12,2) NOT NULL,
  "meses"       INTEGER       NOT NULL,
  "descripcion" TEXT,
  "activo"      BOOLEAN       NOT NULL DEFAULT true,
  "createdAt"   TIMESTAMP(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt"   TIMESTAMP(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "PlanNelyx_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "PlanNelyx_activo_idx"
  ON "PlanNelyx"("activo");

-- ── SuscripcionNelyx ─────────────────────────────────────────────────────────
-- Columnas en el orden real que tienen hoy en producción — el salto de
-- "fechaInicio" a "precioPlan" es real: "mesesGratis" y "fechaVencimiento"
-- existieron y se eliminaron en SUPABASE_SQL_SUSCRIPCIONES_V2.sql, así que
-- ya no están (Postgres no renumera las columnas que quedan al borrar una).
CREATE TABLE IF NOT EXISTS "SuscripcionNelyx" (
  "id"                   TEXT          NOT NULL,
  "userId"               TEXT          NOT NULL,
  "plan"                 TEXT          NOT NULL DEFAULT 'mensual',
  "estado"               TEXT          NOT NULL DEFAULT 'prueba_gratuita',
  "fechaInicio"          TIMESTAMP(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "precioPlan"           DECIMAL(12,2) NOT NULL DEFAULT 0,
  "ultimoAcceso"         TIMESTAMP(3),
  "notas"                TEXT,
  "createdAt"            TIMESTAMP(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt"            TIMESTAMP(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "fechaFinPrueba"       TIMESTAMP(3),
  "fechaProximoCobro"    TIMESTAMP(3),
  "renovacionAutomatica" BOOLEAN       NOT NULL DEFAULT true,
  "planId"               TEXT,
  "esPrueba"             BOOLEAN       NOT NULL DEFAULT false,
  CONSTRAINT "SuscripcionNelyx_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "SuscripcionNelyx_userId_key" UNIQUE ("userId"),
  CONSTRAINT "SuscripcionNelyx_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON UPDATE CASCADE ON DELETE CASCADE,
  CONSTRAINT "SuscripcionNelyx_planId_fkey" FOREIGN KEY ("planId") REFERENCES "PlanNelyx"("id") ON UPDATE CASCADE ON DELETE SET NULL
);

CREATE INDEX IF NOT EXISTS "SuscripcionNelyx_estado_idx"
  ON "SuscripcionNelyx"("estado");
CREATE INDEX IF NOT EXISTS "SuscripcionNelyx_planId_idx"
  ON "SuscripcionNelyx"("planId");
