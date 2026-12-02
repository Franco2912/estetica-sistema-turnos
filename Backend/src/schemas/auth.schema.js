import Joi from 'joi';
import { telefonoInternacionalSchema } from './telefono.schema.js';

// Schema para Registro de Usuario
export const registroSchema = Joi.object({
  nombre: Joi.string().min(3).max(100).required().messages({
    'string.base': 'El nombre debe ser un texto.',
    'string.empty': 'El nombre no puede estar vacío.',
    'string.min': 'El nombre debe tener al menos 3 caracteres.',
    'string.max': 'El nombre no puede superar los 100 caracteres.',
    'any.required': 'El campo nombre es obligatorio.'
  }),
  email: Joi.string().email().max(120).required().messages({
    'string.base': 'El correo electrónico debe ser un texto.',
    'string.email': 'Debe proporcionar un correo electrónico válido.',
    'string.empty': 'El correo electrónico no puede estar vacío.',
    'any.required': 'El campo email es obligatorio.'
  }),
  password: Joi.string().min(6).max(50).required().messages({
    'string.base': 'La contraseña debe ser un texto.',
    'string.empty': 'La contraseña no puede estar vacía.',
    'string.min': 'La contraseña debe tener al menos 6 caracteres.',
    'string.max': 'La contraseña no puede superar los 50 caracteres.',
    'any.required': 'El campo password es obligatorio.'
  }),
  telefono: telefonoInternacionalSchema.optional(),
  rol: Joi.string().valid('ADMIN_CENTRO').optional().messages({
    'any.only': 'Rol no permitido.'
  })
});

// Schema para registro público de clientes
export const registroClienteSchema = registroSchema
  .fork(['rol'], (schema) => schema.forbidden())
  .fork(['telefono'], (schema) => schema.required().messages({
    'any.required': 'El teléfono con código de país y código de área es obligatorio.'
  }));

export const actualizarPerfilClienteSchema = Joi.object({
  nombre: Joi.string().trim().min(3).max(100).required().messages({
    'string.empty': 'El nombre no puede estar vacío.',
    'string.min': 'El nombre debe tener al menos 3 caracteres.',
    'string.max': 'El nombre no puede superar los 100 caracteres.',
    'any.required': 'El nombre es obligatorio.'
  }),
  email: Joi.string().trim().lowercase().email().max(120).required().messages({
    'string.email': 'Debe proporcionar un correo electrónico válido.',
    'any.required': 'El correo electrónico es obligatorio.'
  }),
  telefono: telefonoInternacionalSchema.required().messages({
    'any.required': 'El teléfono con código de país y código de área es obligatorio.'
  })
});

// Schema para Login
export const loginSchema = Joi.object({
  email: Joi.string().email().required().messages({
    'string.email': 'Debe ingresar un correo electrónico válido.',
    'string.empty': 'El correo electrónico es obligatorio.',
    'any.required': 'El campo email es obligatorio.'
  }),
  password: Joi.string().required().messages({
    'string.empty': 'La contraseña es obligatoria.',
    'any.required': 'El campo password es obligatorio.'
  })
});