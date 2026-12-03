import {
    Centro,
    Profesional,
    Servicio,
    Turno,
    Usuario,
    sequelize
} from '../db/models/index.js';
import TurnoRepository from '../repositories/turno.repository.js';
import { obtenerHorariosDisponiblesParaTurno } from './turno-disponibilidad.service.js';
import { enviarCorreo } from './email.service.js';
import { enviarCorreoConCalendarioLocal } from './calendario.service.js';
import { cancelacionTurnoTemplate } from '../templates/emails/cancelacionTurno.js';
import { completarTurnosVencidos } from './turno-completado.service.js';

export const notificarCancelacion = async (turno) => {
    try {
        const [cliente, centro, servicio, profesional] = await Promise.all([
            Usuario.findOne({
                where: { id: turno.cliente_id, centro_id: turno.centro_id }
            }),
            Centro.findByPk(turno.centro_id),
            Servicio.findOne({
                where: { id: turno.servicio_id, centro_id: turno.centro_id }
            }),
            Profesional.findOne({
                where: { id: turno.profesional_id, centro_id: turno.centro_id }
            })
        ]);

        if (!cliente || !centro || !servicio || !profesional) {
            throw new Error('No se encontraron todos los datos del turno.');
        }

        const inicio = new Date(turno.fecha_hora_inicio);
        const fecha = new Intl.DateTimeFormat('es-AR', {
            timeZone: 'America/Argentina/Buenos_Aires',
            day: 'numeric',
            month: 'long',
            year: 'numeric'
        }).format(inicio);
        const hora = new Intl.DateTimeFormat('es-AR', {
            timeZone: 'America/Argentina/Buenos_Aires',
            hour: '2-digit',
            minute: '2-digit',
            hour12: false
        }).format(inicio);

        await enviarCorreo({
            destinatario: cliente.email,
            asunto: `Cancelación de turno - ${centro.nombre}`,
            html: cancelacionTurnoTemplate({
                nombreCliente: cliente.nombre,
                nombreCentro: centro.nombre,
                nombreServicio: servicio.nombre,
                nombreProfesional: `${profesional.nombre} ${profesional.apellido}`,
                fecha,
                hora
            })
        });
        return { success: true };
    } catch (error) {
        console.error(
            `[TURNOS] No se pudo enviar el correo de cancelación para el turno ${turno.id}:`,
            error
        );
        return { success: false };
    }
};

export const listarTurnosDeCliente = async (centroId, clienteId) => {
    await completarTurnosVencidos(centroId);
    return await TurnoRepository.obtenerTodosPorCliente(centroId, clienteId);
};

export const cancelarTurnoDeCliente = async (centroId, clienteId, turnoId) => {
    const resultado = await sequelize.transaction(async (transaction) => {
        const turno = await TurnoRepository.buscarPorIdYCliente(
            turnoId,
            centroId,
            clienteId,
            transaction
        );

        if (!turno) {
            return { status: 404, error: 'No se encontró ese turno en tu cuenta.' };
        }

        await turno.reload({
            transaction,
            lock: transaction.LOCK.UPDATE
        });

        if (turno.estado !== 'reservado') {
            return {
                status: 409,
                error: 'Solo se pueden cancelar turnos que estén reservados.'
            };
        }
        if (new Date(turno.fecha_hora_inicio) <= new Date()) {
            return {
                status: 409,
                error: 'No se pueden cancelar turnos que ya comenzaron.'
            };
        }

        await turno.update({ estado: 'cancelado' }, { transaction });
        return { status: 200, turno };
    });

    if (resultado.status !== 200) {
        return { success: false, status: resultado.status, error: resultado.error };
    }

    const notificacionEmail = await notificarCancelacion(resultado.turno);
    return {
        success: true,
        turno: resultado.turno,
        notificacionEmail
    };
};

export const reprogramarTurnoDeCliente = async (
    centroId,
    clienteId,
    turnoId,
    nuevaFechaHora
) => {
    const inicio = new Date(nuevaFechaHora);
    if (Number.isNaN(inicio.getTime()) || inicio <= new Date()) {
        return {
            success: false,
            status: 400,
            error: 'La nueva fecha y hora deben ser válidas y futuras.'
        };
    }

    const resultado = await sequelize.transaction(async (transaction) => {
        const turno = await TurnoRepository.buscarPorIdYCliente(
            turnoId,
            centroId,
            clienteId,
            transaction
        );

        if (!turno) {
            return { status: 404, error: 'No se encontró ese turno en tu cuenta.' };
        }

        await turno.reload({
            transaction,
            lock: transaction.LOCK.UPDATE
        });

        if (
            turno.estado !== 'reservado' ||
            new Date(turno.fecha_hora_inicio) <= new Date()
        ) {
            return {
                status: 409,
                error: 'Solo se pueden reprogramar turnos reservados que aún no comenzaron.'
            };
        }

        const profesional = await Profesional.findOne({
            where: {
                id: turno.profesional_id,
                centro_id: centroId,
                activo: true
            },
            transaction,
            lock: transaction.LOCK.UPDATE
        });
        if (!profesional) {
            return {
                status: 409,
                error: 'El profesional ya no está disponible para reprogramar este turno.'
            };
        }

        const fecha = new Intl.DateTimeFormat('en-CA', {
            timeZone: 'America/Argentina/Buenos_Aires',
            year: 'numeric',
            month: '2-digit',
            day: '2-digit'
        }).format(inicio);
        const disponibilidad = await obtenerHorariosDisponiblesParaTurno({
            centroId,
            servicioId: turno.servicio_id,
            profesionalId: turno.profesional_id,
            fecha,
            transaction,
            excluirTurnoId: turno.id
        });

        if (disponibilidad.status !== 200) {
            return {
                status: disponibilidad.status,
                error: disponibilidad.error
            };
        }

        const horario = disponibilidad.data.horarios.find(
            (opcion) => new Date(opcion.inicio).getTime() === inicio.getTime()
        );
        if (!horario) {
            return {
                status: 409,
                error: 'El horario seleccionado no está disponible.',
                horariosDisponibles: disponibilidad.data.horarios
            };
        }

        await turno.update({
            fecha_hora_inicio: inicio,
            fecha_hora_fin: new Date(horario.fin),
            recordatorio_enviado: false
        }, { transaction });
        return { status: 200, turno };
    });

    if (resultado.status !== 200) {
        return {
            success: false,
            status: resultado.status,
            error: resultado.error,
            horariosDisponibles: resultado.horariosDisponibles
        };
    }

    const [servicio, profesional, cliente] = await Promise.all([
        Servicio.findOne({
            where: {
                id: resultado.turno.servicio_id,
                centro_id: centroId
            }
        }),
        Profesional.findOne({
            where: {
                id: resultado.turno.profesional_id,
                centro_id: centroId
            },
            attributes: ['id', 'nombre', 'apellido']
        }),
        Usuario.findOne({
            where: { id: clienteId, centro_id: centroId },
            attributes: ['id', 'email']
        })
    ]);

    let notificacionEmail = { success: false };
    if (servicio && profesional && cliente) {
        notificacionEmail = await enviarCorreoConCalendarioLocal(
            resultado.turno,
            servicio,
            profesional,
            cliente.email
        );
    } else {
        console.error(
            `[TURNOS] No se pudieron cargar los datos para notificar la reprogramación del turno ${resultado.turno.id}.`
        );
    }

    return {
        success: true,
        turno: resultado.turno,
        notificacionEmail
    };
};
