import Joi from 'joi';

// Regex para validar formato HH:mm o HH:mm:ss
const horaRegex = /^([01]\d|2[0-3]):([0-5]\d)(:([0-5]\d))?$/;

export const crearDisponibilidadSchema = Joi.object({
  profesional_id: Joi.number().integer().positive().required().messages({
    'number.base': 'El profesional_id debe ser un número entero.',
    'any.required': 'El campo profesional_id es obligatorio.'
  }),
  dia_semana: Joi.string().valid('LUNES', 'MARTES', 'MIERCOLES', 'JUEVES', 'VIERNES', 'SABADO', 'DOMINGO').required().messages({
    'any.only': 'El día de la semana debe ser LUNES, MARTES, MIERCOLES, JUEVES, VIERNES, SABADO o DOMINGO.',
    'any.required': 'El campo dia_semana es obligatorio.'
  }),
  hora_inicio: Joi.string().regex(horaRegex).required().messages({
    'string.pattern.base': 'La hora_inicio debe tener el formato HH:mm (ej: 09:00).',
    'any.required': 'El campo hora_inicio es obligatorio.'
  }),
  hora_fin: Joi.string().regex(horaRegex).required().messages({
    'string.pattern.base': 'La hora_fin debe tener el formato HH:mm (ej: 13:00).',
    'any.required': 'El campo hora_fin es obligatorio.'
  })
});

export const actualizarDisponibilidadSchema = Joi.object({
  dia_semana: Joi.string().valid('LUNES', 'MARTES', 'MIERCOLES', 'JUEVES', 'VIERNES', 'SABADO', 'DOMINGO'),
  hora_inicio: Joi.string().regex(horaRegex),
  hora_fin: Joi.string().regex(horaRegex)
}).min(1).messages({
  'object.min': 'Debe enviar al menos un campo para actualizar la franja horaria.'
});