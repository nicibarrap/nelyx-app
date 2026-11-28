-- ============================================================================
-- SOLO DOCUMENTACIÓN — NO EJECUTAR CONTRA PRODUCCIÓN.
--
-- Estas 9 tablas ya existen en producción y ya tienen RLS activado (RLS
-- enabled, confirmado el 2026-11-28 contra el proyecto real de Supabase),
-- pero nunca quedó un registro en este repo: ni su CREATE TABLE original
-- (CierreCaja, CobroSumup, RegistroEliminacion, Sugerencia,
-- SuscripcionNelyxEvento) ni su línea en SUPABASE_SQL_RLS.sql (las 9,
-- incluidas ConversacionSoporte, MensajeSoporte, PasswordResetToken e
-- IntentoResetPassword, que sí tienen su CREATE TABLE en otro archivo pero
-- no estaban en la lista centralizada de RLS).
--
-- Cada columna, tipo, default, índice y foreign key de abajo se reconstruyó
-- consultando el esquema real de producción (information_schema.columns,
-- pg_indexes, pg_constraint) — no se adivinó nada. El CREATE TABLE usa
-- IF NOT EXISTS y nunca va a crear nada (las tablas ya existen); el ENABLE
-- ROW LEVEL SECURITY tampoco cambia nada (ya está activado). Este archivo
-- es puramente el registro que faltaba, para que la base pueda reconstruirse
-- desde los archivos SUPABASE_SQL_*.sql de este repo sin que falten estas 9.
-- ============================================================================

