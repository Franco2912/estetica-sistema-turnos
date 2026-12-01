import Joi from 'joi';
import { telefonoInternacionalSchema } from './telefono.schema.js';

export const crearUsuarioSchema = Joi.object({
    nombre: Joi.string().min(3).max(100).required().messages({
        'any.required': 'El nombre es obligatorio.',
        'string.empty': 'El nombre no puede estar vacío.',
        'string.min': 'El nombre debe tener al menos 3 caracteres.'
    }),
    email: Joi.string().email().max(120).required().messages({
        'string.email': 'Debe proporcionar un correo electrónico válido.',
        'any.required': 'El correo electrónico es obligatorio.'
    }),
    password: Joi.string().min(6).max(255).required().messages({
        'string.min': 'La contraseña debe tener al menos 6 caracteres.',
        'any.required': 'La contraseña es obligatoria.'
    }),
    telefono: telefonoInternacionalSchema.required().messages({
        'any.required': 'El teléfono es obligatorio.'
    }),
    rol: Joi.string().valid('SUPERADMIN', 'ADMIN_CENTRO', 'CLIENTE').default('CLIENTE')
});

export const actualizarUsuarioSchema = Joi.object({
    nombre: Joi.string().min(3).max(100),
    email: Joi.string().email().max(120),
    password: Joi.string().min(6).max(255),
    telefono: telefonoInternacionalSchema,
    activo: Joi.boolean(),
    rol: Joi.forbidden()
}).min(1).messages({
    'object.min': 'Debe enviar al menos un campo para actualizar el usuario.'
});
