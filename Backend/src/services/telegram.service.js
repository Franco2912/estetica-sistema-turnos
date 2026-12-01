import { randomBytes } from 'node:crypto';
import { Op, col, fn, where } from 'sequelize';
import { Usuario } from '../db/models/usuario.js';
import { TelegramConversation } from '../db/models/telegramConversation.js';
import { TelegramInboundMessage } from '../db/models/telegramInboundMessage.js';
import { procesarMensajeConIA } from './ai.service.js';
import {
    resolverConsultaCatalogoChatbot,
    resolverConsultaDisponibilidad,
    resolverGestionTurnosClienteChatbot,
    resolverConsultaTurnosClienteChatbot,
    resolverSolicitudReservaChatbot,
    resolverSolicitudTurnoNoReconocida
} from '../tools/chatbot.tools.js';
import {
    extractTelegramMessage,
    isTelegramContactOwnedByUser
} from './telegram-webhook.utils.js';
import {
    buildTelegramRegistrationUrl,
    hashTelegramRegistrationToken
} from './telegram-registration.utils.js';

const FALLBACK_REPLY = 'Disculpá, no pude procesar tu mensaje en este momento. Por favor, intentá nuevamente más tarde.';
const REGISTRATION_CONFIGURATION_REPLY = 'El registro requiere un enlace HTTPS público al formulario. El centro debe corregir su configuración; intenta nuevamente más tarde.';
const CONTACT_REQUEST = {
    keyboard: [[{ text: 'Compartir mi teléfono para vincular mi cuenta', request_contact: true }]],
    resize_keyboard: true,
    one_time_keyboard: true
};
const REMOVE_KEYBOARD = { remove_keyboard: true };

const getConfig = () => {
    const {
        TELEGRAM_BOT_TOKEN: botToken,
        TELEGRAM_WEBHOOK_SECRET: webhookSecret,
        TELEGRAM_CENTRO_ID: centroIdValue
    } = process.env;
    const centroId = Number(centroIdValue);

    if (!/^\d+:[A-Za-z0-9_-]+$/.test(botToken || '') ||
        !webhookSecret || !/^[A-Za-z0-9_-]{1,256}$/.test(webhookSecret) ||
        !Number.isSafeInteger(centroId) || centroId <= 0) {
        throw new Error('Falta configurar el token del bot, el secreto del webhook o el centro de Telegram.');
    }

    return { botToken, centroId };
};

const getNumberFromEnvironment = (name, defaultValue, min, max) => {
    const value = Number(process.env[name] || defaultValue);
    if (!Number.isSafeInteger(value) || value < min || value > max) {
        throw new Error(`${name} debe ser un entero entre ${min} y ${max}.`);
    }
    return value;
};

const sendTelegramText = async (chatId, text, config = getConfig(), replyMarkup = null) => {
    let remaining = text.trim();
    const chunks = [];
    while (remaining.length > 4096) {
        let splitAt = remaining.lastIndexOf(' ', 4096);
        if (splitAt < 1) splitAt = 4096;
        chunks.push(remaining.slice(0, splitAt));
        remaining = remaining.slice(splitAt).trimStart();
    }
    if (remaining) chunks.push(remaining);

    for (const [index, chunk] of chunks.entries()) {
        const response = await fetch(`https://api.telegram.org/bot${config.botToken}/sendMessage`, {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({
                chat_id: chatId,
                text: chunk,
                ...(index === 0 && replyMarkup ? { reply_markup: replyMarkup } : {})
            })
        });
        const result = await response.json();
        if (!response.ok || !result.ok) {
            throw new Error(`Telegram no pudo enviar el mensaje: ${result.description || response.statusText}`);
        }
    }
};

const getConversation = async (centroId, telegramId) => {
    try {
        const [conversation] = await TelegramConversation.findOrCreate({
            where: { centro_id: centroId, telegram_id: telegramId },
            defaults: {
                centro_id: centroId,
                telegram_id: telegramId,
                historial: [],
                onboarding: null
            }
        });
        return conversation;
    } catch (error) {
        if (error.name !== 'SequelizeUniqueConstraintError') throw error;
        const conversation = await TelegramConversation.findOne({
            where: { centro_id: centroId, telegram_id: telegramId }
        });
        if (!conversation) throw error;
        return conversation;
    }
};

const normalizePhone = (phone) => String(phone).replace(/\D/g, '');

