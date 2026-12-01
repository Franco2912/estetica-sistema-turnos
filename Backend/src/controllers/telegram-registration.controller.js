import bcrypt from 'bcryptjs';
import { Op, col, fn, where } from 'sequelize';
import { sequelize } from '../db/data/database.js';
import { Usuario } from '../db/models/usuario.js';
import { TelegramConversation } from '../db/models/telegramConversation.js';
import { hashTelegramRegistrationToken } from '../services/telegram-registration.utils.js';

const REGISTRATION_LINK_ERROR = 'TelegramRegistrationLinkError';
const EMAIL_TAKEN_ERROR = 'TelegramRegistrationEmailTakenError';

const isValidRegistrationLink = (conversation) => {
    const expiresAt = conversation?.registro_token_expira_en
        ? new Date(conversation.registro_token_expira_en).getTime()
        : 0;
    const onboarding = conversation?.onboarding;
    const phone = onboarding?.telefono;
    return Boolean(
        conversation &&
        !conversation.cliente_id &&
        onboarding?.paso === 'registro_pendiente' &&
        typeof onboarding.nombre === 'string' &&
        onboarding.nombre.length >= 3 &&
        typeof onboarding.email === 'string' &&
        /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(onboarding.email) &&
        typeof phone === 'string' &&
        /^\+\d{8,15}$/.test(phone) &&
        Number.isFinite(expiresAt) &&
        expiresAt > Date.now()
    );
};

export const completarRegistroTelegram = async (req, res, next) => {
    const tokenHash = hashTelegramRegistrationToken(req.body.token);
    const pendingConversation = await TelegramConversation.findOne({
        where: { registro_token_hash: tokenHash }
    });
    if (!isValidRegistrationLink(pendingConversation)) {
        return res.status(410).json({ error: 'El enlace de registro es inválido o venció. Volvé al chat de Telegram para pedir uno nuevo.' });
    }

    const passwordHash = await bcrypt.hash(req.body.password, 10);

    try {
        const usuario = await sequelize.transaction(async (transaction) => {
            const conversation = await TelegramConversation.findOne({
                where: { registro_token_hash: tokenHash },
                transaction,
                lock: transaction.LOCK.UPDATE
            });
            const onboarding = conversation?.onboarding;
            if (!isValidRegistrationLink(conversation)) {
                throw Object.assign(new Error('El enlace de registro es inválido o venció.'), {
                    name: REGISTRATION_LINK_ERROR
                });
            }

            const email = String(onboarding.email || '').trim().toLowerCase();
            const existing = await Usuario.findOne({
                where: {
                    centro_id: conversation.centro_id,
                    [Op.and]: [where(fn('lower', col('email')), email)]
                },
                transaction
            });
            if (existing) {
                throw Object.assign(new Error('El correo ya está registrado en este centro.'), {
                    name: EMAIL_TAKEN_ERROR
                });
            }

            const customer = await Usuario.create({
                centro_id: conversation.centro_id,
                nombre: onboarding.nombre,
                email,
                password_hash: passwordHash,
                telefono: onboarding.telefono,
                rol: 'CLIENTE',
                activo: true
            }, { transaction });

            conversation.cliente_id = customer.id;
            conversation.onboarding = null;
            conversation.registro_token_hash = null;
            conversation.registro_token_expira_en = null;
            conversation.historial = [];
            await conversation.save({ transaction });

            return {
                id: customer.id,
                nombre: customer.nombre,
                email: customer.email
            };
        });

        return res.status(201).json({
            mensaje: 'Registro completado. Volvé al chat de Telegram para continuar.',
            usuario
        });
    } catch (error) {
        if (error.name === REGISTRATION_LINK_ERROR) {
            return res.status(410).json({ error: 'El enlace de registro es inválido o venció. Volvé al chat de Telegram para pedir uno nuevo.' });
        }
        if (error.name === EMAIL_TAKEN_ERROR || error.name === 'SequelizeUniqueConstraintError') {
            return res.status(409).json({ error: 'Ese correo ya tiene una cuenta en el centro. Volvé al chat de Telegram para recibir asistencia.' });
        }
        return next(error);
    }
};
