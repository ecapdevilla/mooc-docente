const express = require('express');
const router = express.Router();
const { pool } = require('../config/database');
const { authenticate, authorize } = require('../middleware/auth');

router.use(authenticate);
router.use(authorize('admin'));

async function audit(adminId, entidad, entidadId, accion, detalle = {}) {
  try {
    await pool.query(
      `INSERT INTO admin_audit_log (admin_id, entidad, entidad_id, accion, detalle)
       VALUES ($1,$2,$3,$4,$5::jsonb)`,
      [adminId || null, entidad, String(entidadId), accion, JSON.stringify(detalle)]
    );
  } catch (e) { console.error('Audit log error:', e.message); }
}

function pageParams(req, def = 50) {
  const page = Math.max(1, parseInt(req.query.page || '1', 10) || 1);
  const limit = Math.min(200, Math.max(1, parseInt(req.query.limit || String(def), 10) || def));
  return { page, limit, offset: (page - 1) * limit };
}

/**
 * GET /api/v1/admin/dashboard
 */
router.get('/dashboard', async (req, res) => {
  try {
    const [users, leads, orders, enrollments, promo, recentLeads, recentOrders] = await Promise.all([
      pool.query(`SELECT COUNT(*)::int AS total, COUNT(*) FILTER (WHERE activo=true)::int AS activos, COUNT(*) FILTER (WHERE fecha_registro >= NOW()-INTERVAL '7 days')::int AS nuevos_7d FROM users`),
      pool.query(`SELECT COUNT(*)::int AS total, COUNT(*) FILTER (WHERE estado_seguimiento='nuevo')::int AS nuevos, COUNT(*) FILTER (WHERE estado_seguimiento='contactado')::int AS contactados FROM pilot_leads`),
      pool.query(`SELECT COUNT(*)::int AS total, COUNT(*) FILTER (WHERE estado='pagado')::int AS pagadas, COUNT(*) FILTER (WHERE estado='pendiente')::int AS pendientes, COUNT(*) FILTER (WHERE estado='fallido')::int AS fallidas, COALESCE(SUM(monto_cop) FILTER (WHERE estado='pagado'),0)::int AS ingresos_cop FROM orders`),
      pool.query(`SELECT COUNT(DISTINCT usuario_id)::int AS usuarios_matriculados, COUNT(*)::int AS total_inscripciones FROM enrollments`),
      pool.query(`SELECT COUNT(*)::int AS registered FROM users`),
      pool.query(`SELECT id, nombre, email, telefono, interes, estado_seguimiento, fuente, creado_en FROM pilot_leads ORDER BY creado_en DESC LIMIT 8`),
      pool.query(`SELECT id, nombre, email, plan, monto_cop, estado, creado_en FROM orders ORDER BY creado_en DESC LIMIT 8`),
    ]);
    const promoLimit = Number(process.env.PROMO_FIRST_USERS_LIMIT || 100);
    const registered = promo.rows[0]?.registered || 0;
    res.json({
      users: users.rows[0],
      leads: leads.rows[0],
      orders: orders.rows[0],
      enrollments: enrollments.rows[0],
      promo: { limit: promoLimit, registered, remaining: Math.max(0, promoLimit - registered) },
      recent: { leads: recentLeads.rows, orders: recentOrders.rows },
    });
  } catch (err) {
    console.error('Admin dashboard error:', err);
    res.status(500).json({ error: 'Error interno del servidor' });
  }
});

/**
 * GET /api/v1/admin/leads
 */
