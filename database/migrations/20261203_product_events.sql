-- Eventos de producto para métricas de piloto/validación.
-- Aditiva e idempotente. No guarda PII sensible; metadata es JSON acotado por la app.
BEGIN;

CREATE TABLE IF NOT EXISTS product_events (
    id SERIAL PRIMARY KEY,
    usuario_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
    sesion_anonima VARCHAR(100),
    evento VARCHAR(100) NOT NULL,
    metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
    creado_en TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_product_events_evento ON product_events(evento);
CREATE INDEX IF NOT EXISTS idx_product_events_creado_en ON product_events(creado_en DESC);
CREATE INDEX IF NOT EXISTS idx_product_events_usuario ON product_events(usuario_id);

COMMENT ON TABLE product_events IS 'Eventos de producto para tracción/validación (piloto). Sin PII sensible en metadata.';

COMMIT;
