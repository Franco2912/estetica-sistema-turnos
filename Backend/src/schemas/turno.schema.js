import Joi from 'joi';

export const crearTurnoSchema = Joi.object({
    cliente_id: Joi.number().integer().positive().messages({
        'number.base': 'El ID del cliente debe ser un número entero.'
    }),

    servicio_id: Joi.number().integer().positive().required().messages({
        'any.required': 'El ID del servicio es obligatorio.',
        'number.base': 'El ID del servicio debe ser un número entero.'
    }),

    profesional_id: Joi.number().integer().positive().required().messages({
        'any.required': 'El ID del profesional es obligatorio.',
        'number.base': 'El ID del profesional debe ser un número entero.'
    }),

    fecha_hora_inicio: Joi.date().iso().required().messages({
        'any.required': 'La fecha y hora de inicio son obligatorias.',
        'date.base': 'Debe proporcionar una fecha de inicio válida.'
    })
});

export const reprogramarTurnoSchema = Joi.object({
    fecha_hora_inicio: Joi.date().iso().greater('now').required().messages({
        'any.required': 'La nueva fecha y hora de inicio son obligatorias.',
        'date.base': 'Debe proporcionar una fecha de inicio válida.',
        'date.greater': 'La nueva fecha y hora deben ser futuras.'
    })
}).unknown(false);

export const editarTurnoSchema = Joi.object({
    cliente_id: Joi.number().integer().positive().required(),
    servicio_id: Joi.number().integer().positive().required(),
    profesional_id: Joi.number().integer().positive().required(),
    fecha_hora_inicio: Joi.date().iso().greater('now').required()
}).unknown(false);
