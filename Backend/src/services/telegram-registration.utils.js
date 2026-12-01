import { createHash } from 'node:crypto';

export const hashTelegramRegistrationToken = (token) =>
    createHash('sha256').update(token).digest('hex');

export const buildTelegramRegistrationUrl = (baseUrl, token) => {
    if (!/^[a-f0-9]{64}$/i.test(token)) {
        throw new Error('El token de registro de Telegram no es válido.');
    }

    let registrationUrl;
    try {
        registrationUrl = new URL(baseUrl);
    } catch {
        throw new Error('TELEGRAM_REGISTRATION_URL debe ser una URL válida.');
    }

    if (
        registrationUrl.protocol !== 'https:' ||
        ['localhost', '127.0.0.1'].includes(registrationUrl.hostname) ||
        registrationUrl.username ||
        registrationUrl.password
    ) {
        throw new Error('TELEGRAM_REGISTRATION_URL debe ser una URL HTTPS pública accesible desde Telegram.');
    }

    registrationUrl.hash = new URLSearchParams({ token }).toString();
    return registrationUrl.toString();
};
