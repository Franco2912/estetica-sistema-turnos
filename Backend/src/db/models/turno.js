import { DataTypes } from 'sequelize';
import { sequelize } from '../data/database.js';
export const Turno = sequelize.define('Turno', {
    id: {
        type: DataTypes.INTEGER,
        primaryKey: true,
        autoIncrement: true
    },
    centro_id: {
        type: DataTypes.INTEGER,
        allowNull: false,
        references: {
            model: 'centros',
            key: 'id'
        }
    },
    cliente_id: {
        type: DataTypes.INTEGER,
        allowNull: false,
        references: {
            model: 'usuarios',
            key: 'id'
        }
    },
    servicio_id: {
        type: DataTypes.INTEGER,
        allowNull: false,
        references: {
            model: 'servicios',
            key: 'id'
        }
    },
    profesional_id: {
        type: DataTypes.INTEGER,
        allowNull: false,
        references: {
            model: 'profesionales',
            key: 'id'
        }
    },
    fecha_hora_inicio: {
        type: DataTypes.DATE,
        allowNull: false
    },
    fecha_hora_fin: {
        type: DataTypes.DATE,
        allowNull: false
    },
    precio_historico: {
        type: DataTypes.DECIMAL(10, 2),
        allowNull: false
    },
    estado: {
        type: DataTypes.ENUM('reservado', 'completado', 'cancelado'),
        defaultValue: 'reservado',
        allowNull: false
    },
    recordatorio_enviado: {
        type: DataTypes.BOOLEAN,
        allowNull: false,
        defaultValue: false
    },
}, {
    tableName: 'turnos',
    timestamps: true
});