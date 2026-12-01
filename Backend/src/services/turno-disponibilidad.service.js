import { Centro, Profesional, Servicio } from '../db/models/index.js';
import DisponibilidadRepository from '../repositories/disponibilidad.repository.js';
import TurnoRepository from '../repositories/turno.repository.js';

export const generarHorariosDisponibles = (
    inicioJornada,
    finJornada,
    duracionMinutos,
    separacionMinutos,
    turnosOcupados
) => {
    const horarios = [];
    const duracionMs = duracionMinutos * 60 * 1000;
    const separacionMs = separacionMinutos * 60 * 1000;
    const inicioBloque = new Date(inicioJornada).getTime();
    const finBloque = new Date(finJornada).getTime();

    const reservas = turnosOcupados
        .map((turno) => ({
            inicio: new Date(turno.fecha_hora_inicio).getTime(),
            fin: new Date(turno.fecha_hora_fin).getTime()
        }))
        .sort((a, b) => a.inicio - b.inicio);

    const espaciosLibres = [];
    let inicioLibre = inicioBloque;

    for (const reserva of reservas) {
        const limiteAnterior = reserva.inicio - separacionMs;
        const limitePosterior = reserva.fin + separacionMs;

        if (limiteAnterior > inicioLibre) {
            espaciosLibres.push({
                inicio: inicioLibre,
                fin: Math.min(limiteAnterior, finBloque)
            });
        }

        inicioLibre = Math.max(inicioLibre, limitePosterior);

        if (inicioLibre >= finBloque) {
            break;
        }
    }

    if (inicioLibre < finBloque) {
        espaciosLibres.push({
            inicio: inicioLibre,
            fin: finBloque
        });
    }

    for (const espacio of espaciosLibres) {
        let inicio = espacio.inicio;

        while (inicio + duracionMs <= espacio.fin) {
            const finTurno = inicio + duracionMs;

            horarios.push({
                inicio: new Date(inicio).toISOString(),
                fin: new Date(finTurno).toISOString()
            });

            inicio = finTurno + separacionMs;
        }
    }

    return horarios;
};

export const obtenerHorariosDisponiblesParaTurno = async ({
    centroId,
    servicioId,
    profesionalId,
    fecha,
    transaction = null,
    excluirTurnoId = null
}) => {
    const fechaValida = typeof fecha === 'string' &&
        /^\d{4}-\d{2}-\d{2}$/.test(fecha);
    const fechaUTC = fechaValida ? new Date(`${fecha}T12:00:00Z`) : null;

    if (
        !fechaValida ||
        Number.isNaN(fechaUTC.getTime()) ||
        fechaUTC.toISOString().slice(0, 10) !== fecha
    ) {
        return {
            status: 400,
            error: 'La fecha debe tener el formato YYYY-MM-DD y ser válida.'
        };
    }

    const idsValidos = [servicioId, profesionalId].every((id) =>
        Number.isSafeInteger(Number(id)) && Number(id) > 0
    );

    if (!idsValidos) {
        return {
            status: 400,
            error: 'Servicio y profesional deben ser IDs válidos.'
        };
    }

    const servicio = await Servicio.findOne({
        where: {
            id: Number(servicioId),
            centro_id: centroId,
            activo: true
        },
        transaction
    });

    if (!servicio) {
        return { status: 404, error: 'Servicio no encontrado o inactivo.' };
    }

    const profesional = await Profesional.findOne({
        where: {
            id: Number(profesionalId),
            centro_id: centroId,
            activo: true
        },
        include: [{
            association: 'servicios',
            where: {
                id: servicio.id,
                centro_id: centroId,
                activo: true
            },
            attributes: ['id'],
            through: { attributes: [] },
            required: true
        }],
        transaction
    });

    if (!profesional) {
        return {
            status: 404,
            error: 'Profesional no habilitado para este servicio.'
        };
    }

    const centro = await Centro.findByPk(centroId, { transaction });

    if (!centro) {
        return { status: 404, error: 'Centro no encontrado.' };
    }

    const dias = [
        'DOMINGO', 'LUNES', 'MARTES', 'MIERCOLES',
        'JUEVES', 'VIERNES', 'SABADO'
    ];
    const diaSemana = dias[fechaUTC.getUTCDay()];
    const disponibilidades =
        await DisponibilidadRepository.obtenerPorProfesionalYDia(
            centroId,
            profesional.id,
            diaSemana,
            transaction
        );

    const inicioDia = new Date(`${fecha}T00:00:00-03:00`);
    const finDia = new Date(inicioDia.getTime() + 24 * 60 * 60 * 1000);
    const reservas =
        await TurnoRepository.obtenerTurnosPorProfesionalYFecha(
            centroId,
            profesional.id,
            inicioDia,
            finDia,
            transaction,
            excluirTurnoId
        );

    const ahora = Date.now();
    const horarios = disponibilidades.flatMap((disponibilidad) => {
        const inicioJornada = new Date(
            `${fecha}T${disponibilidad.hora_inicio}-03:00`
        );
        const finJornada = new Date(
            `${fecha}T${disponibilidad.hora_fin}-03:00`
        );

        return generarHorariosDisponibles(
            inicioJornada,
            finJornada,
            servicio.duracion_minutos,
            centro.tiempo_entre_turnos,
            reservas
        ).filter((horario) => new Date(horario.inicio).getTime() > ahora);
    });

    return {
        status: 200,
        data: {
            servicio_id: servicio.id,
            profesional_id: profesional.id,
            fecha,
            duracion_minutos: servicio.duracion_minutos,
            tiempo_entre_turnos: centro.tiempo_entre_turnos,
            horarios
        }
    };
};
