import { sequelize } from '../data/database.js';

// Importamos todos los modelos
import { Centro } from './centro.js';
import { Usuario } from './usuario.js';
import { Servicio } from './servicio.js';
import { Profesional } from './profesional.js';
import { Disponibilidad } from './disponibilidad.js';
import { Turno } from './turno.js';

// Re-exportamos la conexión y los modelos en un solo objeto/bloque
export {
  sequelize,
  Centro,
  Usuario,
  Servicio,
  Profesional,
  Disponibilidad,
  Turno
};