router.get('/leads', async (req, res) => {
  try {
    const estado = String(req.query.estado || '').trim();
    const q = String(req.query.q || '').trim().toLowerCase();
    const { page, limit, offset } = pageParams(req, 200);
    const params = [];
    const where = [];
    if (estado) { params.push(estado); where.push(`estado_seguimiento = $${params.length}`); }
    if (q) { params.push(`%${q}%`); where.push(`(LOWER(nombre) LIKE $${params.length} OR LOWER(email) LIKE $${params.length} OR LOWER(COALESCE(telefono,'')) LIKE $${params.length})`); }
    const whereSql = where.length ? 'WHERE ' + where.join(' AND ') : '';
    const count = await pool.query(`SELECT COUNT(*)::int AS total FROM pilot_leads ${whereSql}`, params);
    params.push(limit); params.push(offset);
    const sql = `SELECT id, nombre, email, telefono, departamento, rol, interes, rango_precio, mensaje, consentimiento, fuente, estado_seguimiento, notas_seguimiento, contactado_en, creado_en, actualizado_en
                 FROM pilot_leads ${whereSql} ORDER BY creado_en DESC LIMIT $${params.length-1} OFFSET $${params.length}`;
    const { rows } = await pool.query(sql, params);
    res.json({ leads: rows, total: count.rows[0].total, page, limit });
  } catch (err) {
    console.error('Admin leads error:', err);
    res.status(500).json({ error: 'Error interno del servidor' });
  }
});

/**
 * PATCH /api/v1/admin/leads/:id
 */
router.patch('/leads/:id', async (req, res) => {
  try {
    const estado = req.body?.estado_seguimiento;
    const notas = req.body?.notas_seguimiento;
    const allowed = ['nuevo','contactado','calificado','cerrado','no_interesado'];
    if (estado && !allowed.includes(estado)) return res.status(400).json({ error: 'Estado inválido' });
    const prev = await pool.query('SELECT * FROM pilot_leads WHERE id=$1', [req.params.id]);
    if (!prev.rows[0]) return res.status(404).json({ error: 'Lead no encontrado' });
    const contactado = estado === 'contactado' ? 'NOW()' : 'contactado_en';
    const { rows } = await pool.query(
      `UPDATE pilot_leads SET
         estado_seguimiento = COALESCE($1, estado_seguimiento),
         notas_seguimiento = COALESCE($2, notas_seguimiento),
         contactado_en = ${contactado === 'NOW()' ? 'NOW()' : 'contactado_en'},
         actualizado_en = NOW()
       WHERE id=$3 RETURNING *`,
      [estado || null, typeof notas === 'string' ? notas : null, req.params.id]
    );
    await audit(req.user.id, 'pilot_lead', req.params.id, 'update', { before: { estado_seguimiento: prev.rows[0].estado_seguimiento }, after: { estado_seguimiento: rows[0].estado_seguimiento } });
    res.json({ lead: rows[0] });
  } catch (err) {
    console.error('Admin lead update error:', err);
    res.status(500).json({ error: 'Error interno del servidor' });
  }
});

/**
 * GET /api/v1/admin/orders
 */
router.get('/orders', async (req, res) => {
  try {
    const estado = String(req.query.estado || '').trim();
    const q = String(req.query.q || '').trim().toLowerCase();
    const { page, limit, offset } = pageParams(req, 200);
    const params = [];
    const where = [];
    if (estado) { params.push(estado); where.push(`o.estado = $${params.length}`); }
    if (q) { params.push(`%${q}%`); where.push(`(LOWER(o.nombre) LIKE $${params.length} OR LOWER(o.email) LIKE $${params.length} OR LOWER(COALESCE(o.telefono,'')) LIKE $${params.length} OR CAST(o.id AS TEXT) LIKE $${params.length})`); }
    const whereSql = where.length ? 'WHERE ' + where.join(' AND ') : '';
    const count = await pool.query(`SELECT COUNT(*)::int AS total FROM orders o ${whereSql}`, params);
    params.push(limit); params.push(offset);
    const { rows } = await pool.query(
      `SELECT o.id, o.usuario_id, o.nombre, o.email, o.telefono, o.plan, o.monto_cop, o.estado, o.metodo_pago, o.referencia_externa, o.metadata, o.creado_en, o.actualizado_en,
              u.nombre AS usuario_nombre
       FROM orders o LEFT JOIN users u ON u.id = o.usuario_id
       ${whereSql}
       ORDER BY o.creado_en DESC LIMIT $${params.length-1} OFFSET $${params.length}`,
      params
    );
    res.json({ orders: rows, total: count.rows[0].total, page, limit });
  } catch (err) {
    console.error('Admin orders error:', err);
    res.status(500).json({ error: 'Error interno del servidor' });
  }
});

