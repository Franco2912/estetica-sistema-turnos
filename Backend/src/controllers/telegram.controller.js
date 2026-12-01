import { handleTelegramUpdate } from '../services/telegram.service.js';
import { verifyTelegramSecret } from '../services/telegram-webhook.utils.js';

export const recibirWebhookTelegram = async (req, res) => {
    const secret = process.env.TELEGRAM_WEBHOOK_SECRET;
    if (!process.env.TELEGRAM_BOT_TOKEN || !secret || !process.env.TELEGRAM_CENTRO_ID) {
        return res.status(503).json({ error: 'El webhook de Telegram no está configurado.' });
    }

    if (!req.body || typeof req.body !== 'object' || Array.isArray(req.body)) {
        return res.status(400).json({ error: 'Se esperaba una actualización JSON válida de Telegram.' });
    }

    const providedSecret = req.get('x-telegram-bot-api-secret-token');
    if (!verifyTelegramSecret(secret, providedSecret)) {
        return res.status(403).json({ error: 'Token secreto del webhook de Telegram inválido.' });
    }

    await handleTelegramUpdate(req.body);
    return res.sendStatus(200);
};
