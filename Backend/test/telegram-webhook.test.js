import test from 'node:test';
import assert from 'node:assert/strict';
import {
    extractTelegramMessage,
    isTelegramContactOwnedByUser,
    verifyTelegramSecret
} from '../src/services/telegram-webhook.utils.js';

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