/**
 * GET /api/v1/admin/enrollments
 */
router.get('/enrollments', async (req, res) => {
  try {
    const q = String(req.query.q || '').trim().toLowerCase();
    const { page, limit, offset } = pageParams(req, 200);
    const params = [];
    const where = [];
    if (q) { params.push(`%${q}%`); where.push(`(LOWER(u.nombre) LIKE $${params.length} OR LOWER(u.email) LIKE $${params.length} OR LOWER(c.titulo) LIKE $${params.length})`); }
    const whereSql = where.length ? 'WHERE ' + where.join(' AND ') : '';
    const count = await pool.query(`SELECT COUNT(*)::int AS total FROM enrollments e JOIN users u ON u.id=e.usuario_id JOIN courses c ON c.id=e.curso_id ${whereSql}`, params);
    params.push(limit); params.push(offset);
    const { rows } = await pool.query(
      `SELECT e.id, e.usuario_id, u.nombre, u.email, u.telefono, u.fecha_registro AS usuario_creado_en,
              e.curso_id, c.titulo AS curso_titulo, e.fecha_inscripcion, e.progreso_total,
              EXISTS(SELECT 1 FROM orders o WHERE LOWER(o.email)=LOWER(u.email) AND o.estado='pagado') AS tiene_pago
       FROM enrollments e
       JOIN users u ON u.id = e.usuario_id
       JOIN courses c ON c.id = e.curso_id
       ${whereSql}
       ORDER BY e.fecha_inscripcion DESC LIMIT $${params.length-1} OFFSET $${params.length}`,
      params
    );
    res.json({ enrollments: rows, total: count.rows[0].total, page, limit });
  } catch (err) {
    console.error('Admin enrollments error:', err);
    res.status(500).json({ error: 'Error interno del servidor' });
  }
});

/**
 * GET /api/v1/admin/users
 */
router.get('/users', async (req, res) => {
  try {
    const q = String(req.query.q || '').trim().toLowerCase();
    const { page, limit, offset } = pageParams(req, 200);
    const params = [];
    const where = [];
    if (q) { params.push(`%${q}%`); where.push(`(LOWER(u.nombre) LIKE $${params.length} OR LOWER(u.email) LIKE $${params.length} OR LOWER(COALESCE(u.telefono,'')) LIKE $${params.length})`); }
    const whereSql = where.length ? 'WHERE ' + where.join(' AND ') : '';
    const count = await pool.query(`SELECT COUNT(*)::int AS total FROM users u ${whereSql}`, params);
    params.push(limit); params.push(offset);
    const { rows } = await pool.query(
      `SELECT u.id, u.nombre, u.email, u.telefono, u.departamento, u.rol, u.activo, u.fecha_registro,
              (SELECT COUNT(*)::int FROM enrollments e WHERE e.usuario_id=u.id) AS inscripciones,
              EXISTS(SELECT 1 FROM orders o WHERE LOWER(o.email)=LOWER(u.email) AND o.estado='pagado') AS tiene_pago
       FROM users u ${whereSql} ORDER BY fecha_registro DESC LIMIT $${params.length-1} OFFSET $${params.length}`,
      params
    );
    res.json({ users: rows, total: count.rows[0].total, page, limit });
  } catch (err) {
    console.error('Error fetching users:', err);
    res.status(500).json({ error: 'Error interno del servidor' });
  }
});

/**
 * GET /api/v1/admin/audit
 */
