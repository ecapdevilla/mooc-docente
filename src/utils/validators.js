const Joi = require('joi');

const registerSchema = Joi.object({
  nombre: Joi.string()
    .min(3)
    .max(255)
    .required(),

  email: Joi.string()
    .email()
    .required(),

  telefono: Joi.string()
    .pattern(/^\+?[\d\s-]{10,}$/)
    .optional(),

  departamento: Joi.string()
    .max(100)
    .optional(),

  password: Joi.string()
    .min(8)
    .required(),
});

const loginSchema = Joi.object({
  email: Joi.string()
    .email()
    .required(),

  password: Joi.string()
    .required(),
});

const progressSchema = Joi.object({
  completada: Joi.boolean(),
  // `puntaje` no forma parte del contrato: el backend lo deriva de las
  // respuestas verificadas del cuestionario. Si el cliente lo envía, se
  // descarta por `stripUnknown` y nunca llega a la consulta.
});

const pilotLeadSchema = Joi.object({
  nombre: Joi.string().trim().min(3).max(255).required(),
  email: Joi.string().trim().email().max(255).required(),
  telefono: Joi.string().trim().pattern(/^\+?[\d\s-]{7,20}$/).allow('', null).optional(),
  departamento: Joi.string().trim().max(100).allow('', null).optional(),
  rol: Joi.string().trim().max(100).allow('', null).optional(),
  interes: Joi.string().valid('piloto', 'premium', 'institucional', 'info').default('piloto'),
  rango_precio: Joi.string().trim().max(50).allow('', null).optional(),
  mensaje: Joi.string().trim().max(1000).allow('', null).optional(),
  consentimiento: Joi.boolean().valid(true).required(),
  fuente: Joi.string().trim().max(100).allow('', null).optional(),
});

/**
 * Validar registro de usuario
 */
const validateRegister = (data) => {
  return registerSchema.validate(data, {
    abortEarly: false,
    stripUnknown: true,
  });
};

/**
 * Validar inicio de sesión
 */
const validateLogin = (data) => {
  return loginSchema.validate(data, {
    abortEarly: false,
    stripUnknown: true,
  });
};

/**
 * Validar actualización de progreso
 */
const validateProgress = (data) => {
  return progressSchema.validate(data, {
    abortEarly: false,
    stripUnknown: true,
  });
};

const orderSchema = Joi.object({
  nombre: Joi.string().trim().min(3).max(255).required(),
  email: Joi.string().trim().email().max(255).required(),
  telefono: Joi.string().trim().pattern(/^\+?[\d\s-]{7,20}$/).allow('', null).optional(),
  plan: Joi.string().valid('diciembre_completo', 'premium', 'institucional').default('diciembre_completo'),
  metodo_pago: Joi.string().valid('wompi', 'nequi', 'transferencia', 'manual').allow('', null).optional(),
  mensaje: Joi.string().trim().max(1000).allow('', null).optional(),
});

const virtualClassRegistrationSchema = Joi.object({
  nombre: Joi.string().trim().min(3).max(255).required(),
  email: Joi.string().trim().email().max(255).required(),
  telefono: Joi.string().trim().pattern(/^\+?[\d\s-]{7,20}$/).allow('', null).optional(),
});

/**
 * Validar lead de piloto/lista de espera
 */
const validatePilotLead = (data) => {
  return pilotLeadSchema.validate(data, {
    abortEarly: false,
    stripUnknown: true,
  });
};

const validateOrder = (data) => {
  return orderSchema.validate(data, { abortEarly: false, stripUnknown: true });
};

const validateVirtualClassRegistration = (data) => {
  return virtualClassRegistrationSchema.validate(data, { abortEarly: false, stripUnknown: true });
};

module.exports = {
  validateRegister,
  validateLogin,
  validateProgress,
  validatePilotLead,
  validateOrder,
  validateVirtualClassRegistration,
};