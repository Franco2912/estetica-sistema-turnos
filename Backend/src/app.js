import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import path from 'node:path';

// Importar función de asociaciones
import { inicializarAsociaciones } from './db/models/asociaciones.js';

// Importar Rutas del Chatbot
import chatbotRoutes from './routes/chatbot.route.js';
import telegramRoutes from './routes/telegram.route.js';
import telegramRegistrationRoutes from './routes/telegram-registration.route.js';

// Importar Rutas existentes
import authRoutes from './routes/auth.route.js';
import centroRoutes from './routes/centro.route.js';
import servicioRoutes from './routes/servicio.route.js';
import profesionalRoutes from './routes/profesional.route.js';
import disponibilidadRoutes from './routes/disponibilidad.route.js';
import turnoRoutes from './routes/turno.route.js';
import usuarioRoutes from './routes/usuario.route.js';

dotenv.config();

const app = express();

// Middlewares globales
app.use(cors());
app.use('/webhooks/telegram', telegramRoutes);
app.use(express.json());

// Middleware para acceder a archivos guardados en la carpeta "uploads"
app.use('/uploads', express.static(path.resolve('uploads')));

// Inicializar relaciones de los modelos de Sequelize
inicializarAsociaciones();

// Registro de Rutas del Chatbot
app.use('/api/chatbot', chatbotRoutes);
app.use('/api/telegram/registrations', telegramRegistrationRoutes);

// Registro de Rutas API REST
app.use('/api/auth', authRoutes);
app.use('/api/centros', centroRoutes);
app.use('/api/servicios', servicioRoutes);
app.use('/api/profesionales', profesionalRoutes);
app.use('/api/disponibilidades', disponibilidadRoutes);
app.use('/api/turnos', turnoRoutes);
app.use('/api/usuarios', usuarioRoutes);

// Endpoint de prueba / Healthcheck
app.get('/api/health', (req, res) => {
    res.json({ status: 'ok', mensaje: 'API Multitenant corriendo correctamente' });
});

// Manejo global de errores
app.use((err, req, res, next) => {
    if (err.type === 'entity.parse.failed') {
        return res.status(400).json({
            success: false,
            message: 'El cuerpo de la solicitud no es JSON válido. Envíe el objeto JSON sin serializarlo dos veces.'
        });
    }

    const esViolacionUnica =
        err.name === 'SequelizeUniqueConstraintError' ||
        err.original?.code === '23505' ||
        err.parent?.code === '23505' ||
        (Array.isArray(err.errors) &&
            err.errors.some(({ validatorKey }) => validatorKey === 'not_unique'));

    if (esViolacionUnica) {
        console.warn('Conflicto por registro duplicado:', {
            name: err.name,
            constraint: err.original?.constraint || err.parent?.constraint
        });
        return res.status(409).json({
            success: false,
            error: 'Ya existe un registro con uno de los valores únicos enviados.'
        });
    }

    const statusCode = Number.isInteger(err.statusCode) ? err.statusCode : 500;
    console.error("Error no controlado:", err.message);
    res.status(statusCode).json({
        success: false,
        message: statusCode === 503
            ? 'El servicio solicitado no está disponible temporalmente.'
            : 'Ocurrió un error interno en el servidor',
        error: err.message
    });
});

export default app;
