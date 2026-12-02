import { Centro } from '../db/models/centro.js';
import { handleTelegramUpdate } from '../services/telegram.service.js';
import { getTelegramBotConfig } from '../services/telegram-config.utils.js';
import { verifyTelegramSecret } from '../services/telegram-webhook.utils.js';

export const recibirWebhookTelegram = async (req, res) => {
    if (!req.body || typeof req.body !== 'object' || Array.isArray(req.body)) {
        return res.status(400).json({ error: 'Se esperaba una actualización JSON válida de Telegram.' });
    }

    let config;
    try {
        config = getTelegramBotConfig(req.params.centroId);
    } catch (error) {
        console.error('[Telegram] Configuración de bots inválida:', error.message);
        return res.status(503).json({ error: 'La configuración del webhook de Telegram no es válida.' });
    }
    if (!config) {
        return res.status(req.params.centroId ? 404 : 503).json({
            error: 'El webhook de Telegram no está configurado para este centro.'
        });
    }

    const providedSecret = req.get('x-telegram-bot-api-secret-token');
    if (!verifyTelegramSecret(config.webhookSecret, providedSecret)) {
        return res.status(403).json({ error: 'Token secreto del webhook de Telegram inválido.' });
    }

    const centro = await Centro.findByPk(config.centroId, {
        attributes: ['id', 'nombre', 'activo']
    });
    if (!centro || !centro.activo) {
        return res.status(404).json({ error: 'El centro del webhook no existe o está inactivo.' });
    }

    await handleTelegramUpdate(req.body, {
        ...config,
        centroNombre: centro.nombre
    });
    return res.sendStatus(200);
};
