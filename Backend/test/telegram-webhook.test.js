import test from 'node:test';
import assert from 'node:assert/strict';
import {
    extractTelegramMessage,
    isTelegramContactOwnedByUser,
    verifyTelegramSecret
} from '../src/services/telegram-webhook.utils.js';
import { getTelegramBotConfig } from '../src/services/telegram-config.utils.js';

test('resuelve las credenciales del webhook por centro', (t) => {
    const configKeys = [
        'TELEGRAM_BOTS',
        'TELEGRAM_BOT_TOKEN',
        'TELEGRAM_WEBHOOK_SECRET',
        'TELEGRAM_CENTRO_ID'
    ];
    const previousConfig = Object.fromEntries(
        configKeys.map((key) => [key, process.env[key]])
    );
    process.env.TELEGRAM_BOTS = JSON.stringify([
        { centroId: 1, botToken: '12345:first_bot', webhookSecret: 'secret_one' },
        { centroId: 2, botToken: '67890:second_bot', webhookSecret: 'secret_two' }
    ]);
    delete process.env.TELEGRAM_BOT_TOKEN;
    delete process.env.TELEGRAM_WEBHOOK_SECRET;
    delete process.env.TELEGRAM_CENTRO_ID;
    t.after(() => {
        for (const key of configKeys) {
            if (previousConfig[key] === undefined) {
                delete process.env[key];
            } else {
                process.env[key] = previousConfig[key];
            }
        }
    });

    assert.deepEqual(getTelegramBotConfig('2'), {
        centroId: 2,
        botToken: '67890:second_bot',
        webhookSecret: 'secret_two'
    });
    assert.equal(getTelegramBotConfig('3'), null);
    assert.equal(getTelegramBotConfig(), null);

    process.env.TELEGRAM_BOTS = JSON.stringify([
        { centroId: 1, botToken: '12345:first_bot', webhookSecret: 'secret_one' },
        { centroId: 1, botToken: '67890:second_bot', webhookSecret: 'secret_two' }
    ]);
    assert.throws(() => getTelegramBotConfig('1'), /no puede repetir centroId/);

    process.env.TELEGRAM_BOTS = '';
    process.env.TELEGRAM_BOT_TOKEN = '12345:legacy_bot';
    process.env.TELEGRAM_WEBHOOK_SECRET = 'legacy_secret';
    process.env.TELEGRAM_CENTRO_ID = '3';
    assert.deepEqual(getTelegramBotConfig(), {
        centroId: 3,
        botToken: '12345:legacy_bot',
        webhookSecret: 'legacy_secret'
    });
});

test('compara de forma segura el secreto del webhook', () => {
    assert.equal(verifyTelegramSecret('secret-123', 'secret-123'), true);
    assert.equal(verifyTelegramSecret('secret-123', 'other'), false);
    assert.equal(verifyTelegramSecret('secret', undefined), false);
});

test('extrae mensajes de texto y contactos de chats privados', () => {
    assert.deepEqual(
        extractTelegramMessage({
            update_id: 123,
            message: {
                from: { id: 456 },
                chat: { id: 456, type: 'private' },
                text: 'Hola'
            }
        }),
        {
            updateId: '123',
            userId: '456',
            chatId: '456',
            type: 'text',
            text: 'Hola'
        }
    );

    assert.deepEqual(
        extractTelegramMessage({
            update_id: 124,
            message: {
                from: { id: 456 },
                chat: { id: 456, type: 'private' },
                contact: { phone_number: '+5491100000000', user_id: 456 }
            }
        }),
        {
            updateId: '124',
            userId: '456',
            chatId: '456',
            type: 'contact',
            phone: '+5491100000000',
            contactUserId: '456'
        }
    );
});

test('solo acepta contactos compartidos por el propio usuario', () => {
    assert.equal(isTelegramContactOwnedByUser('456', '456'), true);
    assert.equal(isTelegramContactOwnedByUser('456', '789'), false);
    assert.equal(isTelegramContactOwnedByUser('456', null), false);
});

test('ignora actualizaciones sin mensaje privado de un usuario', () => {
    assert.equal(extractTelegramMessage({ update_id: 1 }), null);
    assert.equal(extractTelegramMessage({
        update_id: 2,
        message: { from: { id: 456 }, chat: { id: -100, type: 'group' }, text: 'Hola' }
    }), null);
    assert.equal(extractTelegramMessage({
        update_id: 3,
        message: { from: { id: 456, is_bot: true }, chat: { id: 456, type: 'private' }, text: 'Hola' }
    }), null);
    assert.equal(extractTelegramMessage({
        update_id: 4,
        message: { from: { id: 456 }, chat: { id: 789, type: 'private' }, text: 'Hola' }
    }), null);
});