const lookupCustomerByPhone = async (centroId, phone) => {
    const customers = await Usuario.findAll({
        where: {
            centro_id: centroId,
            [Op.and]: [
                where(fn('regexp_replace', col('telefono'), '[^0-9]', '', 'g'), phone)
            ]
        },
        limit: 2
    });
    if (customers.length > 1) {
        throw new Error('El teléfono está asociado a más de una cuenta del centro; se requiere asistencia del centro.');
    }
    return customers[0] || null;
};

const findCustomerByEmail = async (centroId, email) => Usuario.findOne({
    where: {
        centro_id: centroId,
        [Op.and]: [where(fn('lower', col('email')), email)]
    }
});

const createRegistrationLink = async (conversation, onboarding) => {
    const token = randomBytes(32).toString('hex');
    const registrationUrl = buildTelegramRegistrationUrl(
        process.env.TELEGRAM_REGISTRATION_URL,
        token
    );
    conversation.onboarding = { ...onboarding, paso: 'registro_pendiente' };
    conversation.registro_token_hash = hashTelegramRegistrationToken(token);
    conversation.registro_token_expira_en = new Date(Date.now() + 30 * 60 * 1000);
    await conversation.save();

    return {
        text: 'Ya tengo tus datos. Abrí el enlace seguro para crear tu contraseña y finalizar el registro. El enlace vence en 30 minutos.',
        replyMarkup: {
            inline_keyboard: [[{
                text: 'Crear contraseña y finalizar registro',
                url: registrationUrl
            }]]
        }
    };
};

const refreshRegistrationReplyMarkup = (replyMarkup) => {
    const registrationButton = replyMarkup?.inline_keyboard?.[0]?.[0];
    if (
        registrationButton?.text !== 'Crear contraseña y finalizar registro' ||
        typeof registrationButton.url !== 'string'
    ) {
        return replyMarkup;
    }

    let oldUrl;
    try {
        oldUrl = new URL(registrationButton.url);
    } catch {
        throw new Error('El enlace de registro pendiente de Telegram no es válido.');
    }
    const token = new URLSearchParams(oldUrl.hash.slice(1)).get('token');
    if (!token) {
        throw new Error('El enlace de registro pendiente no contiene un token válido.');
    }

    const url = buildTelegramRegistrationUrl(
        process.env.TELEGRAM_REGISTRATION_URL,
        token
    );
    return {
        ...replyMarkup,
        inline_keyboard: replyMarkup.inline_keyboard.map((row) =>
            row.map((button) => button === registrationButton
                ? { ...button, url }
                : button)
        )
    };
};

const linkCustomer = async (conversation, customer) => {
    if (!customer.activo || customer.rol !== 'CLIENTE') {
        throw new Error('La cuenta asociada al teléfono está inactiva o no puede operar como cliente.');
    }
    conversation.cliente_id = customer.id;
    conversation.onboarding = null;
    conversation.registro_token_hash = null;
    conversation.registro_token_expira_en = null;
    conversation.historial = [];
    await conversation.save();
    return `¡Listo, ${customer.nombre}! Tu cuenta quedó vinculada a Telegram. Ya podés consultar servicios y turnos.`;
};

const handleContact = async (conversation, centroId, message) => {
    if (!isTelegramContactOwnedByUser(message.userId, message.contactUserId)) {
        return {
            text: 'Para proteger tu cuenta, compartí tu propio número usando el botón del bot.',
            replyMarkup: CONTACT_REQUEST
        };
    }
    const phone = normalizePhone(message.phone || '');
    if (phone.length < 8 || phone.length > 15) {
        return {
            text: 'No pude validar ese número. Compartí tu propio teléfono usando el botón del bot.',
            replyMarkup: CONTACT_REQUEST
        };
    }

    const existing = await lookupCustomerByPhone(centroId, phone);
    if (existing) {
        return { text: await linkCustomer(conversation, existing), replyMarkup: REMOVE_KEYBOARD };
    }

    conversation.onboarding = { paso: 'nombre', telefono: `+${phone}` };
    conversation.registro_token_hash = null;
    conversation.registro_token_expira_en = null;
    await conversation.save();
    return {
        text: 'No encontré una cuenta con ese teléfono. Para crear una cuenta nueva, ¿cuál es tu nombre completo?',
        replyMarkup: REMOVE_KEYBOARD
    };
};

