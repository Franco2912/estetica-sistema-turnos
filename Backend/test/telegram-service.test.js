import assert from 'node:assert/strict';
import test from 'node:test';
import { TelegramConversation } from '../src/db/models/telegramConversation.js';
import { TelegramInboundMessage } from '../src/db/models/telegramInboundMessage.js';
import { Usuario } from '../src/db/models/usuario.js';
import DisponibilidadRepository from '../src/repositories/disponibilidad.repository.js';
import ProfesionalRepository from '../src/repositories/profesional.repository.js';
import ServicioRepository from '../src/repositories/servicio.repository.js';
import { handleTelegramUpdate } from '../src/services/telegram.service.js';

const telegramConfig = {
    centroId: 2,
    botToken: '12345:test_token',
    webhookSecret: 'test_secret',
    centroNombre: 'Centro Test'
};

test('el comando /start saluda sin pedir datos a una cuenta ya vinculada', async (t) => {
    const configKeys = [
        'TELEGRAM_BOT_TOKEN',
        'TELEGRAM_WEBHOOK_SECRET',
        'TELEGRAM_CENTRO_ID'
    ];
    const previousConfig = Object.fromEntries(
        configKeys.map((key) => [key, process.env[key]])
    );
    process.env.TELEGRAM_BOT_TOKEN = '12345:test_token';
    process.env.TELEGRAM_WEBHOOK_SECRET = 'test_secret';
    process.env.TELEGRAM_CENTRO_ID = '2';
    t.after(() => {
        for (const key of configKeys) {
            if (previousConfig[key] === undefined) {
                delete process.env[key];
            } else {
                process.env[key] = previousConfig[key];
            }
        }
    });

    const conversation = {
        cliente_id: 9,
        historial: [],
        save: async () => {}
    };
    t.mock.method(TelegramConversation, 'findOrCreate', async () => [conversation]);
    t.mock.method(Usuario, 'findOne', async () => ({
        id: 9,
        centro_id: 2,
        nombre: 'Franco',
        email: 'franco@example.com',
        rol: 'CLIENTE',
        activo: true
    }));

    let inboundUpdates = 0;
    let inboundUpdateId;
    t.mock.method(TelegramInboundMessage, 'create', async (values) => {
        inboundUpdateId = values.update_id;
        return {
            update: async () => {
                inboundUpdates++;
            }
        };
    });

    const sentMessages = [];
    t.mock.method(globalThis, 'fetch', async (_url, options) => {
        sentMessages.push(JSON.parse(options.body));
        return { ok: true, json: async () => ({ ok: true }) };
    });

    await handleTelegramUpdate({
        update_id: 456,
        message: {
            from: { id: 123 },
            chat: { id: 123, type: 'private' },
            text: '/start'
        }
    }, telegramConfig);

    assert.equal(inboundUpdates, 2);
    assert.equal(inboundUpdateId, '2:456');
    assert.equal(sentMessages.length, 1);
    assert.match(sentMessages[0].text, /^📍 Centro Test\n\n/);
    assert.match(sentMessages[0].text, /¡Hola, Franco!/);
    assert.match(sentMessages[0].text, /Tu cuenta ya está vinculada/);
    assert.doesNotMatch(sentMessages[0].text, /proporcionar el servicio y el profesional/i);
});

test('Telegram responde con profesionales reales sin inferir un servicio del asistente', async (t) => {
    const configKeys = [
        'TELEGRAM_BOT_TOKEN',
        'TELEGRAM_WEBHOOK_SECRET',
        'TELEGRAM_CENTRO_ID'
    ];
    const previousConfig = Object.fromEntries(
        configKeys.map((key) => [key, process.env[key]])
    );
    process.env.TELEGRAM_BOT_TOKEN = '12345:test_token';
    process.env.TELEGRAM_WEBHOOK_SECRET = 'test_secret';
    process.env.TELEGRAM_CENTRO_ID = '2';
    t.after(() => {
        for (const key of configKeys) {
            if (previousConfig[key] === undefined) {
                delete process.env[key];
            } else {
                process.env[key] = previousConfig[key];
            }
        }
    });

    const conversation = {
        cliente_id: 9,
        historial: [{
            role: 'assistant',
            content: 'Servicios disponibles: Masaje Feliz y Depilación Íntima.'
        }],
        ultimo_mensaje_en: new Date(),
        save: async () => {}
    };
    t.mock.method(TelegramConversation, 'findOrCreate', async () => [conversation]);
    t.mock.method(Usuario, 'findOne', async () => ({
        id: 9,
        centro_id: 2,
        nombre: 'Franco',
        email: 'franco@example.com',
        rol: 'CLIENTE',
        activo: true
    }));
    t.mock.method(TelegramInboundMessage, 'create', async () => ({
        update: async () => {}
    }));
    t.mock.method(ServicioRepository, 'obtenerTodosPorCentro', async () => [{
        id: 8,
        nombre: 'Depilación Íntima',
        activo: true,
        precio: 95000,
        duracion_minutos: 60
    }]);
    t.mock.method(ProfesionalRepository, 'obtenerTodosPorCentro', async () => [{
        id: 3,
        nombre: 'Carla',
        apellido: 'Giménez',
        especialidad: 'Estética integral',
        activo: true,
        servicios: [{ id: 8, nombre: 'Depilación Íntima', activo: true }]
    }]);
    t.mock.method(DisponibilidadRepository, 'obtenerPorProfesional', async () => []);

    const sentMessages = [];
    t.mock.method(globalThis, 'fetch', async (_url, options) => {
        sentMessages.push(JSON.parse(options.body));
        return { ok: true, json: async () => ({ ok: true }) };
    });

    await handleTelegramUpdate({
        update_id: 457,
        message: {
            from: { id: 123 },
            chat: { id: 123, type: 'private' },
            text: '¿Qué profesionales tiene disponibles?'
        }
    }, telegramConfig);

    assert.equal(sentMessages.length, 1);
    assert.match(sentMessages[0].text, /^📍 Centro Test\n\nProfesionales activos:/);
    assert.match(sentMessages[0].text, /Carla Giménez/);
    assert.doesNotMatch(sentMessages[0].text, /Profesionales activos para Masaje Feliz/);
});

