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

  test('marcar orden pagada otorga acceso (inscripciones) al usuario existente', async () => {
    const email = `orden.paid.${Date.now()}@meritodocente.com`;
    createdEmails.push(email);
    // crear usuario
    const reg = await api.post('/api/v1/auth/register').send({ nombre: 'Comprador', email, password: 'Password123!' });
    expect(reg.status).toBe(201);
    const userId = reg.body.user.id;
    // promover a admin temporal para usar endpoint admin? no; mejor crear admin aparte
    const adminEmail = `admin.${Date.now()}@meritodocente.com`;
    await pool.query("INSERT INTO users (nombre,email,password_hash,rol,activo) VALUES ('Admin','" + adminEmail + "','$2a$10$abcdefghijklmnopqrstuuABCDEFGHIJKLMNOPQRSTUVWXYZ012', 'admin', true) ON CONFLICT (email) DO NOTHING");
    // login admin no es fácil con hash falso; mejor setear rol admin al usuario y usar su token
    await pool.query('UPDATE users SET rol = $1 WHERE id = $2', ['admin', userId]);
    const login = await api.post('/api/v1/auth/login').send({ email, password: 'Password123!' });
    const token = login.body.token;
    // crear orden
    const ord = await api.post('/api/v1/orders').send({ nombre: 'Comprador', email, plan: 'diciembre_completo' });
    expect(ord.status).toBe(201);
    const orderId = ord.body.order.id;
    // marcar pagada
    const patch = await api.patch(`/api/v1/orders/${orderId}/status`).set('Authorization', `Bearer ${token}`).send({ estado: 'pagado' });
    expect(patch.status).toBe(200);
    expect(patch.body.access).toBeTruthy();
    expect(patch.body.access.granted).toBe(true);
    // verificar inscripciones
    const enroll = await pool.query('SELECT COUNT(*)::int AS c FROM enrollments WHERE usuario_id = $1', [userId]);
    expect(enroll.rows[0].c).toBeGreaterThanOrEqual(1);
    await pool.query('DELETE FROM users WHERE email = $1', [adminEmail]).catch(()=>{});
  });
});
