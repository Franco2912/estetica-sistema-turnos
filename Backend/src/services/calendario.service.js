import { randomUUID } from 'node:crypto';
import { enviarCorreo } from './email.service.js';

// Formato de fecha para Google Calendar (Ej: 20261025T100000Z)
const formatGoogleDate = (dateStr) => {
    return new Date(dateStr).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z');
};

// Generar enlace directo para Google Calendar
function generarEnlaceGoogleCalendar({ inicio, fin, resumen, descripcion }) {
    const baseUrl = 'https://calendar.google.com/calendar/render';
    const params = new URLSearchParams({
        action: 'TEMPLATE',
        text: resumen,
        dates: `${formatGoogleDate(inicio)}/${formatGoogleDate(fin)}`,
        details: descripcion,
        location: 'Centro de Estética'
    });
    return `${baseUrl}?${params.toString()}`;
}

// Generar enlace directo para Outlook Calendar
function generarEnlaceOutlook({ inicio, fin, resumen, descripcion }) {
    const baseUrl = 'https://outlook.live.com/calendar/0/deeplink/compose';
    const params = new URLSearchParams({
        path: '/calendar/action/compose',
        rru: 'addevent',
        subject: resumen,
        startdt: new Date(inicio).toISOString(),
        enddt: new Date(fin).toISOString(),
        body: descripcion
    });
    return `${baseUrl}?${params.toString()}`;
}

const escaparTextoICal = (texto) => String(texto ?? '')
    .replace(/\\/g, '\\\\')
    .replace(/\r?\n/g, '\\n')
    .replace(/([,;])/g, '\\$1');

