import { DataTypes } from 'sequelize';
import { sequelize } from '../data/database.js';

export const Disponibilidad = sequelize.define('Disponibilidad', {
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
    profesional_id: {
        type: DataTypes.INTEGER,
        allowNull: false,
        references: {
            model: 'profesionales',
            key: 'id'
        }
    },
    dia_semana: {
        type: DataTypes.ENUM('LUNES', 'MARTES', 'MIERCOLES', 'JUEVES', 'VIERNES', 'SABADO', 'DOMINGO'),
        allowNull: false
    },
    hora_inicio: {
        type: DataTypes.TIME,
        allowNull: false
    },
    hora_fin: {
        type: DataTypes.TIME,
        allowNull: false
    }
}, {
    tableName: 'disponibilidades',
    timestamps: true
});