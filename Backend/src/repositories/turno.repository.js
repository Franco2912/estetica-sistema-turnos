import { Turno } from '../db/models/turno.js';
import { Op } from 'sequelize';

export default class TurnoRepository {
    static async obtenerTodosPorCentro(centroId) {
        return await Turno.findAll({
            where: { centro_id: centroId },
            include: [
                { association: 'cliente', attributes: { exclude: ['password_hash'] } },
                'servicio',
                'profesional'
            ]
        });
    }

    static async obtenerTodosPorCliente(centroId, clienteId) {
        return await Turno.findAll({
            where: { centro_id: centroId, cliente_id: clienteId },
            order: [['fecha_hora_inicio', 'DESC']],
            include: [
                { association: 'cliente', attributes: { exclude: ['password_hash'] } },
                'servicio',
                'profesional'
            ]
        });
    }

    static async buscarPorId(id, centroId) {
        return await Turno.findOne({
            where: { id, centro_id: centroId }
        });
    }

    static async buscarPorIdYCliente(id, centroId, clienteId, transaction = null) {
        return await Turno.findOne({
            where: { id, centro_id: centroId, cliente_id: clienteId },
            transaction
        });
    }

    static async crear(datosTurno, transaction = null) {
        try {
            return await Turno.create(datosTurno, { transaction });
        } catch (error) {
            console.error('[TurnoRepository Error] No se pudo crear el turno:', error.message);
            throw error;
        }
    }


    static async actualizar(turnoInstancia, datosNuevos) {
        return await turnoInstancia.update(datosNuevos);
    }

    static async eliminar(turnoInstancia) {
        return await turnoInstancia.destroy();
    }




    static async buscarTurnoSuperpuesto(
        centroId,
        profesionalId,
        fechaInicio,
        fechaFin,
        tiempoEntreTurnos = 0,
        transaction = null
    ) {
        const separacionMs = tiempoEntreTurnos * 60 * 1000;

        const inicio = new Date(fechaInicio);
        const fin = new Date(fechaFin);

        const inicioConMargen = new Date(
            inicio.getTime() - separacionMs
        );

        const finConMargen = new Date(
            fin.getTime() + separacionMs
        );

        return await Turno.findOne({
            where: {
                centro_id: centroId,
                profesional_id: profesionalId,
                estado: {
                    [Op.ne]: 'cancelado'
                },
                fecha_hora_inicio: {
                    [Op.lt]: finConMargen
                },
                fecha_hora_fin: {
                    [Op.gt]: inicioConMargen
                }
            },
            transaction
        });
    }



    static async obtenerTurnosPorProfesionalYFecha(
        centroId,
        profesionalId,
        fechaInicio,
        fechaFin,
        transaction = null,
        excluirTurnoId = null
    ) {
        return await Turno.findAll({
            where: {
                centro_id: centroId,
                profesional_id: profesionalId,
                ...(excluirTurnoId
                    ? { id: { [Op.ne]: excluirTurnoId } }
                    : {}),
                estado: {
                    [Op.ne]: 'cancelado'
                },
                fecha_hora_inicio: {
                    [Op.lt]: fechaFin
                },
                fecha_hora_fin: {
                    [Op.gt]: fechaInicio
                }
            },
            order: [['fecha_hora_inicio', 'ASC']],
            transaction
        });
    }


}