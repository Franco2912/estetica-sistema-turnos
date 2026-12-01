import { DataTypes } from 'sequelize';
import { sequelize } from '../data/database.js';
export const Profesional = sequelize.define('Profesional', {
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
    nombre: {
        type: DataTypes.STRING(100),
        allowNull: false
    },
    apellido: {
        type: DataTypes.STRING(100),
        allowNull: false
    },
    especialidad: {
        type: DataTypes.STRING(100),
        allowNull: true
    },
    email: {
        type: DataTypes.STRING(120),
        allowNull: false,
        validate: {
        isEmail: true
        }
    },
    telefono: {
        type: DataTypes.STRING(50),
        allowNull: true
    },
    activo: {
        type: DataTypes.BOOLEAN,
        defaultValue: true
    }
}, {
    tableName: 'profesionales',
    timestamps: true
});