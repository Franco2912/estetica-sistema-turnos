import Joi from 'joi';

export const completarRegistroTelegramSchema = Joi.object({
    token: Joi.string().pattern(/^[a-f0-9]{64}$/i).required(),
    password: Joi.string().min(6).max(50).required()
});
