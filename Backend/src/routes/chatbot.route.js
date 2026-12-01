import { Router } from 'express';
import { enviarMensajeChatbot } from '../controllers/chatbot.controller.js';
import { verificarToken } from '../middlewares/auth.middleware.js';
import { extraerCentroId } from '../middlewares/negocio.middleware.js';
import { validarSchema } from '../middlewares/validarSchema.js';
import { enviarMensajeChatbotSchema } from '../schemas/chatbot.schema.js';

const router = Router();

// Endpoint del chat acoplado a la seguridad y multi-tenant de tu app
router.post(
    '/',
    verificarToken,
    extraerCentroId,
    validarSchema(enviarMensajeChatbotSchema),
    enviarMensajeChatbot
);

export default router;