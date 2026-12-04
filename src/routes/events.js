const express = require('express');
const rateLimit = require('express-rate-limit');
const router = express.Router();
const eventLimiter = rateLimit({ windowMs: 15 * 60 * 1000, max: 120, standardHeaders: true, legacyHeaders: false, message: { error: 'Demasiados intentos. Intenta más tarde.' } });
const jwt = require('jsonwebtoken');
const { pool } = require('../config/database');

const ALLOWED_EVENTS = new Set([
  'registro',
  'login',
  'inicio_diagnostico',
  'fin_diagnostico',
  'inicio_curso',
  'inicio_leccion',
  'fin_leccion',
  'inicio_quiz',
  'fin_quiz',
  'inicio_evaluacion',
  'fin_evaluacion',
  'clic_cta_piloto',
  'ver_planes',
  'lead_piloto',
]);

function optionalUserId(req) {
  try {
    const token = req.headers.authorization?.split(' ')[1];
    if (!token) return null;
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    return decoded?.id || null;
  } catch {
    return null;
  }
}

/**
 * @route   POST /api/v1/events
 * @desc    Registrar evento de producto (métricas piloto/validación)
 * @access  Public (auth opcional)
 */
router.post('/', eventLimiter, async (req, res) => {
  try {
    const { evento, sesion_anonima, metadata } = req.body || {};
    if (!evento || typeof evento !== 'string' || !ALLOWED_EVENTS.has(evento)) {
      return res.status(400).json({ error: 'Evento inválido' });
    }
    const sesion = typeof sesion_anonima === 'string' ? sesion_anonima.slice(0, 100) : null;
    let meta = {};
    if (metadata && typeof metadata === 'object' && !Array.isArray(metadata)) {
      // Keep metadata small and flat-ish; stringify/parse to drop prototypes
      meta = JSON.parse(JSON.stringify(metadata));
      const raw = JSON.stringify(meta);
      if (raw.length > 2000) meta = { truncated: true };
    }
    const usuarioId = optionalUserId(req);

    await pool.query(
      `INSERT INTO product_events (usuario_id, sesion_anonima, evento, metadata)
       VALUES ($1, $2, $3, $4::jsonb)`,
      [usuarioId, sesion, evento, JSON.stringify(meta)]
    );

    return res.status(201).json({ ok: true });
  } catch (err) {
    console.error('❌ Event track error:', err);
    return res.status(500).json({ error: 'Error interno del servidor' });
  }
});

module.exports = router;