router.get('/audit', async (req, res) => {
  try {
    const { page, limit, offset } = pageParams(req, 100);
    const count = await pool.query('SELECT COUNT(*)::int AS total FROM admin_audit_log');
    const { rows } = await pool.query(
      `SELECT a.id, a.admin_id, u.nombre AS admin_nombre, u.email AS admin_email,
              a.entidad, a.entidad_id, a.accion, a.detalle, a.creado_en
       FROM admin_audit_log a
       LEFT JOIN users u ON u.id = a.admin_id
       ORDER BY a.creado_en DESC LIMIT $1 OFFSET $2`,
      [limit, offset]
    );
    res.json({ audit: rows, total: count.rows[0].total, page, limit });
  } catch (err) {
    console.error('Admin audit error:', err);
    res.status(500).json({ error: 'Error interno del servidor' });
  }
});

/**
 * PUT /api/v1/admin/users/:id
 */
router.put('/users/:id', async (req, res) => {
  try {
    const { rol, activo } = req.body;
    const { rows } = await pool.query(
      'UPDATE users SET rol = COALESCE($1, rol), activo = COALESCE($2, activo) WHERE id = $3 RETURNING id, nombre, email, telefono, departamento, rol, activo',
      [rol, activo, req.params.id]
    );
    if (rows.length === 0) return res.status(404).json({ error: 'Usuario no encontrado' });
    await audit(req.user.id, 'user', req.params.id, 'update', { rol, activo });
    res.json({ user: rows[0], message: 'Usuario actualizado' });
  } catch (err) {
    console.error('Error updating user:', err);
    res.status(500).json({ error: 'Error interno del servidor' });
  }
});

function toCsv(rows) {
  const cols = Object.keys(rows[0] || { id: '' });
  const esc = (v) => '"' + String(v == null ? '' : (typeof v === 'object' ? JSON.stringify(v) : v)).replace(/"/g, '""') + '"';
  return [cols.join(','), ...rows.map(r => cols.map(c => esc(r[c])).join(','))].join('\n');
}

/**
 * GET /api/v1/admin/export/:entity
 */
router.get('/export/:entity', async (req, res) => {
  try {
    const entity = String(req.params.entity || '');
    const map = {
      leads: 'SELECT id,nombre,email,telefono,interes,rango_precio,estado_seguimiento,notas_seguimiento,fuente,consentimiento,creado_en FROM pilot_leads ORDER BY creado_en DESC LIMIT 5000',
      orders: 'SELECT id,usuario_id,nombre,email,telefono,plan,monto_cop,estado,metodo_pago,referencia_externa,creado_en,actualizado_en FROM orders ORDER BY creado_en DESC LIMIT 5000',
      users: 'SELECT id,nombre,email,telefono,departamento,rol,activo,fecha_registro FROM users ORDER BY fecha_registro DESC LIMIT 5000',
      enrollments: `SELECT e.id,e.usuario_id,u.nombre,u.email,e.curso_id,c.titulo AS curso_titulo,e.fecha_inscripcion,e.progreso_total FROM enrollments e JOIN users u ON u.id=e.usuario_id JOIN courses c ON c.id=e.curso_id ORDER BY e.fecha_inscripcion DESC LIMIT 5000`,
      audit: 'SELECT a.id,a.admin_id,a.entidad,a.entidad_id,a.accion,a.detalle,a.creado_en FROM admin_audit_log a ORDER BY a.creado_en DESC LIMIT 5000',
    };
    const sql = map[entity];
    if (!sql) return res.status(400).json({ error: 'Entidad inválida' });
    const { rows } = await pool.query(sql);
    const csv = toCsv(rows);
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="meritodocente-${entity}.csv"`);
    return res.send('\uFEFF' + csv);
  } catch (err) {
    console.error('Admin export error:', err);
    res.status(500).json({ error: 'Error interno del servidor' });
  }
});

module.exports = router;
