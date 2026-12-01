import { Disponibilidad } from '../db/models/disponibilidad.js';

export default class DisponibilidadRepository {
    /**
     * Obtener todas las disponibilidades de un centro específico
     */
    static async obtenerTodasPorCentro(centroId) {
        return await Disponibilidad.findAll({
            where: { centro_id: centroId }
        });
    }

    static async obtenerPorProfesional(centroId, profesionalId) {
        return await Disponibilidad.findAll({
            where: { centro_id: centroId, profesional_id: profesionalId },
            order: [['dia_semana', 'ASC'], ['hora_inicio', 'ASC']]
        });
    }

    /**
     * Buscar una disponibilidad por su ID asegurando que pertenezca al centro
     */
    static async buscarPorId(id, centroId) {
        return await Disponibilidad.findOne({
            where: { id, centro_id: centroId }
        });
    }

    /**
     * Crear un nuevo registro de disponibilidad
     */
    static async crear(datosDisponibilidad) {
        return await Disponibilidad.create(datosDisponibilidad);
    }

    /**
     * Actualizar una instancia de disponibilidad existente
     */
    static async actualizar(disponibilidadInstancia, centroId, datosNuevos) {
        // Opcional: validamos doblemente que pertenezca al centro antes de actualizar
        if (disponibilidadInstancia.centro_id !== Number(centroId)) {
            throw new Error('No autorizado para modificar este recurso.');
        }
        return await disponibilidadInstancia.update(datosNuevos);
    }

    /**
     * Eliminar una instancia de disponibilidad
     */
    static async eliminar(disponibilidadInstancia, centroId) {
        if (disponibilidadInstancia.centro_id !== Number(centroId)) {
            throw new Error('No autorizado para eliminar este recurso.');
        }
        return await disponibilidadInstancia.destroy();
    }


    static async obtenerPorProfesionalYDia(
        centroId,
        profesionalId,
        diaSemana,
        transaction = null
    ) {
        return await Disponibilidad.findAll({
            where: {
                centro_id: centroId,
                profesional_id: profesionalId,
                dia_semana: diaSemana
            },
            order: [['hora_inicio', 'ASC']],
            transaction
        });
    }

}