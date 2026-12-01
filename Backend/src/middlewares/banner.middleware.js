import multer from 'multer';
import { actualizarConfiguracionCentroSchema } from '../schemas/centro.schema.js';

const formatosPermitidos = [
    'image/jpeg',
    'image/png',
    'image/webp'
];

const almacenamiento = multer.memoryStorage();

export const subirBanner = multer({
    storage: almacenamiento,

    limits: {
        fileSize: 5 * 1024 * 1024
    },

    fileFilter: (req, file, callback) => {
        if (!formatosPermitidos.includes(file.mimetype)) {
            return callback(
                new Error('Solo se permiten imágenes JPG, PNG o WebP.')
            );
        }

        callback(null, true);
    }
}).single('banner');

export const validarConfiguracionMiCentro = (req, res, next) => {
    const { error, value } = actualizarConfiguracionCentroSchema.validate(
        req.body,
        {
            abortEarly: false,
            allowUnknown: false
        }
    );

    if (error) {
        const soloBanner =
            Boolean(req.file) &&
            error.details.every(
                detalle => detalle.type === 'object.min'
            );

        if (!soloBanner) {
            return res.status(400).json({
                status: 'error',
                message: 'Datos de configuración inválidos',
                errores: error.details.map(detalle => detalle.message)
            });
        }
    }

    req.body = value;
    next();
};

export const manejarErrorBanner = (error, req, res, next) => {
    if (!error) {
        return next();
    }

    if (error instanceof multer.MulterError) {
        return res.status(
            error.code === 'LIMIT_FILE_SIZE' ? 413 : 400
        ).json({
            status: 'error',
            message: error.code === 'LIMIT_FILE_SIZE'
                ? 'El banner no puede superar los 5 MB.'
                : 'Error al subir el banner.'
        });
    }

    return res.status(400).json({
        status: 'error',
        message: error.message
    });
};