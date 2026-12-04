const express = require('express');
const rateLimit = require('express-rate-limit');
const router = express.Router();
const leadLimiter = rateLimit({ windowMs: 15 * 60 * 1000, max: 15, standardHeaders: true, legacyHeaders: false, message: { error: 'Demasiados intentos. Intenta más tarde.' } });
const { pool } = require('../config/database');
const { validatePilotLead } = require('../utils/validators');
const { notifyAdmin } = require('../utils/notify');

/**
 * @route   POST /api/v1/pilot/leads
 * @desc    Registrar interés en piloto/lista de espera (validación comercial)
 * @access  Public
 */
router.post('/leads', leadLimiter, async (req, res) => {
  try {
    const { error, value } = validatePilotLead(req.body);
    if (error) {
      return res.status(400).json({ error: error.details[0].message });
    }

    const {
      nombre, email, telefono, departamento, rol,
      interes, rango_precio, mensaje, consentimiento, fuente
    } = value;

    const result = await pool.query(
      `INSERT INTO pilot_leads
        (nombre, email, telefono, departamento, rol, interes, rango_precio, mensaje, consentimiento, fuente)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)
       RETURNING id, nombre, email, interes, creado_en`,
      [
        nombre,
        email.toLowerCase(),
        telefono || null,
        departamento || null,
        rol || null,
        interes || 'piloto',
        rango_precio || null,
        mensaje || null,
        consentimiento === true,
        fuente || null,
      ]
    );

    return res.status(201).json({
      message: 'Gracias por tu interés. Te contactaremos para el piloto.',
      lead: result.rows[0],
    });
  } catch (err) {
    console.error('❌ Pilot lead error:', err);
    return res.status(500).json({ error: 'Error interno del servidor' });
  }
});

module.exports = router;
