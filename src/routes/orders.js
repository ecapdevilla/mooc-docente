const express = require('express');
const crypto = require('crypto');
const rateLimit = require('express-rate-limit');
const router = express.Router();
const orderCreateLimiter = rateLimit({ windowMs: 15 * 60 * 1000, max: 20, standardHeaders: true, legacyHeaders: false, message: { error: 'Demasiados intentos. Intenta más tarde.' } });
const { pool } = require('../config/database');
const { validateOrder } = require('../utils/validators');
const { authenticate, authorize } = require('../middleware/auth');
const { grantPaidAccess } = require('../utils/grantAccess');
const { notifyAdmin } = require('../utils/notify');

const PLANES = {
  diciembre_completo: { nombre: 'Curso completo - Promoción lanzamiento', monto_cop: 50000 },
  premium: { nombre: 'Preparación completa', monto_cop: 199000 },
  institucional: { nombre: 'Institucional', monto_cop: 0 },
};

function wompiCheckoutUrl(order) {
  const pub = process.env.WOMPI_PUBLIC_KEY;
  const integrity = process.env.WOMPI_INTEGRITY_SECRET;
  if (!pub || !integrity) return null;
  const amountInCents = Number(order.monto_cop) * 100;
  const currency = 'COP';
  const reference = `MD-ORDER-${order.id}-${Date.now()}`;
  const signature = crypto.createHash('sha256').update(`${reference}${amountInCents}${currency}${integrity}`).digest('hex');
  const base = process.env.WOMPI_ENV === 'production' ? 'https://checkout.wompi.co/p/' : 'https://checkout.wompi.co/p/';
  const redirect = process.env.WOMPI_REDIRECT_URL || `${process.env.APP_BASE_URL || 'https://mooc-docente.vercel.app'}/#/dashboard?pago=resultado`;
  const params = new URLSearchParams({
    'public-key': pub,
    'currency': currency,
    'amount-in-cents': String(amountInCents),
    'reference': reference,
    'signature:integrity': signature,
    'redirect-url': redirect,
    'customer-data:email': order.email,
    'customer-data:full-name': order.nombre,
  });
  return { url: `${base}?${params.toString()}`, reference };
}

function paymentInfo(plan, order) {
  const wompi = wompiCheckoutUrl(order);
  const link = wompi?.url || process.env.PAYMENT_LINK_DICIEMBRE || process.env.WOMPI_PAYMENT_LINK || '';
  const nequi = process.env.PAYMENT_NEQUI || '';
  const bancolombia = process.env.PAYMENT_BANCOLOMBIA || '';
  const whatsapp = process.env.PAYMENT_WHATSAPP || '573176910596';
  const msg = encodeURIComponent(`Hola, quiero confirmar mi pago del pedido #${order.id} (${PLANES[plan]?.nombre || plan}) en MéritoDocente.`);
  return {
    link: link || null,
    reference: wompi?.reference || null,
    provider: wompi ? 'wompi' : (link ? 'link' : 'manual'),
    nequi: nequi || null,
    bancolombia: bancolombia || null,
    whatsapp: `https://wa.me/${whatsapp}?text=${msg}`,
    instrucciones: link
      ? 'Completa el pago en el enlace seguro. Al confirmarse, activaremos tu acceso.'
      : 'Realiza la transferencia por Nequi/Bancolombia o escríbenos por WhatsApp para recibir el enlace de pago. Envía el comprobante para activar tu acceso.',
  };
}

/**
 * @route   POST /api/v1/orders
 * @desc    Crear orden de compra (promoción/plan)
 * @access  Public
 */
router.post('/', orderCreateLimiter, async (req, res) => {
  try {
    const { error, value } = validateOrder(req.body);
    if (error) return res.status(400).json({ error: error.details[0].message });

    const plan = PLANES[value.plan] ? value.plan : 'diciembre_completo';
    const monto = PLANES[plan].monto_cop;
    const usuarioId = req.user?.id || null;

    // Promoción lanzamiento: primeros 100 registrados en la plataforma.
    if (plan === 'diciembre_completo') {
      const promoLimit = Number(process.env.PROMO_FIRST_USERS_LIMIT || 100);
      const totalUsers = await pool.query('SELECT COUNT(*)::int AS c FROM users');
      const total = totalUsers.rows[0]?.c || 0;
      const userByEmail = await pool.query(
        'SELECT id FROM users WHERE LOWER(email)=LOWER($1) ORDER BY id ASC LIMIT 1',
        [value.email.toLowerCase()]
      );
      let eligible = total <= promoLimit;
      if (!eligible && userByEmail.rows[0]) {
        const rank = await pool.query(
          'SELECT COUNT(*)::int AS c FROM users WHERE id <= $1',
          [userByEmail.rows[0].id]
        );
        eligible = (rank.rows[0]?.c || promoLimit + 1) <= promoLimit;
      }
      if (!eligible) {
        return res.status(409).json({
          error: `La promoción de lanzamiento está disponible solo para los primeros ${promoLimit} registrados en la plataforma.`,
          code: 'PROMO_LIMIT_REACHED'
        });
      }
    }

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
    const payment = paymentInfo(plan, order);
    if (payment.reference) {
      await pool.query(
        `UPDATE orders SET referencia_externa = $1, metadata = metadata || $2::jsonb, actualizado_en = NOW() WHERE id = $3`,
        [payment.reference, JSON.stringify({ wompi_reference: payment.reference }), order.id]
      );
    }
    notifyAdmin('orden_nueva', { orderId: order.id, email: order.email, plan: order.plan, monto_cop: order.monto_cop, estado: order.estado }).catch(() => {});
    return res.status(201).json({
      message: 'Orden creada. Completa el pago para activar tu acceso.',
      order,
      payment,
    });
  } catch (err) {
    console.error('Order create error:', err);
    return res.status(500).json({ error: 'Error interno del servidor' });
  }
});

