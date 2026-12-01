import { Centro } from './centro.js';
import { Usuario } from './usuario.js';
import { Servicio } from './servicio.js';
import { Profesional } from './profesional.js';
import { Disponibilidad } from './disponibilidad.js';
import { Turno } from './turno.js';

export const inicializarAsociaciones = () => {
    // 1. Relaciones de Centro (Multitenancy)

    // Relación Uno a Muchos (1:N): Centro <-> Usuario
    Centro.hasMany(Usuario, { foreignKey: 'centro_id', as: 'usuarios', onDelete: 'CASCADE', hooks: true });
    Usuario.belongsTo(Centro, { foreignKey: 'centro_id', as: 'centro' });

    // Relación Uno a Muchos (1:N): Centro <-> Servicio
    Centro.hasMany(Servicio, { foreignKey: 'centro_id', as: 'servicios', onDelete: 'CASCADE', hooks: true }); 
    Servicio.belongsTo(Centro, { foreignKey: 'centro_id', as: 'centro' });

    // Relación Uno a Muchos (1:N): Centro <-> Profesional
    Centro.hasMany(Profesional, { foreignKey: 'centro_id', as: 'profesionales', onDelete: 'CASCADE', hooks: true });
    Profesional.belongsTo(Centro, { foreignKey: 'centro_id', as: 'centro' });

    // Relación Uno a Muchos (1:N): Centro <-> Turno
    Centro.hasMany(Turno, { foreignKey: 'centro_id', as: 'turnos', onDelete: 'CASCADE', hooks: true });
    Turno.belongsTo(Centro, { foreignKey: 'centro_id', as: 'centro' });

    // Relación Uno a Muchos (1:N): Centro <-> Disponibilidad
    Centro.hasMany(Disponibilidad, { foreignKey: 'centro_id', as: 'disponibilidades', onDelete: 'CASCADE', hooks: true });
    Disponibilidad.belongsTo(Centro, { foreignKey: 'centro_id', as: 'centro' });


    // 2. Relación Muchos a Muchos (N:M): Profesional <-> Servicio
    Profesional.belongsToMany(Servicio, {
        through: 'profesional_servicios',
        foreignKey: 'profesional_id',
        otherKey: 'servicio_id',
        as: 'servicios'
    });
    Servicio.belongsToMany(Profesional, {
        through: 'profesional_servicios',
        foreignKey: 'servicio_id',
        otherKey: 'profesional_id',
        as: 'profesionales'
    });


    // 3. Relación Uno a Muchos (1:N): Profesional <-> Disponibilidad
    Profesional.hasMany(Disponibilidad, { foreignKey: 'profesional_id', as: 'disponibilidades' });
    Disponibilidad.belongsTo(Profesional, { foreignKey: 'profesional_id', as: 'profesional' });

    // Relación Uno a Muchos (1:N): Usuario <-> Turno
    Usuario.hasMany(Turno, { foreignKey: 'cliente_id', as: 'turnos', onDelete: 'CASCADE', hooks: true });
    Turno.belongsTo(Usuario, { foreignKey: 'cliente_id', as: 'cliente' });

    // Relación Uno a Muchos (1:N): Servicio <-> Turno
    Servicio.hasMany(Turno, { foreignKey: 'servicio_id', as: 'turnos' });
    Turno.belongsTo(Servicio, { foreignKey: 'servicio_id', as: 'servicio' });

    // Relación Uno a Muchos (1:N): Profesional <-> Turno
    Profesional.hasMany(Turno, { foreignKey: 'profesional_id', as: 'turnos' });
    Turno.belongsTo(Profesional, { foreignKey: 'profesional_id', as: 'profesional' });
};