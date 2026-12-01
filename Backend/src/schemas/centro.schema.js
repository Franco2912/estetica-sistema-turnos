import Joi from 'joi';

export const crearCentroSchema = Joi.object({
  nombre: Joi.string().min(3).max(100).required().messages({
    'string.base': 'El nombre debe ser un texto.',
    'string.min': 'El nombre debe tener al menos 3 caracteres.',
    'string.max': 'El nombre no puede superar los 100 caracteres.',
    'any.required': 'El campo nombre es obligatorio.'
  }),
  slug: Joi.string().min(3).max(100).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/).required().messages({
    'string.base': 'El slug debe ser un texto.',
    'string.pattern.base': 'El slug solo puede contener letras minúsculas, números y guiones (ej: mi-barberia-1).',
    'any.required': 'El campo slug es obligatorio.'
  }),
  direccion: Joi.string().max(255).allow('', null),
  telefono: Joi.string().max(50).allow('', null),
  email: Joi.string().email().max(100).allow('', null).messages({
    'string.email': 'Debe ingresar un correo electrónico válido.'
  }),
  banner_url: Joi.string().uri().max(255).allow('', null).messages({
    'string.uri': 'El banner debe ser una URL válida.'
  }),
  tiempo_entre_turnos: Joi.number().integer().valid(0, 5, 10, 15, 20).optional()
});

export const actualizarCentroSchema = Joi.object({
  nombre: Joi.string().min(3).max(100),
  slug: Joi.string().min(3).max(100).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
  direccion: Joi.string().max(255).allow('', null),
  telefono: Joi.string().max(50).allow('', null),
  email: Joi.string().email().max(100).allow('', null),
  banner_url: Joi.string().uri().max(255).allow('', null),
  tiempo_entre_turnos: Joi.number().integer().valid(0, 5, 10, 15, 20),
  activo: Joi.boolean()
}).min(1).messages({
  'object.min': 'Debe enviar al menos un campo para actualizar el centro.'
});


export const actualizarConfiguracionCentroSchema = Joi.object({
  tiempo_entre_turnos: Joi.number()
    .integer()
    .valid(0, 5, 10, 15, 20)
    .optional()
    .messages({
      'number.base': 'El tiempo entre turnos debe ser un número.',
      'number.integer': 'El tiempo entre turnos debe ser un número entero.',
      'any.only': 'El tiempo entre turnos debe ser 0, 5, 10, 15 o 20 minutos.'
    }),

  titulo_pagina: Joi.string()
    .trim()
    .min(3)
    .max(150)
    .allow('', null)
    .optional()
    .messages({
      'string.base': 'El título de la página debe ser un texto.',
      'string.min': 'El título debe tener al menos 3 caracteres.',
      'string.max': 'El título no puede superar los 150 caracteres.'
    }),

  descripcion_pagina: Joi.string()
    .trim()
    .max(2000)
    .allow('', null)
    .optional()
    .messages({
      'string.base': 'La descripción debe ser un texto.',
      'string.max': 'La descripción no puede superar los 2000 caracteres.'
    })

}).min(1).messages({
  'object.min': 'Debe enviar al menos un campo para actualizar la configuración.'
});
