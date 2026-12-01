import { DataTypes } from 'sequelize';
import { sequelize } from '../data/database.js';

export const TelegramConversation = sequelize.define('TelegramConversation', {
    id: {
        type: DataTypes.INTEGER,
        primaryKey: true,
        autoIncrement: true
    },
    centro_id: {
        type: DataTypes.INTEGER,
        allowNull: false,
        references: { model: 'centros', key: 'id' }
    },
    telegram_id: {
        type: DataTypes.STRING(32),
        allowNull: false
    },
    cliente_id: {
        type: DataTypes.INTEGER,
        allowNull: true,
        references: { model: 'usuarios', key: 'id' }
    },
    historial: {
        type: DataTypes.JSONB,
        allowNull: false,
        defaultValue: []
    },
    onboarding: {
        type: DataTypes.JSONB,
        allowNull: true
    },
    registro_token_hash: {
        type: DataTypes.STRING(64),
        allowNull: true
    },
    registro_token_expira_en: {
        type: DataTypes.DATE,
        allowNull: true
    },
    ultimo_mensaje_en: {
        type: DataTypes.DATE,
        allowNull: true
    }
}, {
    tableName: 'telegram_conversaciones',
    indexes: [
        {
            unique: true,
            fields: ['centro_id', 'telegram_id'],
            name: 'unique_telegram_conversation_per_center'
        },
        {
            unique: true,
            fields: ['registro_token_hash'],
            name: 'unique_telegram_registration_token'
        }
    ]
});
