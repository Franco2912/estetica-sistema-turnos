import Joi from 'joi';

export const crearProfesionalSchema = Joi.object({
    nombre: Joi.string().min(2).max(100).required().messages({
        'string.empty': 'El nombre es obligatorio',
        'string.min': 'El nombre debe tener al menos 2 caracteres'
    }),
    apellido: Joi.string().min(2).max(100).required().messages({
        'string.empty': 'El apellido es obligatorio',
        'string.min': 'El apellido debe tener al menos 2 caracteres'
    }),
    email: Joi.string().email().required().messages({
        'string.email': 'Debe ingresar un email válido',
        'string.empty': 'El email es obligatorio'
    }),
    email: Joi.string().email().max(120).required().messages({
        'string.email': 'Debe proporcionar un correo electrónico válido.',
        'any.required': 'El correo electrónico es obligatorio.'
    }),
    telefono: Joi.string().allow('', null),
    especialidad: Joi.string().allow('', null),
    estado: Joi.boolean().default(true),
    servicios: Joi.array().items(Joi.number().integer().positive()).optional().messages({
        'array.base': 'Servicios debe ser un arreglo de IDs'
    })
    });

    export const actualizarProfesionalSchema = Joi.object({
    nombre: Joi.string().min(2).max(100),
    apellido: Joi.string().min(2).max(100),
    email: Joi.string().email(),
    telefono: Joi.string().allow('', null),
    especialidad: Joi.string().allow('', null),
    estado: Joi.boolean(),
    servicios: Joi.array().items(Joi.number().integer().positive())
}).min(1); // Exige enviar al menos un campo para actualizar