import { procesarMensajeConIA } from '../services/ai.service.js';
import {
    resolverConsultaDisponibilidad,
    resolverConsultaCatalogoChatbot,
    resolverGestionTurnosClienteChatbot,
    resolverConsultaTurnosClienteChatbot,
    resolverSolicitudReservaChatbot,
    resolverSolicitudTurnoNoReconocida
} from '../tools/chatbot.tools.js';

export const enviarMensajeChatbot = async (req, res) => {
    const { mensaje, historial } = req.body;
    const centroId = req.centroId;

    const respuestaGestion = await resolverGestionTurnosClienteChatbot({
        mensaje,
        historial,
        centroId,
        usuario: req.usuario
    });
    if (respuestaGestion) {
        return res.status(200).json({
            status: 'Completado',
            data: { reply: respuestaGestion }
        });
    }

    const respuestaTurnos = await resolverConsultaTurnosClienteChatbot(
        mensaje,
        centroId,
        req.usuario
    );
    if (respuestaTurnos) {
        return res.status(200).json({
            status: 'Completado',
            data: { reply: respuestaTurnos }
        });
    }

    const respuestaCatalogo = await resolverConsultaCatalogoChatbot({
        mensaje,
        historial,
        centroId
    });
    if (respuestaCatalogo) {
        return res.status(200).json({
            status: 'Completado',
            data: { reply: respuestaCatalogo }
        });
    }

    const respuestaReserva = await resolverSolicitudReservaChatbot({
        mensaje,
        historial,
        centroId,
        usuario: req.usuario
    });
    if (respuestaReserva) {
        return res.status(200).json({
            status: 'Completado',
            data: { reply: respuestaReserva }
        });
    }

    const respuestaDisponibilidad = await resolverConsultaDisponibilidad(
        mensaje,
        centroId,
        historial
    );
    if (respuestaDisponibilidad) {
        return res.status(200).json({
            status: 'Completado',
            data: { reply: respuestaDisponibilidad }
        });
    }

    const respuestaTurnoNoReconocida =
        resolverSolicitudTurnoNoReconocida(mensaje, historial);
    if (respuestaTurnoNoReconocida) {
        return res.status(200).json({
            status: 'Completado',
            data: { reply: respuestaTurnoNoReconocida }
        });
    }

    const historialMensajes = [
        ...historial.map(msg => ({
            role: msg.role,
            parts: [{ text: msg.content }]
        })),
        { role: 'user', parts: [{ text: mensaje }] }
    ];

    const respuestaIA = await procesarMensajeConIA(historialMensajes, centroId, req.usuario);

    if (typeof respuestaIA.text !== 'string' || !respuestaIA.text.trim()) {
        throw new Error('El asistente no pudo generar una respuesta válida.');
    }

    return res.status(200).json({
        status: 'Completado',
        data: {
            reply: respuestaIA.text
        }
    });
};