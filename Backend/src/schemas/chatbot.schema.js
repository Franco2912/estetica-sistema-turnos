import Joi from 'joi';

const mensajeHistorialSchema = Joi.object({
    role: Joi.string().valid('user', 'assistant').required(),
    content: Joi.string().max(2000).required()
}).unknown(false);

export const enviarMensajeChatbotSchema = Joi.object({
    mensaje: Joi.string().trim().min(1).max(2000).required(),
    historial: Joi.array()
        .items(mensajeHistorialSchema)
        .max(20)
        .default([])
}).unknown(false);