const handleOnboarding = async (conversation, centroId, text) => {
    if (text.trim().toLowerCase() === '/start') {
        conversation.onboarding = { paso: 'telefono' };
        conversation.registro_token_hash = null;
        conversation.registro_token_expira_en = null;
        await conversation.save();
        return {
            text: '¡Hola! Para vincular una cuenta existente o registrarte, compartí tu teléfono con el botón.',
            replyMarkup: CONTACT_REQUEST
        };
    }

    const onboarding = conversation.onboarding;
    if (!onboarding) {
        conversation.onboarding = { paso: 'telefono' };
        await conversation.save();
        return {
            text: '¡Hola! Para vincular una cuenta existente o registrarte, compartí tu teléfono con el botón.',
            replyMarkup: CONTACT_REQUEST
        };
    }

    if (onboarding.paso === 'telefono') {
        return {
            text: 'Usá el botón para compartir tu propio teléfono y continuar.',
            replyMarkup: CONTACT_REQUEST
        };
    }

    if (onboarding.paso === 'registro_pendiente') {
        const tokenExpiresAt = new Date(conversation.registro_token_expira_en).getTime();
        if (tokenExpiresAt > Date.now()) {
            return 'Ya te envié un enlace seguro para terminar el registro. Si venció o no lo encontrás, enviá /start para volver a comenzar.';
        }
        return createRegistrationLink(conversation, onboarding);
    }

    if (onboarding.paso === 'nombre') {
        const nombre = text.trim();
        if (nombre.length < 3 || nombre.length > 100) {
            return { text: 'Por favor, indicame tu nombre completo (entre 3 y 100 caracteres).' };
        }

        conversation.onboarding = { ...onboarding, paso: 'email', nombre };
        await conversation.save();
        return { text: `Gracias, ${nombre}. ¿Cuál es tu correo electrónico?` };
    }

    if (onboarding.paso !== 'email') {
        conversation.onboarding = { paso: 'telefono' };
        await conversation.save();
        return {
            text: 'Vamos a empezar. Compartí tu propio teléfono usando el botón.',
            replyMarkup: CONTACT_REQUEST
        };
    }

    const email = text.trim().toLowerCase();
    if (email.length > 120 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        return { text: 'Ese correo no parece válido. Por favor, enviame un correo válido.' };
    }

    if (await findCustomerByEmail(centroId, email)) {
        return {
            text: 'Ese correo ya tiene una cuenta. Para vincularla, compartí el teléfono registrado o contactá al centro para recibir asistencia.'
        };
    }

    return createRegistrationLink(conversation, { ...onboarding, email });
};

const getCustomerForAgent = async (conversation, centroId) => {
    if (!conversation.cliente_id) return null;

    const customer = await Usuario.findOne({
        where: { id: conversation.cliente_id, centro_id: centroId }
    });
    if (!customer) {
        conversation.cliente_id = null;
        await conversation.save();
        return null;
    }
    if (!customer.activo || customer.rol !== 'CLIENTE') {
        throw new Error('La cuenta de cliente asociada está inactiva o no puede operar como cliente.');
    }
    return customer;
};

const generateReply = async (conversation, customer, centroId, text) => {
    const now = new Date();
    const ttlHours = getNumberFromEnvironment('TELEGRAM_SESSION_TTL_HOURS', 24, 1, 720);
    const maxHistory = getNumberFromEnvironment('TELEGRAM_MAX_HISTORY_MESSAGES', 20, 2, 100);
    const lastMessageAt = conversation.ultimo_mensaje_en
        ? new Date(conversation.ultimo_mensaje_en).getTime()
        : 0;
    const expired = !lastMessageAt || now.getTime() - lastMessageAt > ttlHours * 60 * 60 * 1000;
    const history = expired ? [] : [...(conversation.historial || [])];

    const usuario = {
        id: customer.id,
        nombre: customer.nombre,
        email: customer.email,
        rol: customer.rol,
        centro_id: customer.centro_id
    };
    let reply = await resolverGestionTurnosClienteChatbot({
        mensaje: text,
        historial: history,
        centroId,
        usuario
    });
    if (!reply) {
        reply = await resolverConsultaTurnosClienteChatbot(
            text,
            centroId,
            usuario
        );
    }
    if (!reply) {
        reply = await resolverConsultaCatalogoChatbot({
            mensaje: text,
            historial: history,
            centroId
        });
    }
    if (!reply) {
        reply = await resolverSolicitudReservaChatbot({
            mensaje: text,
            historial: history,
            centroId,
            usuario
        });
    }
    if (!reply) {
        reply = await resolverConsultaDisponibilidad(text, centroId, history);
    }
    if (!reply) {
        reply = resolverSolicitudTurnoNoReconocida(text, history);
    }
    if (!reply) {
        const respuesta = await procesarMensajeConIA(
            [
                ...history.map(message => ({
                    role: message.role,
                    parts: [{ text: message.content }]
                })),
                { role: 'user', parts: [{ text }] }
            ],
            centroId,
            usuario
        );
        reply = respuesta.text || 'Entendido.';
    }
    conversation.historial = [
        ...history,
        { role: 'user', content: text },
        { role: 'assistant', content: reply }
    ].slice(-maxHistory);
    conversation.ultimo_mensaje_en = now;
    await conversation.save();
    return reply;
};

