import cron from 'node-cron';
import { Op } from 'sequelize';
import {
    Turno,
    Usuario,
    Centro,
    Servicio,
    Profesional
} from '../db/models/index.js';

import { enviarCorreo } from '../services/email.service.js';
import { recordatorioTurnoTemplate } from '../templates/emails/recordatorioTurno.js';

let revisionEnCurso = false;

export const iniciarRecordatorios = () => {
    cron.schedule('* * * * *', async () => {

        if (revisionEnCurso) return;

        revisionEnCurso = true;

        try {
            const ahora = new Date();

            // Buscar turnos que comienzan dentro de aproximadamente 24 horas.
            const inicioVentana = ahora;

            const finVentana = new Date(
                ahora.getTime() + 24 * 60 * 60 * 1000
            );

            const turnos = await Turno.findAll({
                where: {
                    estado: 'reservado',
                    recordatorio_enviado: false,
                    fecha_hora_inicio: {
                        [Op.gte]: inicioVentana,
                        [Op.lt]: finVentana
                    }
                }
            });

            console.log(
                `[RECORDATORIOS] ${turnos.length} turno(s) pendientes.`
            );

            for (const turno of turnos) {
                try {
                    const [cliente, centro, servicio, profesional] =
                        await Promise.all([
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
                        console.error(
                            `[RECORDATORIOS] Faltan datos del turno ${turno.id}.`
                        );
                        continue;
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

                    const html = recordatorioTurnoTemplate({
                        nombreCliente: cliente.nombre,
                        nombreCentro: centro.nombre,
                        nombreServicio: servicio.nombre,
                        nombreProfesional: `${profesional.nombre} ${profesional.apellido}`,
                        fecha,
                        hora,
                        direccion: centro.direccion || 'Consultar con el centro'
                    });

                    await enviarCorreo({
                        destinatario: cliente.email,
                        asunto: `Recordatorio de turno - ${centro.nombre}`,
                        html
                    });

                    // Marcar como enviado solo después del envío exitoso.
                    await turno.update({
                        recordatorio_enviado: true
                    });

                    console.log(
                        `[RECORDATORIOS] Correo enviado para el turno ${turno.id}.`
                    );

                } catch (error) {
                    console.error(
                        `[RECORDATORIOS] Error en turno ${turno.id}:`,
                        error
                    );
                }
            }

        } catch (error) {
            console.error(
                '[RECORDATORIOS] Error en la revisión:',
                error
            );
        } finally {
            revisionEnCurso = false;
        }
    });

    console.log('Sistema de recordatorios automáticos iniciado.');
};