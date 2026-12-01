import { DataTypes } from 'sequelize';
import { sequelize } from '../data/database.js';
export const Usuario = sequelize.define('Usuario', {
  id: {
    type: DataTypes.INTEGER,
    primaryKey: true,
    autoIncrement: true
  },
  centro_id: {
    type: DataTypes.INTEGER,
    allowNull: true, // Permitido solo si rol === 'SUPERADMIN'
    references: {
      model: 'centros',
      key: 'id'
    }
  },
  nombre: {
    type: DataTypes.STRING(100),
    allowNull: false
  },
  email: {
    type: DataTypes.STRING(120),
    allowNull: false,
    validate: {
      isEmail: true
    }
  },
  password_hash: {
    type: DataTypes.STRING(255),
    allowNull: false
  },
  telefono: {
    type: DataTypes.STRING(50),
    allowNull: true
  },
  rol: {
    type: DataTypes.ENUM('SUPERADMIN', 'ADMIN_CENTRO', 'CLIENTE'),
    allowNull: false,
    defaultValue: 'CLIENTE'
  },
  activo: {
    type: DataTypes.BOOLEAN,
    defaultValue: true
  }
}, {
  tableName: 'usuarios',
  timestamps: true,
  indexes: [
    {
      unique: true,
      fields: ['centro_id', 'email'],
      name: 'unique_email_per_center'
    }
  ]
});