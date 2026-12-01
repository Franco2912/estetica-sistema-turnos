import { Router } from 'express';
import { completarRegistroTelegram } from '../controllers/telegram-registration.controller.js';
import { validarSchema } from '../middlewares/validarSchema.js';
import { completarRegistroTelegramSchema } from '../schemas/telegram-registration.schema.js';

const router = Router();

router.post('/complete', validarSchema(completarRegistroTelegramSchema), completarRegistroTelegram);

export default router;