/**
 * @route   POST /api/v1/orders/wompi/events
 * @desc    Webhook de eventos Wompi (confirmación de pago)
 * @access  Public (verificado por checksum)
 */
router.post('/wompi/events', async (req, res) => {
  try {
    const event = req.body || {};
    const secret = process.env.WOMPI_EVENTS_SECRET;
    if (secret && event.signature?.checksum && event.signature?.properties && event.data) {
      const props = event.signature.properties;
      const values = props.map((prop) => prop.split('.').reduce((acc, k) => acc?.[k], event));
      const toSign = `${values.join('')}${event.timestamp}${secret}`;
      const checksum = crypto.createHash('sha256').update(toSign).digest('hex');
      if (checksum !== event.signature.checksum) {
        return res.status(400).json({ error: 'Firma inválida' });
      }
    }

    const tx = event.data?.transaction;
    if (!tx) return res.status(200).json({ received: true });
    const reference = String(tx.reference || '');
    const status = String(tx.status || '').toUpperCase();
    const orderMatch = reference.match(/^MD-ORDER-(\d+)-/);
    if (!orderMatch) return res.status(200).json({ received: true, ignored: 'no-order-ref' });

    const orderId = Number(orderMatch[1]);
    const estado = status === 'APPROVED' ? 'pagado' : (status === 'DECLINED' || status === 'ERROR' || status === 'VOIDED' ? 'fallido' : 'pendiente');
    await pool.query(
      `UPDATE orders
       SET estado = $1, referencia_externa = COALESCE($2, referencia_externa),
           metadata = metadata || $3::jsonb, actualizado_en = NOW()
       WHERE id = $4`,
      [estado, reference, JSON.stringify({ wompi_transaction: { id: tx.id, status: tx.status, reference, finalized_at: tx.finalized_at || null } }), orderId]
    );
    let access = null;
    if (estado === 'pagado') {
      try { access = await grantPaidAccess(orderId); } catch (e) { console.error('Grant access error:', e); }
      notifyAdmin('orden_pagada', { orderId, estado, reference }).catch(() => {});
    } else if (estado === 'fallido') {
      notifyAdmin('orden_fallida', { orderId, estado, reference }).catch(() => {});
    }
    return res.status(200).json({ received: true, orderId, estado, access });
  } catch (err) {
    console.error('Wompi webhook error:', err);
    return res.status(500).json({ error: 'Error interno del servidor' });
  }
});

/**
 * @route   GET /api/v1/orders/promo-status
 * @desc    Estado de la promoción de lanzamiento
 * @access  Public
 */
router.get('/promo-status', async (req, res) => {
  try {
    const limit = Number(process.env.PROMO_FIRST_USERS_LIMIT || 100);
    const total = await pool.query('SELECT COUNT(*)::int AS c FROM users');
    const registered = total.rows[0]?.c || 0;
    const remaining = Math.max(0, limit - registered);
    return res.json({ active: remaining > 0, limit, registered, remaining });
  } catch (err) {
    console.error('Promo status error:', err);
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
       WHERE id = $3 RETURNING id, email, plan, estado, actualizado_en`,
      [estado, req.body?.referencia_externa || null, req.params.id]
    );
    if (!result.rows[0]) return res.status(404).json({ error: 'Orden no encontrada' });
    let access = null;
    if (estado === 'pagado') {
      try { access = await grantPaidAccess(result.rows[0].id); } catch (e) { console.error('Grant access error:', e); }
      notifyAdmin('orden_pagada', { orderId: result.rows[0].id, estado, by: 'admin' }).catch(() => {});
    } else if (estado === 'fallido') {
      notifyAdmin('orden_fallida', { orderId: result.rows[0].id, estado, by: 'admin' }).catch(() => {});
    }
    return res.json({ message: 'Orden actualizada', order: result.rows[0], access });
  } catch (err) {
    console.error('Order status error:', err);
    return res.status(500).json({ error: 'Error interno del servidor' });
  }
});

module.exports = router;
