import { timingSafeEqual } from 'node:crypto';

export const verifyTelegramSecret = (expected, provided) => {
    if (typeof expected !== 'string' || typeof provided !== 'string') return false;

    const expectedBuffer = Buffer.from(expected);
    const providedBuffer = Buffer.from(provided);
    return expectedBuffer.length === providedBuffer.length &&
        timingSafeEqual(expectedBuffer, providedBuffer);
};

export const isTelegramContactOwnedByUser = (userId, contactUserId) =>
    typeof userId === 'string' &&
    typeof contactUserId === 'string' &&
    userId === contactUserId;

export const extractTelegramMessage = (update) => {
    if (!update || !Number.isSafeInteger(update.update_id)) return null;

    const message = update.message;
    if (!message || message.chat?.type !== 'private' ||
        !Number.isSafeInteger(message.from?.id) || message.from.id <= 0 ||
        message.chat.id !== message.from.id) {
        return null;
    }

    const userId = String(message.from.id);
    const chatId = userId;
    if (message.from.is_bot) return null;

    if (message.contact) {
        return {
            updateId: String(update.update_id),
            userId,
            chatId,
            type: 'contact',
            phone: message.contact.phone_number,
            contactUserId: Number.isSafeInteger(message.contact.user_id)
                ? String(message.contact.user_id)
                : null
        };
    }

    return {
        updateId: String(update.update_id),
        userId,
        chatId,
        type: typeof message.text === 'string' ? 'text' : 'unsupported',
        text: typeof message.text === 'string' ? message.text : ''
    };
};
