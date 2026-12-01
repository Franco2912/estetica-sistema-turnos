// Escapa caracteres especiales para insertar datos de forma segura en HTML.
const escaparHTML = (valor) => String(valor ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

export const confirmacionTurnoTemplate = ({
    nombreCliente,
    nombreCentro,
    nombreServicio,
    nombreProfesional,
    fecha,
    hora,
    direccion
}) => {
    const cliente = escaparHTML(nombreCliente);
    const centro = escaparHTML(nombreCentro);
    const servicio = escaparHTML(nombreServicio);
    const profesional = escaparHTML(nombreProfesional);
    const fechaTurno = escaparHTML(fecha);
    const horaTurno = escaparHTML(hora);
    const direccionCentro = escaparHTML(direccion);

    return `
    <!DOCTYPE html>
    <html lang="es">
    <head>
        <meta charset="UTF-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>Confirmación de turno</title>
    </head>
    <body style="margin:0;padding:0;background-color:#f1f5f9;font-family:Arial,Helvetica,sans-serif;">

        <table role="presentation" width="100%" cellpadding="0" cellspacing="0"
                style="background-color:#f1f5f9;padding:32px 12px;">
            <tr>
                <td align="center">

                    <table role="presentation" width="100%" cellpadding="0" cellspacing="0"
                            style="max-width:560px;background-color:#ffffff;border-radius:12px;overflow:hidden;">

                        <!-- Encabezado -->
                        <tr>
                            <td align="center" style="background-color:#172b4d;padding:32px 24px;">
                                <h1 style="color:#ffffff;margin:0;font-size:26px;">
                                    Sistema de Turnos
                                </h1>
                                <p style="color:#cbd5e1;margin:10px 0 0;font-size:13px;">
                                    CONFIRMACIÓN DE RESERVA
                                </p>
                            </td>
                        </tr>

                        <!-- Contenido -->
                        <tr>
                            <td style="padding:32px 28px;">

                                <h2 style="color:#16804a;text-align:center;margin:0 0 20px;">
                                    ¡Tu turno está confirmado!
                                </h2>

                                <p style="color:#334155;font-size:15px;line-height:1.7;">
                                    Hola, <strong>${cliente}</strong>.
                                </p>

                                <p style="color:#475569;font-size:15px;line-height:1.7;">
                                    Tu reserva se realizó correctamente.
                                    A continuación encontrarás los detalles de tu turno.
                                </p>

                                <!-- Detalles -->
                                <table role="presentation" width="100%" cellpadding="0" cellspacing="0"
                                        style="background-color:#f8fafc;border-radius:8px;margin:24px 0;">
                                    <tr>
                                        <td style="padding:22px;">

                                            <p style="margin:0 0 14px;color:#334155;font-size:14px;">
                                                <strong>Centro:</strong> ${centro}
                                            </p>

                                            <p style="margin:0 0 14px;color:#334155;font-size:14px;">
                                                <strong>Servicio:</strong> ${servicio}
                                            </p>

                                            <p style="margin:0 0 14px;color:#334155;font-size:14px;">
                                                <strong>Profesional:</strong> ${profesional}
                                            </p>

                                            <p style="margin:0 0 14px;color:#334155;font-size:14px;">
                                                <strong>Fecha:</strong> ${fechaTurno}
                                            </p>

                                            <p style="margin:0 0 14px;color:#334155;font-size:14px;">
                                                <strong>Hora:</strong> ${horaTurno}
                                            </p>

                                            <p style="margin:0;color:#334155;font-size:14px;">
                                                <strong>Dirección:</strong> ${direccionCentro}
                                            </p>

                                        </td>
                                    </tr>
                                </table>

                                <p style="color:#475569;font-size:14px;line-height:1.7;text-align:center;">
                                    ¡Te esperamos! Si necesitás cancelar tu turno,
                                    podés hacerlo desde la aplicación.
                                </p>

                            </td>
                        </tr>

                        <!-- Pie -->
                        <tr>
                            <td align="center" style="background-color:#f8fafc;padding:22px;">
                                <p style="color:#64748b;font-size:12px;margin:0;">
                                    Correo automático enviado por Sistema de Turnos
                                </p>
                                <p style="color:#94a3b8;font-size:11px;margin:8px 0 0;">
                                    Por favor, no respondas a este mensaje.
                                </p>
                            </td>
                        </tr>

                    </table>

                </td>
            </tr>
        </table>

    </body>
    </html>
    `;
};