-- ── CierreCaja ──────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS "CierreCaja" (
  "id"                     TEXT          NOT NULL,
  "userId"                 TEXT          NOT NULL,
  "montoApertura"          DECIMAL(12,2) NOT NULL,
  "abiertoPorNombre"       TEXT,
  "fechaApertura"          TIMESTAMP(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "montoEsperado"          DECIMAL(12,2),
  "montoContado"           DECIMAL(12,2),
  "diferencia"             DECIMAL(12,2),
  "observacion"            TEXT,
  "cerradoPorNombre"       TEXT,
  "fechaCierre"            TIMESTAMP(3),
  "ventasPorMetodoResumen" TEXT,
  "gastosPorMetodoResumen" TEXT,
  "empleadoId"             TEXT,
  CONSTRAINT "CierreCaja_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "CierreCaja_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON UPDATE CASCADE ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS "CierreCaja_userId_fechaApertura_idx"
  ON "CierreCaja"("userId", "fechaApertura");
CREATE INDEX IF NOT EXISTS "CierreCaja_userId_empleadoId_fechaCierre_idx"
  ON "CierreCaja"("userId", "empleadoId", "fechaCierre");

ALTER TABLE "CierreCaja" ENABLE ROW LEVEL SECURITY;

-- ── CobroSumup ──────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS "CobroSumup" (
  "id"                  TEXT         NOT NULL,
  "userId"              TEXT         NOT NULL,
  "clientTransactionId" TEXT         NOT NULL,
  "webhookToken"        TEXT         NOT NULL,
  "merchantCode"        TEXT         NOT NULL,
  "estado"              TEXT         NOT NULL DEFAULT 'pendiente',
  "createdAt"           TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt"           TIMESTAMP(3) NOT NULL,
  CONSTRAINT "CobroSumup_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "CobroSumup_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON UPDATE CASCADE ON DELETE CASCADE
);

CREATE UNIQUE INDEX IF NOT EXISTS "CobroSumup_clientTransactionId_key"
  ON "CobroSumup"("clientTransactionId");
CREATE UNIQUE INDEX IF NOT EXISTS "CobroSumup_webhookToken_key"
  ON "CobroSumup"("webhookToken");

ALTER TABLE "CobroSumup" ENABLE ROW LEVEL SECURITY;

-- ── RegistroEliminacion ─────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS "RegistroEliminacion" (
  "id"                 TEXT         NOT NULL,
  "userId"             TEXT         NOT NULL,
  "tipo"               TEXT         NOT NULL,
  "resumen"            TEXT         NOT NULL,
  "eliminadoPorNombre" TEXT,
  "createdAt"          TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "RegistroEliminacion_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "RegistroEliminacion_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON UPDATE CASCADE ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS "RegistroEliminacion_userId_createdAt_idx"
  ON "RegistroEliminacion"("userId", "createdAt");

ALTER TABLE "RegistroEliminacion" ENABLE ROW LEVEL SECURITY;

-- ── Sugerencia ───────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS "Sugerencia" (
  "id"          TEXT         NOT NULL,
  "userId"      TEXT         NOT NULL,
  "titulo"      TEXT         NOT NULL,
  "descripcion" TEXT         NOT NULL,
  "estado"      TEXT         NOT NULL DEFAULT 'nueva',
  "notaAdmin"   TEXT,
  "autorNombre" TEXT,
  "createdAt"   TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt"   TIMESTAMP(3) NOT NULL,
  CONSTRAINT "Sugerencia_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "Sugerencia_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON UPDATE CASCADE ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS "Sugerencia_userId_createdAt_idx"
  ON "Sugerencia"("userId", "createdAt");
CREATE INDEX IF NOT EXISTS "Sugerencia_estado_updatedAt_idx"
  ON "Sugerencia"("estado", "updatedAt");

ALTER TABLE "Sugerencia" ENABLE ROW LEVEL SECURITY;

-- ── SuscripcionNelyxEvento ───────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS "SuscripcionNelyxEvento" (
  "id"            TEXT         NOT NULL,
  "suscripcionId" TEXT         NOT NULL,
  "tipo"          TEXT         NOT NULL,
  "detalle"       TEXT,
  "adminNombre"   TEXT,
  "createdAt"     TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "SuscripcionNelyxEvento_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "SuscripcionNelyxEvento_suscripcionId_fkey" FOREIGN KEY ("suscripcionId") REFERENCES "SuscripcionNelyx"("id") ON UPDATE CASCADE ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS "SuscripcionNelyxEvento_suscripcionId_idx"
  ON "SuscripcionNelyxEvento"("suscripcionId");

ALTER TABLE "SuscripcionNelyxEvento" ENABLE ROW LEVEL SECURITY;

-- ── ConversacionSoporte ──────────────────────────────────────────────────────
-- Ya tenía su CREATE TABLE en SUPABASE_SQL_SOPORTE.sql — se repite acá
-- (IF NOT EXISTS, no hace nada) solo para que este archivo sea un registro
-- completo y autocontenido de las 9 tablas; lo único nuevo es el ENABLE
-- ROW LEVEL SECURITY, que faltaba en SUPABASE_SQL_RLS.sql.
CREATE TABLE IF NOT EXISTS "ConversacionSoporte" (
  "id"                  TEXT      NOT NULL DEFAULT gen_random_uuid()::text,
  "userId"              TEXT      NOT NULL,
  "estado"              TEXT      NOT NULL DEFAULT 'abierta',
  "ultimoMensajeDe"     TEXT      NOT NULL DEFAULT 'cliente',
  "ultimoMensajeAt"     TIMESTAMP NOT NULL DEFAULT NOW(),
  "recordatorioEnviado" BOOLEAN   NOT NULL DEFAULT false,
  "createdAt"           TIMESTAMP NOT NULL DEFAULT NOW(),
  "fechaResuelta"       TIMESTAMP(3),
  CONSTRAINT "ConversacionSoporte_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "ConversacionSoporte_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS "ConversacionSoporte_estado_ultimoMensajeAt_idx"
  ON "ConversacionSoporte"("estado", "ultimoMensajeAt");

ALTER TABLE "ConversacionSoporte" ENABLE ROW LEVEL SECURITY;

-- ── MensajeSoporte ───────────────────────────────────────────────────────────
-- Ya tenía su CREATE TABLE en SUPABASE_SQL_SOPORTE.sql (sin las columnas de
-- adjunto, agregadas después) — mismo motivo que arriba: se repite completo
-- y actualizado acá para que el registro sea autocontenido.
CREATE TABLE IF NOT EXISTS "MensajeSoporte" (
  "id"                   TEXT      NOT NULL DEFAULT gen_random_uuid()::text,
  "conversacionId"       TEXT      NOT NULL,
  "de"                   TEXT      NOT NULL,
  "autorNombre"          TEXT,
  "contenido"            TEXT      NOT NULL,
  "paginaOrigen"         TEXT,
  "urgente"              BOOLEAN   NOT NULL DEFAULT false,
  "leidoCliente"         BOOLEAN   NOT NULL DEFAULT false,
  "leidoSoporte"         BOOLEAN   NOT NULL DEFAULT false,
  "createdAt"            TIMESTAMP NOT NULL DEFAULT NOW(),
  "adjuntoUrl"           TEXT,
  "adjuntoNombre"        TEXT,
  "adjuntoTipo"          TEXT,
  "adjuntoTamano"        INTEGER,
  "adjuntoEliminadoAuto" BOOLEAN   NOT NULL DEFAULT false,
  CONSTRAINT "MensajeSoporte_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "MensajeSoporte_conversacionId_fkey" FOREIGN KEY ("conversacionId") REFERENCES "ConversacionSoporte"("id") ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS "MensajeSoporte_conversacionId_createdAt_idx"
  ON "MensajeSoporte"("conversacionId", "createdAt");

ALTER TABLE "MensajeSoporte" ENABLE ROW LEVEL SECURITY;

-- ── PasswordResetToken ───────────────────────────────────────────────────────
-- Ya tenía su CREATE TABLE en SUPABASE_SQL_PASSWORD_RESET.sql (sin
-- "esInvitacion", agregada después) — se repite completo y actualizado.
CREATE TABLE IF NOT EXISTS "PasswordResetToken" (
  "id"           TEXT      NOT NULL DEFAULT gen_random_uuid()::text,
  "userId"       TEXT      NOT NULL,
  "tokenHash"    TEXT      NOT NULL,
  "expiresAt"    TIMESTAMP NOT NULL,
  "usedAt"       TIMESTAMP,
  "createdAt"    TIMESTAMP NOT NULL DEFAULT NOW(),
  "esInvitacion" BOOLEAN   NOT NULL DEFAULT false,
  CONSTRAINT "PasswordResetToken_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "PasswordResetToken_tokenHash_key" UNIQUE ("tokenHash"),
  CONSTRAINT "PasswordResetToken_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS "PasswordResetToken_userId_createdAt_idx"
  ON "PasswordResetToken"("userId", "createdAt");

ALTER TABLE "PasswordResetToken" ENABLE ROW LEVEL SECURITY;

-- ── IntentoResetPassword ─────────────────────────────────────────────────────
-- Ya tenía su CREATE TABLE en SUPABASE_SQL_PASSWORD_RESET.sql — se repite
-- igual (no cambió ninguna columna) por el mismo motivo de arriba.
CREATE TABLE IF NOT EXISTS "IntentoResetPassword" (
  "id"        TEXT      NOT NULL DEFAULT gen_random_uuid()::text,
  "ip"        TEXT      NOT NULL,
  "email"     TEXT      NOT NULL,
  "createdAt" TIMESTAMP NOT NULL DEFAULT NOW(),
  CONSTRAINT "IntentoResetPassword_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "IntentoResetPassword_ip_createdAt_idx"
  ON "IntentoResetPassword"("ip", "createdAt");
CREATE INDEX IF NOT EXISTS "IntentoResetPassword_email_createdAt_idx"
  ON "IntentoResetPassword"("email", "createdAt");

ALTER TABLE "IntentoResetPassword" ENABLE ROW LEVEL SECURITY;