test('el reintento de un registro actualiza el enlace local pendiente', async (t) => {
    const configKeys = [
        'TELEGRAM_BOT_TOKEN',
        'TELEGRAM_WEBHOOK_SECRET',
        'TELEGRAM_CENTRO_ID',
        'TELEGRAM_REGISTRATION_URL'
    ];
    const previousConfig = Object.fromEntries(
        configKeys.map((key) => [key, process.env[key]])
    );
    process.env.TELEGRAM_BOT_TOKEN = '12345:test_token';
    process.env.TELEGRAM_WEBHOOK_SECRET = 'test_secret';
    process.env.TELEGRAM_CENTRO_ID = '2';
    process.env.TELEGRAM_REGISTRATION_URL = 'https://frontend.example/registro-telegram';
    t.after(() => {
        for (const key of configKeys) {
            if (previousConfig[key] === undefined) {
                delete process.env[key];
            } else {
                process.env[key] = previousConfig[key];
            }
        }
    });

    const token = 'a'.repeat(64);
    const inbound = {
        update_id: 458,
        estado: 'respuesta_pendiente',
        chat_id: 123,
        respuesta: 'Finaliza el registro desde este enlace.',
        respuesta_markup: {
            inline_keyboard: [[{
                text: 'Crear contraseña y finalizar registro',
                url: `http://localhost:5173/registro-telegram#token=${token}`
            }]]
        },
        update: async (values) => Object.assign(inbound, values)
    };
    const duplicateError = new Error('duplicate update');
    duplicateError.name = 'SequelizeUniqueConstraintError';
    t.mock.method(TelegramInboundMessage, 'create', async () => {
        throw duplicateError;
    });
    t.mock.method(TelegramInboundMessage, 'findByPk', async () => inbound);

    const sentMessages = [];
    t.mock.method(globalThis, 'fetch', async (_url, options) => {
        sentMessages.push(JSON.parse(options.body));
        return { ok: true, json: async () => ({ ok: true }) };
    });

    await handleTelegramUpdate({
        update_id: 458,
        message: {
            from: { id: 123 },
            chat: { id: 123, type: 'private' },
            text: '/start'
        }
    }, telegramConfig);

    assert.equal(sentMessages.length, 1);
    assert.equal(
        sentMessages[0].reply_markup.inline_keyboard[0][0].url,
        `https://frontend.example/registro-telegram#token=${token}`
    );
    assert.equal(inbound.estado, 'procesado');
});

test('el reintento informa la URL inválida sin mantener el webhook en 500', async (t) => {
    const configKeys = [
        'TELEGRAM_BOT_TOKEN',
        'TELEGRAM_WEBHOOK_SECRET',
        'TELEGRAM_CENTRO_ID',
        'TELEGRAM_REGISTRATION_URL'
    ];
    const previousConfig = Object.fromEntries(
        configKeys.map((key) => [key, process.env[key]])
    );
    process.env.TELEGRAM_BOT_TOKEN = '12345:test_token';
    process.env.TELEGRAM_WEBHOOK_SECRET = 'test_secret';
    process.env.TELEGRAM_CENTRO_ID = '2';
    process.env.TELEGRAM_REGISTRATION_URL = 'http://localhost:5173/registro-telegram';
    t.after(() => {
        for (const key of configKeys) {
            if (previousConfig[key] === undefined) {
                delete process.env[key];
            } else {
                process.env[key] = previousConfig[key];
            }
        }
    });

    const inbound = {
        estado: 'respuesta_pendiente',
        chat_id: 123,
        respuesta: 'Finaliza el registro desde este enlace.',
        respuesta_markup: {
            inline_keyboard: [[{
                text: 'Crear contraseña y finalizar registro',
                url: `http://localhost:5173/registro-telegram#token=${'a'.repeat(64)}`
            }]]
        },
        update: async (values) => Object.assign(inbound, values)
    };
    const duplicateError = new Error('duplicate update');
    duplicateError.name = 'SequelizeUniqueConstraintError';
    t.mock.method(TelegramInboundMessage, 'create', async () => {
        throw duplicateError;
    });
    t.mock.method(TelegramInboundMessage, 'findByPk', async () => inbound);

    const sentMessages = [];
    t.mock.method(globalThis, 'fetch', async (_url, options) => {
        sentMessages.push(JSON.parse(options.body));
        return { ok: true, json: async () => ({ ok: true }) };
    });

    await handleTelegramUpdate({
        update_id: 459,
        message: {
            from: { id: 123 },
            chat: { id: 123, type: 'private' },
            text: '/start'
        }
    }, telegramConfig);

    assert.equal(sentMessages.length, 1);
    assert.match(sentMessages[0].text, /HTTPS público/);
    assert.equal(sentMessages[0].reply_markup, undefined);
    assert.equal(inbound.estado, 'procesado');
});
