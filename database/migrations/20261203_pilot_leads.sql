-- Captura de leads del piloto / lista de espera comercial.
-- Aditiva e idempotente. No modifica datos existentes.
BEGIN;

CREATE TABLE IF NOT EXISTS pilot_leads (
    id SERIAL PRIMARY KEY,
    nombre VARCHAR(255) NOT NULL,
    email VARCHAR(255) NOT NULL,
    telefono VARCHAR(50),
    departamento VARCHAR(100),
    rol VARCHAR(100),
    interes VARCHAR(50) NOT NULL DEFAULT 'piloto',
    rango_precio VARCHAR(50),
    mensaje TEXT,
    consentimiento BOOLEAN NOT NULL DEFAULT FALSE,
    fuente VARCHAR(100),
    creado_en TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_pilot_leads_email ON pilot_leads(email);
CREATE INDEX IF NOT EXISTS idx_pilot_leads_creado_en ON pilot_leads(creado_en DESC);

COMMENT ON TABLE pilot_leads IS 'Leads de piloto/lista de espera para validación comercial. No implica pago ni suscripción.';
COMMENT ON COLUMN pilot_leads.consentimiento IS 'La persona autorizó ser contactada sobre el piloto.';

COMMIT;