const escaparHtml = (texto) => String(texto ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

function generarContenidoICS({ inicio, fin, resumen, descripcion }) {
    const formatICalDate = (dateStr) => {
        const date = new Date(dateStr);
        if (Number.isNaN(date.getTime())) {
            throw new Error('La fecha del turno no es válida.');
        }
        return date.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z');
    };

    return [
        'BEGIN:VCALENDAR',
        'VERSION:2.0',
        'PRODID:-//Centro de Estetica//Sistema de Turnos//ES',
        'CALSCALE:GREGORIAN',
        'METHOD:REQUEST',
        'BEGIN:VEVENT',
        `UID:${randomUUID()}@centroestetica.com`,
        `DTSTAMP:${formatICalDate(new Date())}`,
        `DTSTART:${formatICalDate(inicio)}`,
        `DTEND:${formatICalDate(fin)}`,
        `SUMMARY:${escaparTextoICal(resumen)}`,
        `DESCRIPTION:${escaparTextoICal(descripcion)}`,
        'STATUS:CONFIRMED',
        'END:VEVENT',
        'END:VCALENDAR'
    ].join('\r\n');
}

export async function enviarCorreoConCalendarioLocal(turnoData, servicio, profesional, clienteEmail, { modificado = false } = {}) {
    try {
        const nombreProfesional = [profesional.nombre, profesional.apellido].filter(Boolean).join(' ');
        const resumenEvento = `Turno: ${servicio.nombre} con ${nombreProfesional}`;
        const descripcionEvento = `${modificado ? 'Reserva modificada' : 'Reserva confirmada'} en nuestro centro de estética.\nServicio: ${servicio.nombre}\nProfesional: ${nombreProfesional}`;
        const servicioHtml = escaparHtml(servicio.nombre);
        const profesionalHtml = escaparHtml(nombreProfesional);
        const fechaHoraLocal = new Intl.DateTimeFormat('es-AR', {
            dateStyle: 'long',
            timeStyle: 'short',
            timeZone: 'America/Argentina/Buenos_Aires'
        }).format(new Date(turnoData.fecha_hora_inicio));

        // Generamos los links web
        const linkGoogle = generarEnlaceGoogleCalendar({
            inicio: turnoData.fecha_hora_inicio,
            fin: turnoData.fecha_hora_fin,
            resumen: resumenEvento,
            descripcion: descripcionEvento
        });

        const linkOutlook = generarEnlaceOutlook({
            inicio: turnoData.fecha_hora_inicio,
            fin: turnoData.fecha_hora_fin,
            resumen: resumenEvento,
            descripcion: descripcionEvento
        });

        const icsContent = generarContenidoICS({
            inicio: turnoData.fecha_hora_inicio,
            fin: turnoData.fecha_hora_fin,
            resumen: resumenEvento,
            descripcion: descripcionEvento
        });

        // HTML del correo con botones modernos
        const htmlContent = `
            <!DOCTYPE html>
            <html lang="es">
            <head>
                <meta charset="UTF-8">
                <meta name="viewport" content="width=device-width, initial-scale=1.0">
                <title>${modificado ? 'Turno modificado' : 'Turno confirmado'}</title>
            </head>
            <body style="font-family: Arial, sans-serif; color: #333; margin: 0; padding: 20px;">
            <div style="max-width: 600px; margin: 0 auto; padding: 20px; border: 1px solid #e0e0e0; border-radius: 8px;">
                <h2 style="color: #ff6b81; text-align: center;">${modificado ? '¡Tu turno fue modificado!' : '¡Turno Confirmado!'}</h2>
                <p>${modificado ? 'El centro modificó tu turno. Estos son los datos actualizados:' : 'Hola, tu turno ha sido reservado con éxito en nuestro centro.'}</p>
                
                <div style="background-color: #f9f9f9; padding: 15px; border-radius: 6px; margin: 20px 0;">
                    <p style="margin: 5px 0;"><strong>Servicio:</strong> ${servicioHtml}</p>
                    <p style="margin: 5px 0;"><strong>Profesional:</strong> ${profesionalHtml}</p>
                    <p style="margin: 5px 0;"><strong>Fecha y Hora (Buenos Aires):</strong> ${escaparHtml(fechaHoraLocal)}</p>
                </div>

                ${modificado ? '<p>Si agregaste el turno anterior a tu calendario, eliminá ese evento antes de agregar el actualizado.</p>' : ''}
                <p style="text-align: center; font-weight: bold; margin-bottom: 15px;">Agéndalo en tu calendario con un clic:</p>
                
                <div style="text-align: center; margin-bottom: 25px;">
                    <a href="${escaparHtml(linkGoogle)}" target="_blank" rel="noopener noreferrer" style="background-color: #4285F4; color: white; padding: 10px 20px; text-decoration: none; border-radius: 5px; font-weight: bold; display: inline-block; margin: 5px;">📅 Agregar a Google Calendar</a>
                    <a href="${escaparHtml(linkOutlook)}" target="_blank" rel="noopener noreferrer" style="background-color: #0078D4; color: white; padding: 10px 20px; text-decoration: none; border-radius: 5px; font-weight: bold; display: inline-block; margin: 5px;">📆 Agregar a Outlook</a>
                </div>

                <p style="font-size: 12px; color: #777; text-align: center;">También puedes abrir el archivo <strong>turno.ics</strong> adjunto en este correo.</p>
            </div>
            </body>
            </html>
        `;

        await enviarCorreo({
            destinatario: clienteEmail,
            asunto: modificado ? 'Tu turno fue modificado' : '¡Turno confirmado - Agéndalo en tu calendario!',
            html: htmlContent, // <--- Usamos HTML en lugar de texto plano
            attachments: [
                {
                    filename: 'turno.ics',
                    content: icsContent,
                    contentType: 'text/calendar; charset=utf-8; method=REQUEST'
                }
            ]
        });

        console.log(`[Email Service] Correo de ${modificado ? 'modificación' : 'confirmación'} enviado con éxito.`);
        return { success: true };

    } catch (error) {
        console.error('[Email Service Error] No se pudo enviar el correo:', error.message);
        return { success: false, error: `No se pudo enviar el correo de ${modificado ? 'modificación' : 'confirmación'}.` };
    }
}