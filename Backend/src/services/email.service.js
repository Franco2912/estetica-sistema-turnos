import nodemailer from 'nodemailer';
import 'dotenv/config';

// Función reutilizable para enviar correos
export const enviarCorreo = async ({
    destinatario,
    asunto,
    html,
    attachments = []
}) => {
    const emailUser = process.env.EMAIL_USER?.trim();
    const emailAppPassword = process.env.EMAIL_APP_PASSWORD?.trim();
    const missingConfig = [
        !emailUser && 'EMAIL_USER',
        !emailAppPassword && 'EMAIL_APP_PASSWORD'
    ].filter(Boolean);

    if (missingConfig.length > 0) {
        throw new Error(`Falta configurar Gmail: ${missingConfig.join(', ')}.`);
    }

    const transporter = nodemailer.createTransport({
        service: 'gmail',
        auth: {
            user: emailUser,
            pass: emailAppPassword
        }
    });

    const info = await transporter.sendMail({
        from: `"Sistema de Turnos" <${emailUser}>`,
        to: destinatario,
        subject: asunto,
        html,
        attachments
    });

    return info;
};