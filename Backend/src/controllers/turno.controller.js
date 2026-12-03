import TurnoRepository from '../repositories/turno.repository.js';
import { Profesional, Usuario, Servicio, Centro } from '../db/models/index.js';
import { completarTurnosVencidos } from '../services/turno-completado.service.js';

import DisponibilidadRepository from '../repositories/disponibilidad.repository.js';
import {
    generarHorariosDisponibles,
    obtenerHorariosDisponiblesParaTurno
} from '../services/turno-disponibilidad.service.js';

import centroRepository from '../repositories/centro.repository.js';

import { sequelize } from '../db/data/database.js';

import { enviarCorreo } from '../services/email.service.js';
import { enviarCorreoConCalendarioLocal } from '../services/calendario.service.js';
import { cancelacionTurnoTemplate } from '../templates/emails/cancelacionTurno.js';
import {
    cancelarTurnoDeCliente,
    listarTurnosDeCliente,
    reprogramarTurnoDeCliente,
    notificarCancelacion
} from '../services/turnos-cliente.service.js';

/**
 * Obtener todos los turnos del centro actual
 */
export const obtenerTurnos = async (req, res) => {
    const centroId = req.centroId;
    await completarTurnosVencidos(centroId);
    const turnos = await TurnoRepository.obtenerTodosPorCentro(centroId);
    return res.status(200).json(turnos);
};

/**
 * Obtener un turno específico por ID (validando que pertenezca al centro)
 */

export const obtenerTurnoPorId = async (req, res) => {
    const turno = req.recursoEncontrado.get({ plain: true });
    if (
        req.usuario.rol === 'CLIENTE' &&
        Number(turno.cliente_id) !== Number(req.usuario.id)
    ) {
        return res.status(404).json({
            mensaje: 'No se encontró el turno solicitado.'
        });
    }

    if (turno.estado === 'reservado' && new Date(turno.fecha_hora_fin) <= new Date()) {
        await req.recursoEncontrado.update({ estado: 'completado' });
        turno.estado = 'completado';
    }

    return res.status(200).json(turno);
};

export const obtenerTurnosPorCliente = async (req, res) => {
    const centroId = req.centroId;
    const clienteId = req.params.clienteId;
    const usuario = req.usuario;

    if (
        usuario.rol === 'CLIENTE' &&
        Number(usuario.id) !== Number(clienteId)
    ) {
        return res.status(403).json({
            status: 'error',
            message: 'No tienes permiso para consultar los turnos de otro cliente.'
        });
    }

    await completarTurnosVencidos(centroId);
    const turnos = await TurnoRepository.obtenerTodosPorCliente(
        centroId,
        clienteId
    );

    return res.status(200).json(turnos);
};


export const obtenerMisTurnos = async (req, res) => {
    const turnos = await listarTurnosDeCliente(
        req.centroId,
        req.usuario.id
    );
    return res.status(200).json(turnos);
};
/**
 * Crear un nuevo turno en el centro actual
 */

