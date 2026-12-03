const { pool } = require('../config/database');

/**
 * Otorga acceso del plan pagado: inscribe al usuario en todos los cursos activos.
 * Idempotente. Si no existe usuario con ese email, solo marca metadata en la orden.
 */
async function grantPaidAccess(orderOrId) {
  const orderId = typeof orderOrId === 'object' ? orderOrId.id : orderOrId;
  const { rows } = await pool.query(
    `SELECT id, email, nombre, plan, estado, usuario_id, metadata
     FROM orders WHERE id = $1`,
    [orderId]
  );
  const order = rows[0];
  if (!order) return { granted: false, reason: 'order_not_found' };
  if (order.estado !== 'pagado') return { granted: false, reason: 'order_not_paid' };

  const userRes = await pool.query(
    'SELECT id, email FROM users WHERE LOWER(email) = LOWER($1) LIMIT 1',
    [order.email]
  );
  const user = userRes.rows[0];
  if (!user) {
    await pool.query(
      `UPDATE orders SET metadata = metadata || $1::jsonb, actualizado_en = NOW() WHERE id = $2`,
      [JSON.stringify({ access_pending_user: true, access_checked_at: new Date().toISOString() }), orderId]
    );
    return { granted: false, reason: 'user_not_found', pending: true };
  }

  const courses = await pool.query('SELECT id FROM courses WHERE activo = true');
  let enrolled = 0;
  for (const c of courses.rows) {
    const r = await pool.query(
      `INSERT INTO enrollments (usuario_id, curso_id)
       VALUES ($1, $2)
       ON CONFLICT (usuario_id, curso_id) DO NOTHING
       RETURNING id`,
      [user.id, c.id]
    );
    if (r.rows[0]) enrolled += 1;
  }

  await pool.query(
    `UPDATE orders
     SET usuario_id = COALESCE(usuario_id, $1),
         metadata = metadata || $2::jsonb,
         actualizado_en = NOW()
     WHERE id = $3`,
    [user.id, JSON.stringify({ access_granted: true, access_granted_at: new Date().toISOString(), enrolled_courses: enrolled, user_id: user.id }), orderId]
  );

  return { granted: true, userId: user.id, enrolled, totalCourses: courses.rows.length };
}

/**
 * Al registrar usuario, otorga accesos pendientes por email pagado.
 */
async function grantPendingAccessForUser(user) {
  if (!user?.email) return { granted: 0 };
  const { rows } = await pool.query(
    `SELECT id FROM orders WHERE LOWER(email) = LOWER($1) AND estado = 'pagado' ORDER BY creado_en DESC`,
    [user.email]
  );
  let granted = 0;
  for (const o of rows) {
    const r = await grantPaidAccess(o.id);
    if (r.granted) granted += 1;
  }
  return { granted, orders: rows.length };
}

module.exports = { grantPaidAccess, grantPendingAccessForUser };
