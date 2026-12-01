import { DataTypes } from 'sequelize';
import { sequelize } from '../data/database.js';

export const TelegramInboundMessage = sequelize.define('TelegramInboundMessage', {
    update_id: {
        type: DataTypes.STRING(32),
        primaryKey: true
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
    chat_id: {
        type: DataTypes.STRING(32),
        allowNull: false
    },
    estado: {
        type: DataTypes.STRING(24),
        allowNull: false,
        defaultValue: 'processing'
    },
    respuesta: {
        type: DataTypes.TEXT,
        allowNull: true
    },
    respuesta_markup: {
        type: DataTypes.JSONB,
        allowNull: true
    },
    error: {
        type: DataTypes.TEXT,
        allowNull: true
    }
}, {
    tableName: 'telegram_mensajes_entrantes',
    indexes: [
        {
            fields: ['centro_id', 'telegram_id'],
            name: 'idx_telegram_inbound_center_sender'
        }
    ]
});