export const crearTurno = async (req, res) => {
    const centroId = req.centroId;

    const clienteId = req.usuario.rol === 'CLIENTE'
        ? req.usuario.id
        : req.body.cliente_id;

    if (!clienteId) {
        return res.status(400).json({
            mensaje: 'El ID del cliente es requerido.'
        });
    }

    // Verificar que el cliente exista, esté activo y pertenezca al mismo centro.
    const cliente = await Usuario.findOne({
        where: {
            id: clienteId,
            centro_id: centroId,
            rol: 'CLIENTE',
            activo: true
        }
    });

    if (!cliente) {
        return res.status(403).json({
            mensaje: 'El cliente no pertenece a este centro o no está disponible.'
        });
    }

    const {
        servicio_id,
        profesional_id,
        fecha_hora_inicio
    } = req.body;

    // Verificar que el servicio pertenezca al centro y esté activo.
    const servicio = await Servicio.findOne({
        where: {
            id: servicio_id,
            centro_id: centroId,
            activo: true
        }
    });

    if (!servicio) {
        return res.status(404).json({
            mensaje: 'Servicio no encontrado en este centro.'
        });
    }

    // Verificar que el profesional pertenezca al centro,
    // esté activo y realice el servicio seleccionado.
    const profesional = await Profesional.findOne({
        where: {
            id: profesional_id,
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
        }]
    });

    if (!profesional) {
        return res.status(404).json({
            mensaje: 'Profesional no disponible para este servicio.'
        });
    }

    const centro = await Centro.findByPk(centroId);

    if (!centro) {
        return res.status(404).json({
            mensaje: 'Centro no encontrado.'
        });
    }

    // El backend calcula la duración del turno.
    const inicio = new Date(fecha_hora_inicio);

    if (Number.isNaN(inicio.getTime())) {
        return res.status(400).json({
            mensaje: 'Fecha de inicio inválida.'
        });
    }

    const duracionMs = servicio.duracion_minutos * 60 * 1000;
    const fin = new Date(inicio.getTime() + duracionMs);

    const tiempoEntreTurnos = centro.tiempo_entre_turnos;

    // Obtener la disponibilidad del profesional para ese día.
    const fechaArgentina = new Intl.DateTimeFormat('en-CA', {
        timeZone: 'America/Argentina/Buenos_Aires',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit'
    }).format(inicio);

    const fechaUTC = new Date(`${fechaArgentina}T12:00:00Z`);

    const dias = [
        'DOMINGO',
        'LUNES',
        'MARTES',
        'MIERCOLES',
        'JUEVES',
        'VIERNES',
        'SABADO'
    ];

    const diaSemana = dias[fechaUTC.getUTCDay()];

    const disponibilidades =
        await DisponibilidadRepository.obtenerPorProfesionalYDia(
            centroId,
            profesional.id,
            diaSemana
        );

    const inicioDia = new Date(`${fechaArgentina}T00:00:00-03:00`);
    const finDia = new Date(inicioDia.getTime() + 24 * 60 * 60 * 1000);

    const reservas =
        await TurnoRepository.obtenerTurnosPorProfesionalYFecha(
            centroId,
            profesional.id,
            inicioDia,
            finDia
        );

    const horariosDisponibles = [];

    for (const disponibilidad of disponibilidades) {
        const inicioJornada = new Date(
            `${fechaArgentina}T${disponibilidad.hora_inicio}-03:00`
        );

        const finJornada = new Date(
            `${fechaArgentina}T${disponibilidad.hora_fin}-03:00`
        );

        horariosDisponibles.push(
            ...generarHorariosDisponibles(
                inicioJornada,
                finJornada,
                servicio.duracion_minutos,
                tiempoEntreTurnos,
                reservas
            )
        );
    }

    // Solo se permite reservar un inicio ofrecido por el calendario.
    const horarioValido = horariosDisponibles.some(
        (horario) =>
            new Date(horario.inicio).getTime() === inicio.getTime()
    );

    if (!horarioValido) {
        return res.status(409).json({
            mensaje: 'El horario seleccionado no está disponible.'
        });
    }

    // Verificación adicional de superposición.

    try {
        const resultado = await sequelize.transaction(async (transaction) => {

            // Bloqueamos al profesional para serializar sus reservas.
            const profesionalBloqueado = await Profesional.findOne({
                where: {
                    id: profesional_id,
                    centro_id: centroId,
                    activo: true
                },
                transaction,
                lock: transaction.LOCK.UPDATE
            });

            if (!profesionalBloqueado) {
                return {
                    status: 404,
                    mensaje: 'Profesional no encontrado.'
                };
            }

            // Volvemos a consultar las reservas dentro de la transacción.
            const reservasActualizadas =
                await TurnoRepository.obtenerTurnosPorProfesionalYFecha(
                    centroId,
                    profesional_id,
                    inicioDia,
                    finDia,
                    transaction
                );

            const horariosActualizados = [];

            for (const disponibilidad of disponibilidades) {
                const inicioJornada = new Date(
                    `${fechaArgentina}T${disponibilidad.hora_inicio}-03:00`
                );

                const finJornada = new Date(
                    `${fechaArgentina}T${disponibilidad.hora_fin}-03:00`
                );

                horariosActualizados.push(
                    ...generarHorariosDisponibles(
                        inicioJornada,
                        finJornada,
                        servicio.duracion_minutos,
                        tiempoEntreTurnos,
                        reservasActualizadas
                    )
                );
            }

            const sigueDisponible = horariosActualizados.some(
                (horario) =>
                    new Date(horario.inicio).getTime() === inicio.getTime()
            );

            if (!sigueDisponible) {
                return {
                    status: 409,
                    mensaje: 'El horario seleccionado ya no está disponible.'
                };
            }

            const turnoSuperpuesto =
                await TurnoRepository.buscarTurnoSuperpuesto(
                    centroId,
                    profesional_id,
                    inicio,
                    fin,
                    tiempoEntreTurnos,
                    transaction
                );

            if (turnoSuperpuesto) {
                return {
                    status: 409,
                    mensaje: 'El profesional ya tiene un turno reservado en ese horario.'
                };
            }

            const datosTurno = {
                centro_id: centroId,
                cliente_id: clienteId,
                servicio_id: servicio.id,
                profesional_id: profesional.id,
                fecha_hora_inicio: inicio,
                fecha_hora_fin: fin,
                estado: 'reservado',
                precio_historico: servicio.precio
            };

            const nuevoTurno = await TurnoRepository.crear(
                datosTurno,
                transaction
            );

            return {
                status: 201,
                mensaje: 'Turno creado con éxito.',
                turno: nuevoTurno
            };
        });

        if (resultado.status !== 201) {
            return res.status(resultado.status).json({
                mensaje: resultado.mensaje
            });
        }

        // El turno ya quedó guardado; una falla de correo no debe revertirlo.
        const notificacionEmail = await enviarCorreoConCalendarioLocal(
            resultado.turno,
            servicio,
            profesional,
            cliente.email
        );

        if (notificacionEmail.success) {
            console.log(`Confirmación enviada para el turno ${resultado.turno.id}`);
        } else {
            console.error(
                `No se pudo enviar la confirmación del turno ${resultado.turno.id}:`,
                notificacionEmail.error
            );
        }

        return res.status(201).json({
            mensaje: resultado.mensaje,
            turno: resultado.turno,
            notificacionEmail
        });

    } catch (error) {
        console.error('Error al crear turno:', error);

        return res.status(500).json({
            mensaje: 'Error interno al crear el turno.'
        });
    }
};