const processMessage = async (message, centroId) => {
    const conversation = await getConversation(centroId, message.userId);
    const customer = await getCustomerForAgent(conversation, centroId);
    if (customer) {
        if (
            message.type === 'text' &&
            /^\/start(?:@\w+)?(?:\s+\S+)?$/i.test(message.text.trim())
        ) {
            return `¡Hola, ${customer.nombre}! Tu cuenta ya está vinculada a Telegram. Puedo ayudarte a consultar servicios, profesionales y horarios, o gestionar tus turnos.`;
        }
        if (message.type !== 'text' || !message.text.trim()) {
            return 'Por ahora puedo ayudarte con mensajes de texto. Escribime qué necesitás sobre tus turnos.';
        }
        if (message.text.length > 4096) {
            return 'El mensaje es demasiado largo. Por favor, resumilo y volvé a enviarlo.';
        }
        return generateReply(conversation, customer, centroId, message.text.trim());
    }

    if (message.type === 'contact') {
        return handleContact(conversation, centroId, message);
    }
    if (message.type !== 'text' || !message.text.trim()) {
        return handleOnboarding(conversation, centroId, '');
    }
    if (message.text.length > 4096) {
        return 'El mensaje es demasiado largo. Por favor, resumilo y volvé a enviarlo.';
    }

    return handleOnboarding(conversation, centroId, message.text);
};

const processInboundMessage = async (message, centroId, config) => {
    let inbound;
    try {
        inbound = await TelegramInboundMessage.create({
            update_id: message.updateId,
            centro_id: centroId,
            telegram_id: message.userId,
            chat_id: message.chatId,
            estado: 'processing'
        });
    } catch (error) {
        if (error.name !== 'SequelizeUniqueConstraintError') throw error;
        inbound = await TelegramInboundMessage.findByPk(message.updateId);
        if (!inbound || inbound.estado !== 'respuesta_pendiente') return;
        let reply = inbound.respuesta;
        let replyMarkup;
        try {
            replyMarkup = refreshRegistrationReplyMarkup(inbound.respuesta_markup);
        } catch (refreshError) {
            if (!refreshError.message.startsWith('TELEGRAM_REGISTRATION_URL')) {
                throw refreshError;
            }
            reply = REGISTRATION_CONFIGURATION_REPLY;
            replyMarkup = null;
        }
        if (replyMarkup !== inbound.respuesta_markup) {
            await inbound.update({
                respuesta: reply,
                respuesta_markup: replyMarkup,
                error: reply === inbound.respuesta ? inbound.error : 'TELEGRAM_REGISTRATION_URL inválida.'
            });
        }
        await sendTelegramText(inbound.chat_id, reply, config, replyMarkup);
        await inbound.update({ estado: 'procesado' });
        return;
    }

    let reply;
    let replyMarkup = null;
    let processingError = null;
    try {
        const result = await processMessage(message, centroId);
        reply = typeof result === 'string' ? result : result.text;
        replyMarkup = typeof result === 'string' ? null : result.replyMarkup || null;
    } catch (error) {
        console.error('[Telegram] No se pudo procesar el mensaje entrante:', error);
        reply = error.message.startsWith('TELEGRAM_REGISTRATION_URL')
            ? REGISTRATION_CONFIGURATION_REPLY
            : FALLBACK_REPLY;
        processingError = error.message;
    }

    await inbound.update({
        estado: 'respuesta_pendiente',
        respuesta: reply,
        respuesta_markup: replyMarkup,
        error: processingError
    });
    await sendTelegramText(message.chatId, reply, config, replyMarkup);
    await inbound.update({ estado: 'procesado' });
};

export const handleTelegramUpdate = async (update) => {
    const message = extractTelegramMessage(update);
    if (!message) return;
    const config = getConfig();
    await processInboundMessage(message, config.centroId, config);
};
