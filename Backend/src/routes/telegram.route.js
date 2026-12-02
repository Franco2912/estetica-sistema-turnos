import { Router } from 'express';
import express from 'express';
import { recibirWebhookTelegram } from '../controllers/telegram.controller.js';

const router = Router();

router.post('/', express.json({ limit: '64kb' }), recibirWebhookTelegram);
router.post('/:centroId', express.json({ limit: '64kb' }), recibirWebhookTelegram);

export default router;