export const eliminarTurno = async (req, res) => {
    const turno = req.recursoEncontrado;
    const usuario = req.usuario;

    if (usuario.rol === 'CLIENTE') {
        const resultado = await cancelarTurnoDeCliente(
            req.centroId,
            usuario.id,
            turno.id
        );
        if (!resultado.success) {
            return res.status(resultado.status).json({
                mensaje: resultado.error
            });
        }
        return res.status(200).json({
            mensaje: 'Turno cancelado con éxito.',
            turno: resultado.turno,
            notificacionEmail: resultado.notificacionEmail
        });
    }

    // Un cliente solo puede cancelar sus propios turnos.
    if (
        usuario.rol === 'CLIENTE' &&
        Number(turno.cliente_id) !== Number(usuario.id)
    ) {
        return res.status(403).json({
            mensaje: 'No tienes permiso para cancelar este turno.'
        });
    }

    if (turno.estado !== 'reservado') {
        return res.status(409).json({
            mensaje: 'Solo se pueden cancelar turnos que estén reservados.'
        });
    }

    if (new Date(turno.fecha_hora_inicio) <= new Date()) {
        return res.status(409).json({
            mensaje: 'No se pueden cancelar turnos que ya comenzaron.'
        });
    }

    const turnoCancelado = await sequelize.transaction(async (transaction) => {
        const turnoBloqueado = await TurnoRepository.buscarPorId(
            turno.id,
            req.centroId
        );
        if (!turnoBloqueado) {
            return null;
        }

        await turnoBloqueado.reload({
            transaction,
            lock: transaction.LOCK.UPDATE
        });
        if (
            turnoBloqueado.estado !== 'reservado' ||
            new Date(turnoBloqueado.fecha_hora_inicio) <= new Date() ||
            (usuario.rol === 'CLIENTE' &&
                Number(turnoBloqueado.cliente_id) !== Number(usuario.id))
        ) {
            return null;
        }

        return await turnoBloqueado.update(
            { estado: 'cancelado' },
            { transaction }
        );
    });

    if (!turnoCancelado) {
        return res.status(409).json({
            mensaje: 'El turno cambió de estado y ya no se puede cancelar.'
        });
    }

    Object.assign(turno, turnoCancelado.get({ plain: true }));

    // Enviar notificación al cliente después de guardar la cancelación.
    try {
        const [cliente, centro, servicio, profesional] = await Promise.all([
            Usuario.findOne({
                where: {
                    id: turno.cliente_id,
                    centro_id: turno.centro_id
                }
            }),
            Centro.findByPk(turno.centro_id),
            Servicio.findOne({
                where: {
                    id: turno.servicio_id,
                    centro_id: turno.centro_id
                }
            }),
            Profesional.findOne({
                where: {
                    id: turno.profesional_id,
                    centro_id: turno.centro_id
                }
            })
        ]);

        if (!cliente || !centro || !servicio || !profesional) {
            throw new Error('No se encontraron todos los datos del turno.');
        }

        const inicio = new Date(turno.fecha_hora_inicio);

        const fechaFormateada = new Intl.DateTimeFormat('es-AR', {
            timeZone: 'America/Argentina/Buenos_Aires',
            day: 'numeric',
            month: 'long',
            year: 'numeric'
        }).format(inicio);

        const horaFormateada = new Intl.DateTimeFormat('es-AR', {
            timeZone: 'America/Argentina/Buenos_Aires',
            hour: '2-digit',
            minute: '2-digit',
            hour12: false
        }).format(inicio);

        const html = cancelacionTurnoTemplate({
            nombreCliente: cliente.nombre,
            nombreCentro: centro.nombre,
            nombreServicio: servicio.nombre,
            nombreProfesional: `${profesional.nombre} ${profesional.apellido}`,
            fecha: fechaFormateada,
            hora: horaFormateada
        });

        await enviarCorreo({
            destinatario: cliente.email,
            asunto: `Cancelación de turno - ${centro.nombre}`,
            html
        });

        console.log(`Cancelación enviada para el turno ${turno.id}`);

    } catch (error) {
        console.error(
            `No se pudo enviar la cancelación del turno ${turno.id}:`,
            error
        );
    }

    return res.status(200).json({
        mensaje: 'Turno cancelado con éxito.',
        turno
    });
};

