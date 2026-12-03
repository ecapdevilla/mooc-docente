/**
 * Eventos de producto para métricas de piloto/validación.
 * Requiere la migración 20261203_product_events.sql aplicada.
 */
const { api, pool, closePool } = require('./helpers');

afterAll(closePool);

describe('Product events', () => {
  test('POST /api/v1/events registra un evento permitido', async () => {
    const res = await api.post('/api/v1/events').send({
      evento: 'clic_cta_piloto',
      sesion_anonima: 'test-session',
      metadata: { origen: 'test' }
    });
    expect(res.status).toBe(201);
    expect(res.body.ok).toBe(true);
  });

  test('rechaza evento no permitido', async () => {
    const res = await api.post('/api/v1/events').send({
      evento: 'evento_inventado',
      metadata: {}
    });
    expect(res.status).toBe(400);
  });

  test('rechaza body sin evento', async () => {
    const res = await api.post('/api/v1/events').send({ metadata: { x: 1 } });
    expect(res.status).toBe(400);
  });
});
