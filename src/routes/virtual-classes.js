const express = require('express');
const rateLimit = require('express-rate-limit');
const router = express.Router();
const vcLimiter = rateLimit({ windowMs: 15 * 60 * 1000, max: 20, standardHeaders: true, legacyHeaders: false, message: { error: 'Demasiados intentos. Intenta más tarde.' } });
const { pool } = require('../config/database');
const { validateVirtualClassRegistration } = require('../utils/validators');
const { authenticate, authorize } = require('../middleware/auth');

/**
 * @route   GET /api/v1/virtual-classes
 * @desc    Listar clases virtuales próximas (público)
 * @access  Public
 */
router.get('/', async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT id, titulo, descripcion, fecha_inicio, duracion_minutos, enlace, plataforma, cupo,
              (SELECT COUNT(*)::int FROM virtual_class_registrations r WHERE r.clase_id = c.id) AS inscritos
       FROM virtual_classes c
       WHERE activo = TRUE AND fecha_inicio >= NOW() - INTERVAL '2 hours'
       ORDER BY fecha_inicio ASC
       LIMIT 20`
    );
    return res.json({ classes: result.rows });
  } catch (err) {
    console.error('Virtual classes list error:', err);
    return res.status(500).json({ error: 'Error interno del servidor' });
  }
});

/**
 * @route   POST /api/v1/virtual-classes/:id/register
 * @desc    Inscribirse a clase virtual semanal
 * @access  Public
 */
router.post('/:id/register', vcLimiter, async (req, res) => {
  try {
    const { error, value } = validateVirtualClassRegistration(req.body);
    if (error) return res.status(400).json({ error: error.details[0].message });

    const classId = Number(req.params.id);
    if (!Number.isInteger(classId) || classId <= 0) {
      return res.status(400).json({ error: 'Clase inválida' });
    }

    const cls = await pool.query(
      `SELECT id, titulo, fecha_inicio, cupo, activo,
              (SELECT COUNT(*)::int FROM virtual_class_registrations r WHERE r.clase_id = virtual_classes.id) AS inscritos
       FROM virtual_classes WHERE id = $1`,
      [classId]
    );
    if (!cls.rows[0] || !cls.rows[0].activo) {
      return res.status(404).json({ error: 'Clase no disponible' });
    }
    const c = cls.rows[0];
    if (c.cupo && c.inscritos >= c.cupo) {
      return res.status(409).json({ error: 'No hay cupos disponibles para esta clase' });
    }

    const result = await pool.query(
      `INSERT INTO virtual_class_registrations (clase_id, usuario_id, nombre, email, telefono)
       VALUES ($1,$2,$3,$4,$5)
       ON CONFLICT (clase_id, email) DO UPDATE SET nombre = EXCLUDED.nombre, telefono = EXCLUDED.telefono
       RETURNING id, clase_id, nombre, email, creado_en`,
      [classId, req.user?.id || null, value.nombre, value.email.toLowerCase(), value.telefono || null]
    );

    return res.status(201).json({
      message: 'Inscripción a la clase virtual registrada. Te enviaremos el enlace por correo/WhatsApp.',
      registration: result.rows[0],
      class: { id: c.id, titulo: c.titulo, fecha_inicio: c.fecha_inicio },
    });
  } catch (err) {
    console.error('Virtual class register error:', err);
    return res.status(500).json({ error: 'Error interno del servidor' });
  }
});

/**
 * @route   POST /api/v1/virtual-classes/interest
 * @desc    Registrar interés en clase virtual semanal (sin clase específica)
 * @access  Public
 */
router.post('/interest', vcLimiter, async (req, res) => {
  try {
    const { error, value } = validateVirtualClassRegistration(req.body);
    if (error) return res.status(400).json({ error: error.details[0].message });
    // Guarda como lead con interes clase_virtual
    await pool.query(
      `INSERT INTO pilot_leads (nombre, email, telefono, interes, consentimiento, fuente, mensaje)
       VALUES ($1,$2,$3,'clase_virtual',true,'clase_virtual_semanal',$4)`,
      [value.nombre, value.email.toLowerCase(), value.telefono || null, 'Interés en clase virtual semanal']
    );
    return res.status(201).json({ message: 'Interés registrado. Te avisaremos de la próxima clase virtual semanal.' });
  } catch (err) {
    console.error('Virtual class interest error:', err);
    return res.status(500).json({ error: 'Error interno del servidor' });
  }
});

/**
 * @route   POST /api/v1/virtual-classes
 * @desc    Crear clase virtual (admin)
 * @access  Admin
 */
router.post('/', authenticate, authorize('admin'), async (req, res) => {
  try {
    const { titulo, descripcion, fecha_inicio, duracion_minutos, enlace, plataforma, cupo, activo } = req.body || {};
    if (!titulo || !fecha_inicio) return res.status(400).json({ error: 'titulo y fecha_inicio son requeridos' });
    const result = await pool.query(
      `INSERT INTO virtual_classes (titulo, descripcion, fecha_inicio, duracion_minutos, enlace, plataforma, cupo, activo)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8)
       RETURNING *`,
      [String(titulo).trim(), descripcion || null, fecha_inicio, Number(duracion_minutos) || 60, enlace || null, plataforma || 'meet', cupo ? Number(cupo) : null, activo !== false]
    );
    return res.status(201).json({ class: result.rows[0] });
  } catch (err) {
    console.error('Virtual class create error:', err);
    return res.status(500).json({ error: 'Error interno del servidor' });
  }
});

module.exports = router;