export const reprogramarTurno = async (req, res) => {
    const resultado = await reprogramarTurnoDeCliente(
        req.centroId,
        req.usuario.id,
        req.params.id,
        req.body.fecha_hora_inicio
    );
    if (!resultado.success) {
        return res.status(resultado.status).json({
            mensaje: resultado.error,
            ...(resultado.horariosDisponibles
                ? { horarios_disponibles: resultado.horariosDisponibles }
                : {})
        });
    }

    return res.status(200).json({
        mensaje: 'Turno reprogramado con éxito.',
        turno: resultado.turno,
        notificacionEmail: resultado.notificacionEmail
    });
};

export const editarTurno = async (req, res) => {
    const { cliente_id, servicio_id, profesional_id, fecha_hora_inicio } = req.body;
    const inicio = new Date(fecha_hora_inicio);
    const resultado = await sequelize.transaction(async (transaction) => {
        const turno = req.recursoEncontrado;
        await turno.reload({ transaction, lock: transaction.LOCK.UPDATE });
        if (turno.estado !== 'reservado' || new Date(turno.fecha_hora_inicio) <= new Date()) {
            return { status: 409, error: 'Solo se pueden editar turnos reservados que aún no comenzaron.' };
        }
        if (inicio <= new Date()) {
            return { status: 400, error: 'La fecha y hora deben ser futuras.' };
        }
        const cliente = await Usuario.findOne({
            where: { id: cliente_id, centro_id: req.centroId, rol: 'CLIENTE', activo: true },
            transaction
        });
        if (!cliente) {
            return { status: 404, error: 'Cliente no encontrado o inactivo en este centro.' };
        }
        const profesional = await Profesional.findOne({
            where: { id: profesional_id, centro_id: req.centroId, activo: true },
            transaction,
            lock: transaction.LOCK.UPDATE
        });
        if (!profesional) {
            return { status: 404, error: 'Profesional no encontrado o inactivo en este centro.' };
        }
        const fecha = new Intl.DateTimeFormat('en-CA', {
            timeZone: 'America/Argentina/Buenos_Aires',
            year: 'numeric', month: '2-digit', day: '2-digit'
        }).format(inicio);
        const disponibilidad = await obtenerHorariosDisponiblesParaTurno({
            centroId: req.centroId, servicioId: servicio_id, profesionalId: profesional_id,
            fecha, transaction, excluirTurnoId: turno.id
        });
        if (disponibilidad.status !== 200) {
            return { status: disponibilidad.status, error: disponibilidad.error };
        }
        const horario = disponibilidad.data.horarios.find(
            (opcion) => new Date(opcion.inicio).getTime() === inicio.getTime()
        );
        if (!horario) return { status: 409, error: 'El horario seleccionado no está disponible.' };

        const servicio = await Servicio.findOne({
            where: { id: servicio_id, centro_id: req.centroId, activo: true }, transaction
        });
        if (!servicio) return { status: 404, error: 'Servicio no encontrado o inactivo.' };
        if (inicio <= new Date() || new Date(turno.fecha_hora_inicio) <= new Date()) {
            return { status: 409, error: 'El turno o el horario seleccionado ya comenzaron.' };
        }
        const turnoAnterior = turno.get({ plain: true });
        await turno.update({
            cliente_id, servicio_id, profesional_id,
            fecha_hora_inicio: inicio,
            fecha_hora_fin: new Date(horario.fin),
            precio_historico: Number(turno.servicio_id) === Number(servicio_id)
                ? turno.precio_historico : servicio.precio,
            recordatorio_enviado: false
        }, { transaction });
        return { status: 200, turno, turnoAnterior, cliente, servicio, profesional };
    });

    if (resultado.status !== 200) {
        return res.status(resultado.status).json({ mensaje: resultado.error });
    }
    const notificacionAnterior = Number(resultado.turnoAnterior.cliente_id) !== Number(cliente_id)
        ? await notificarCancelacion(resultado.turnoAnterior) : null;
    const notificacionEmail = await enviarCorreoConCalendarioLocal(
        resultado.turno, resultado.servicio, resultado.profesional, resultado.cliente.email,
        { modificado: true }
    );
    return res.status(200).json({
        mensaje: 'Turno actualizado con éxito.', turno: resultado.turno,
        notificacionEmail, notificacionAnterior
    });
};




