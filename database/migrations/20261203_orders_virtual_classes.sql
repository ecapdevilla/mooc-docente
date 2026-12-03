-- Pagos/órdenes y clases virtuales (promoción diciembre).
-- Aditiva e idempotente.
BEGIN;

CREATE TABLE IF NOT EXISTS orders (
    id SERIAL PRIMARY KEY,
    usuario_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
    nombre VARCHAR(255) NOT NULL,
    email VARCHAR(255) NOT NULL,
    telefono VARCHAR(50),
    plan VARCHAR(100) NOT NULL,
    monto_cop INTEGER NOT NULL,
    estado VARCHAR(30) NOT NULL DEFAULT 'pendiente',
    metodo_pago VARCHAR(50),
    referencia_externa VARCHAR(255),
    metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
    creado_en TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    actualizado_en TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_orders_email ON orders(email);
CREATE INDEX IF NOT EXISTS idx_orders_estado ON orders(estado);
CREATE INDEX IF NOT EXISTS idx_orders_creado_en ON orders(creado_en DESC);

CREATE TABLE IF NOT EXISTS virtual_classes (
    id SERIAL PRIMARY KEY,
    titulo VARCHAR(255) NOT NULL,
    descripcion TEXT,
    fecha_inicio TIMESTAMP NOT NULL,
    duracion_minutos INTEGER NOT NULL DEFAULT 60,
    enlace VARCHAR(500),
    plataforma VARCHAR(50) DEFAULT 'meet',
    cupo INTEGER,
    activo BOOLEAN NOT NULL DEFAULT TRUE,
    creado_en TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS virtual_class_registrations (
    id SERIAL PRIMARY KEY,
    clase_id INTEGER NOT NULL REFERENCES virtual_classes(id) ON DELETE CASCADE,
    usuario_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
    nombre VARCHAR(255) NOT NULL,
    email VARCHAR(255) NOT NULL,
    telefono VARCHAR(50),
    creado_en TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE (clase_id, email)
);

CREATE INDEX IF NOT EXISTS idx_vc_registrations_clase ON virtual_class_registrations(clase_id);

COMMENT ON TABLE orders IS 'Órdenes de compra/inscripción a planes. estado: pendiente|pagado|cancelado|fallido.';
COMMENT ON TABLE virtual_classes IS 'Sesiones de clase virtual semanal.';

COMMIT;
