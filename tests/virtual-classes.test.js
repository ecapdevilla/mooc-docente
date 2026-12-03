/**
 * Clases virtuales semanales.
 * Requiere migración 20261203_orders_virtual_classes.sql.
 */
const { api, pool, closePool } = require('./helpers');

afterAll(closePool);

describe('Virtual classes', () => {
  const createdEmails = [];

  afterAll(async () => {
    for (const email of createdEmails) {
      await pool.query('DELETE FROM pilot_leads WHERE email = $1 AND interes = $2', [email, 'clase_virtual']).catch(() => {});
    }
  });

  test('GET /api/v1/virtual-classes responde 200', async () => {
    const res = await api.get('/api/v1/virtual-classes');
    expect(res.status).toBe(200);
    expect(Array.isArray(res.body.classes)).toBe(true);
  });

  test('POST /api/v1/virtual-classes/interest registra interés', async () => {
    const email = `clase.${Date.now()}@meritodocente.com`;
    createdEmails.push(email);
    const res = await api.post('/api/v1/virtual-classes/interest').send({
      nombre: 'Docente Clase',
      email,
      telefono: '3001234567'
    });
    expect(res.status).toBe(201);
    expect(res.body.message).toMatch(/clase virtual/i);
  });

  test('rechaza interés sin nombre', async () => {
    const res = await api.post('/api/v1/virtual-classes/interest').send({
      email: 'x@y.com'
    });
    expect(res.status).toBe(400);
  });
});