export const obtenerHorariosDisponibles = async (req, res) => {
    const centroId = req.centroId;
    const { servicio_id, profesional_id, fecha, turno_id } = req.query;

    if (!servicio_id || !profesional_id || !fecha) {
        return res.status(400).json({
            mensaje: 'Servicio, profesional y fecha son obligatorios.'
        });
    }

    let excluirTurnoId = null;
    if (turno_id !== undefined) {
        if (!['ADMIN_CENTRO', 'SUPERADMIN'].includes(req.usuario.rol)) {
            return res.status(403).json({ mensaje: 'No tenés permiso para consultar esta disponibilidad.' });
        }
        if (!/^[1-9]\d*$/.test(turno_id)) {
            return res.status(400).json({ mensaje: 'El ID del turno no es válido.' });
        }
        const turno = await TurnoRepository.buscarPorId(turno_id, centroId);
        if (!turno) return res.status(404).json({ mensaje: 'Turno no encontrado.' });
        if (turno.estado !== 'reservado' || new Date(turno.fecha_hora_inicio) <= new Date()) {
            return res.status(409).json({ mensaje: 'El turno ya no se puede editar.' });
        }
        excluirTurnoId = turno.id;
    }
    const resultado = await obtenerHorariosDisponiblesParaTurno({
        centroId,
        servicioId: servicio_id,
        profesionalId: profesional_id,
        fecha,
        excluirTurnoId
    });

    if (resultado.status !== 200) {
        return res.status(resultado.status).json({
            mensaje: resultado.error
        });
    }

    return res.status(200).json(resultado.data);
};



export const obtenerHorariosDisponiblesPublicos = async (req, res) => {
    try {
        const { slug } = req.params;
        const { servicio_id, profesional_id, fecha } = req.query;

        // Los tres datos son obligatorios.
        if (!servicio_id || !profesional_id || !fecha) {
            return res.status(400).json({
                status: 'error',
                message: 'Servicio, profesional y fecha son obligatorios.'
            });
        }

        // Buscar el centro activo mediante su slug.
        const centro = await centroRepository.obtenerPorSlug(slug);

        if (!centro) {
            return res.status(404).json({
                status: 'error',
                message: 'Centro no encontrado o inactivo.'
            });
        }

        // Reutilizar la lógica existente de disponibilidad.
        const resultado = await obtenerHorariosDisponiblesParaTurno({
            centroId: centro.id,
            servicioId: servicio_id,
            profesionalId: profesional_id,
            fecha
        });

        if (resultado.status !== 200) {
            return res.status(resultado.status).json({
                status: 'error',
                message: resultado.error
            });
        }

        return res.status(200).json({
            status: 'success',
            data: resultado.data
        });

    } catch (error) {
        console.error('Error al obtener horarios públicos:', error);

        return res.status(500).json({
            status: 'error',
            message: 'Error al obtener los horarios disponibles.'
        });
    }
};
