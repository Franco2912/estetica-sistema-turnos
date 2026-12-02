import Joi from 'joi';

export const crearServicioSchema = Joi.object({
    centro_id: Joi.number().integer().positive(),
    nombre: Joi.string().min(3).max(100).required().messages({
        'string.base': 'El nombre debe ser un texto.',
        'string.min': 'El nombre debe tener al menos 3 caracteres.',
        'string.max': 'El nombre no puede superar los 100 caracteres.',
        'any.required': 'El campo nombre es obligatorio.'
    }),
    descripcion: Joi.string().allow('', null),
    icono: Joi.string().valid('facial', 'manicure', 'massage', 'hair', 'services').allow('', null),
    precio: Joi.number().positive().precision(2).required().messages({
        'number.base': 'El precio debe ser un número.',
        'number.positive': 'El precio debe ser mayor a 0.',
        'any.required': 'El campo precio es obligatorio.'
    }),
    duracion_minutos: Joi.number().integer().positive().required().messages({
        'number.base': 'La duración debe ser un número.',
        'number.integer': 'La duración debe ser un entero expresado en minutos.',
        'number.positive': 'La duración debe ser mayor a 0.',
        'any.required': 'El campo duracion_minutos es obligatorio.'
    })
});

export const actualizarServicioSchema = Joi.object({
    nombre: Joi.string().min(3).max(100),
    descripcion: Joi.string().allow('', null),
    icono: Joi.string().valid('facial', 'manicure', 'massage', 'hair', 'services').allow('', null),
    precio: Joi.number().positive().precision(2),
    duracion_minutos: Joi.number().integer().positive(),
    activo: Joi.boolean()
}).min(1).messages({
    'object.min': 'Debe enviar al menos un campo para actualizar.'
});