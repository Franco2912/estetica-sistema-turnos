const isValidBotToken = (token) => /^\d+:[A-Za-z0-9_-]+$/.test(token || '');
const isValidWebhookSecret = (secret) =>
    typeof secret === 'string' && /^[A-Za-z0-9_-]{1,256}$/.test(secret);

const validateBotConfig = ({ centroId, botToken, webhookSecret }) => {
    if (!Number.isSafeInteger(centroId) || centroId <= 0 ||
        !isValidBotToken(botToken) ||
        !isValidWebhookSecret(webhookSecret)) {
        throw new Error('Cada bot de TELEGRAM_BOTS requiere centroId, botToken y webhookSecret válidos.');
    }

    return { centroId, botToken, webhookSecret };
};

const getTelegramBotConfigs = () => {
    const rawBots = process.env.TELEGRAM_BOTS?.trim();
    if (rawBots) {
        let bots;
        try {
            bots = JSON.parse(rawBots);
        } catch {
            throw new Error('TELEGRAM_BOTS debe contener un arreglo JSON válido.');
        }
        if (!Array.isArray(bots) || bots.length === 0) {
            throw new Error('TELEGRAM_BOTS debe contener al menos un bot.');
        }

        const configs = bots.map(validateBotConfig);
        const centerIds = configs.map(({ centroId }) => centroId);
        if (new Set(centerIds).size !== centerIds.length) {
            throw new Error('TELEGRAM_BOTS no puede repetir centroId.');
        }
        const botTokens = configs.map(({ botToken }) => botToken);
        if (new Set(botTokens).size !== botTokens.length) {
            throw new Error('TELEGRAM_BOTS no puede repetir tokens de bot.');
        }
        return configs;
    }

    const { TELEGRAM_BOT_TOKEN: botToken, TELEGRAM_WEBHOOK_SECRET: webhookSecret } = process.env;
    const centroIdValue = process.env.TELEGRAM_CENTRO_ID;
    if (!botToken && !webhookSecret && !centroIdValue) return [];

    const centroId = Number(centroIdValue);
    return [validateBotConfig({ centroId, botToken, webhookSecret })];
};

export const getTelegramBotConfig = (centroIdValue) => {
    const configs = getTelegramBotConfigs();
    if (centroIdValue === undefined || centroIdValue === null || centroIdValue === '') {
        return configs.length === 1 ? configs[0] : null;
    }
    if (!/^\d+$/.test(String(centroIdValue))) return null;

    const centroId = Number(centroIdValue);
    return configs.find((config) => config.centroId === centroId) || null;
};
