import { DataTypes } from 'sequelize';
import { sequelize } from '../data/database.js';
export const Centro = sequelize.define('Centro', {
  id: {
    type: DataTypes.INTEGER,
    primaryKey: true,
    autoIncrement: true
  },
  nombre: {
    type: DataTypes.STRING(100),
    allowNull: false
  },
  slug: {
    type: DataTypes.STRING(100),
    allowNull: false,
    comment: 'URL amigable del salón (ej: salon-bellas-artes)'
  },
  direccion: {
    type: DataTypes.STRING(255),
    allowNull: true
  },
  telefono: {
    type: DataTypes.STRING(50),
    allowNull: true
  },
  email: {
    type: DataTypes.STRING(100),
    allowNull: true,
    validate: {
      isEmail: true
    }
  },
  banner_url: {
    type: DataTypes.STRING(255),
    allowNull: true
  },
  icono_url: {
    type: DataTypes.STRING(255),
    allowNull: true
  },
  banner_position_x: {
    type: DataTypes.INTEGER,
    allowNull: false,
    defaultValue: 50,
    validate: {
      min: 0,
      max: 100
    }
  },
  banner_position_y: {
    type: DataTypes.INTEGER,
    allowNull: false,
    defaultValue: 50,
    validate: {
      min: 0,
      max: 100
    }
  },
  titulo_pagina: {
    type: DataTypes.STRING(150),
    allowNull: true
  },
  descripcion_pagina: {
    type: DataTypes.TEXT,
    allowNull: true
  },
  activo: {
    type: DataTypes.BOOLEAN,
    defaultValue: true
  },
  tiempo_entre_turnos: {
    type: DataTypes.INTEGER,
    allowNull: false,
    defaultValue: 10,
    validate: {
      isIn: [[0, 5, 10, 15, 20]]
    }
  },

}, {
  tableName: 'centros',
  timestamps: true,
  indexes: [{
    unique: true,
    fields: ['slug'],
    name: 'centros_slug_unique'
  }]
});