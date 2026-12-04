-- Fase 2: control admin - seguimiento de leads y auditoría.
-- Aditiva e idempotente.
BEGIN;

ALTER TABLE pilot_leads ADD COLUMN IF NOT EXISTS estado_seguimiento VARCHAR(30) NOT NULL DEFAULT 'nuevo';
ALTER TABLE pilot_leads ADD COLUMN IF NOT EXISTS notas_seguimiento TEXT;
ALTER TABLE pilot_leads ADD COLUMN IF NOT EXISTS asignado_a INTEGER REFERENCES users(id) ON DELETE SET NULL;
ALTER TABLE pilot_leads ADD COLUMN IF NOT EXISTS contactado_en TIMESTAMP;
ALTER TABLE pilot_leads ADD COLUMN IF NOT EXISTS actualizado_en TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP;

DO $$ BEGIN
  ALTER TABLE pilot_leads ADD CONSTRAINT pilot_leads_estado_seguimiento_chk
    CHECK (estado_seguimiento IN ('nuevo','contactado','calificado','cerrado','no_interesado'));
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

CREATE TABLE IF NOT EXISTS admin_audit_log (
  id SERIAL PRIMARY KEY,
  admin_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  entidad VARCHAR(60) NOT NULL,
  entidad_id VARCHAR(60) NOT NULL,
  accion VARCHAR(60) NOT NULL,
  detalle JSONB NOT NULL DEFAULT '{}'::jsonb,
  creado_en TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_admin_audit_entidad ON admin_audit_log(entidad, entidad_id);
CREATE INDEX IF NOT EXISTS idx_admin_audit_creado ON admin_audit_log(creado_en DESC);

COMMIT;
