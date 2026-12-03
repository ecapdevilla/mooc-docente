/**
 * Órdenes de compra / checkout promoción.
 * Requiere migración 20261203_orders_virtual_classes.sql.
 */
const { api, pool, closePool } = require('./helpers');

afterAll(closePool);

describe('Orders', () => {
  const createdEmails = [];

  afterAll(async () => {
    for (const email of createdEmails) {
      await pool.query('DELETE FROM orders WHERE email = $1', [email]).catch(() => {});
    }
  });

  test('POST /api/v1/orders crea una orden pendiente', async () => {
    const email = `orden.${Date.now()}@meritodocente.com`;
    createdEmails.push(email);
    const res = await api.post('/api/v1/orders').send({
      nombre: 'Docente Comprador',
      email,
      telefono: '3001234567',
      plan: 'diciembre_completo',
      metodo_pago: 'wompi'
    });

    expect(res.status).toBe(201);
    expect(res.body.order).toBeDefined();
    expect(res.body.order.estado).toBe('pendiente');
    expect(Number(res.body.order.monto_cop)).toBe(100000);
    expect(res.body.payment).toBeDefined();
  });

  test('rechaza orden sin email válido', async () => {
    const res = await api.post('/api/v1/orders').send({
      nombre: 'Docente',
      email: 'malo',
      plan: 'diciembre_completo'
    });
    expect(res.status).toBe(400);
  });
});
