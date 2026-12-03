const express = require('express');
const router = express.Router();
const { pool } = require('../config/database');
const { validateOrder } = require('../utils/validators');
const { authenticate, authorize } = require('../middleware/auth');

const PLANES = {
  diciembre_completo: { nombre: 'Curso completo - Promoción diciembre', monto_cop: 100000 },
  premium: { nombre: 'Preparación completa', monto_cop: 199000 },
  institucional: { nombre: 'Institucional', monto_cop: 0 },
};

function paymentInfo(plan, orderId) {
  const link = process.env.PAYMENT_LINK_DICIEMBRE || process.env.WOMPI_PAYMENT_LINK || '';
  const nequi = process.env.PAYMENT_NEQUI || '';
  const bancolombia = process.env.PAYMENT_BANCOLOMBIA || '';
  const whatsapp = process.env.PAYMENT_WHATSAPP || '573176910596';
  const msg = encodeURIComponent(`Hola, quiero confirmar mi pago del pedido #${orderId} (${PLANES[plan]?.nombre || plan}) en MéritoDocente.`);
  return {
    link: link || null,
    nequi: nequi || null,
    bancolombia: bancolombia || null,
    whatsapp: `https://wa.me/${whatsapp}?text=${msg}`,
    instrucciones: link
      ? 'Completa el pago en el enlace seguro. Luego envíanos el comprobante por WhatsApp para activar tu acceso.'
      : 'Realiza la transferencia por Nequi/Bancolombia o escríbenos por WhatsApp para recibir el enlace de pago. Envía el comprobante para activar tu acceso.',
  };
}

/**
 * @route   POST /api/v1/orders
 * @desc    Crear orden de compra (promoción/plan)
 * @access  Public
 */
router.post('/', async (req, res) => {
  try {
    const { error, value } = validateOrder(req.body);
    if (error) return res.status(400).json({ error: error.details[0].message });

    const plan = PLANES[value.plan] ? value.plan : 'diciembre_completo';
    const monto = PLANES[plan].monto_cop;
    const usuarioId = req.user?.id || null;

    const result = await pool.query(
      `INSERT INTO orders (usuario_id, nombre, email, telefono, plan, monto_cop, estado, metodo_pago, metadata)
       VALUES ($1,$2,$3,$4,$5,$6,'pendiente',$7,$8::jsonb)
       RETURNING id, nombre, email, plan, monto_cop, estado, creado_en`,
      [
        usuarioId,
        value.nombre,
        value.email.toLowerCase(),
        value.telefono || null,
        plan,
        monto,
        value.metodo_pago || null,
        JSON.stringify({ mensaje: value.mensaje || null, origen: 'checkout_web' }),
      ]
    );

    const order = result.rows[0];
    return res.status(201).json({
      message: 'Orden creada. Completa el pago para activar tu acceso.',
      order,
      payment: paymentInfo(plan, order.id),
    });
  } catch (err) {
    console.error('Order create error:', err);
    return res.status(500).json({ error: 'Error interno del servidor' });
  }
});

/**
 * @route   GET /api/v1/orders/mine
 * @desc    Órdenes del usuario autenticado
 * @access  Private
 */
router.get('/mine', authenticate, async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT id, plan, monto_cop, estado, metodo_pago, creado_en, actualizado_en
       FROM orders WHERE usuario_id = $1 OR LOWER(email) = LOWER($2)
       ORDER BY creado_en DESC LIMIT 20`,
      [req.user.id, req.user.email]
    );
    return res.json({ orders: result.rows });
  } catch (err) {
    console.error('Orders mine error:', err);
    return res.status(500).json({ error: 'Error interno del servidor' });
  }
});

/**
 * @route   GET /api/v1/orders
 * @desc    Listar órdenes (admin)
 * @access  Admin
 */
router.get('/', authenticate, authorize('admin'), async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT id, usuario_id, nombre, email, telefono, plan, monto_cop, estado, metodo_pago, referencia_externa, creado_en
       FROM orders ORDER BY creado_en DESC LIMIT 100`
    );
    return res.json({ orders: result.rows });
  } catch (err) {
    console.error('Orders list error:', err);
    return res.status(500).json({ error: 'Error interno del servidor' });
  }
});

/**
 * @route   PATCH /api/v1/orders/:id/status
 * @desc    Actualizar estado de orden (admin)
 * @access  Admin
 */
router.patch('/:id/status', authenticate, authorize('admin'), async (req, res) => {
  try {
    const estado = String(req.body?.estado || '').toLowerCase();
    const allowed = ['pendiente', 'pagado', 'cancelado', 'fallido'];
    if (!allowed.includes(estado)) {
      return res.status(400).json({ error: 'Estado inválido' });
    }
    const result = await pool.query(
      `UPDATE orders SET estado = $1, referencia_externa = COALESCE($2, referencia_externa), actualizado_en = NOW()
       WHERE id = $3 RETURNING id, estado, actualizado_en`,
      [estado, req.body?.referencia_externa || null, req.params.id]
    );
    if (!result.rows[0]) return res.status(404).json({ error: 'Orden no encontrada' });
    return res.json({ message: 'Orden actualizada', order: result.rows[0] });
  } catch (err) {
    console.error('Order status error:', err);
    return res.status(500).json({ error: 'Error interno del servidor' });
  }
});

module.exports = router;
