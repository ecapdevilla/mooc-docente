/**
 * Captura de leads del piloto / validación comercial.
 * Requiere la migración 20261203_pilot_leads.sql aplicada.
 */
const { api, pool, closePool } = require('./helpers');

afterAll(closePool);

describe('Pilot leads', () => {
  const createdEmails = [];

  afterAll(async () => {
    for (const email of createdEmails) {
      await pool.query('DELETE FROM pilot_leads WHERE email = $1', [email]).catch(() => {});
    }
  });

  test('POST /api/v1/pilot/leads registra un lead válido', async () => {
    const email = `lead.${Date.now()}@meritodocente.com`;
    createdEmails.push(email);
    const res = await api.post('/api/v1/pilot/leads').send({
      nombre: 'Docente Piloto',
      email,
      telefono: '3001234567',
      interes: 'premium',
      rango_precio: '100000-199000',
      consentimiento: true,
      fuente: 'test'
    });

    expect(res.status).toBe(201);
    expect(res.body.lead).toBeDefined();
    expect(res.body.lead.email).toBe(email);
    expect(res.body.lead.interes).toBe('premium');
  });

  test('rechaza lead sin consentimiento', async () => {
    const res = await api.post('/api/v1/pilot/leads').send({
      nombre: 'Docente Sin Consentimiento',
      email: `noconsent.${Date.now()}@meritodocente.com`,
      consentimiento: false
    });
    expect(res.status).toBe(400);
  });

  test('rechaza lead con email inválido', async () => {
    const res = await api.post('/api/v1/pilot/leads').send({
      nombre: 'Docente Malo',
      email: 'no-es-correo',
      consentimiento: true
    });
    expect(res.status).toBe(400);
  });
});
