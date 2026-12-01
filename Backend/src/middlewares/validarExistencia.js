import { Servicio } from '../db/models/index.js';
/**
 * Middleware genérico para verificar si un registro existe en la base de datos por su ID.
 * Compatible con cualquier modelo de Sequelize.
 * 
 * @param {Object} Modelo - El modelo de Sequelize (ej: Servicio, Profesional, Usuario)
 * @param {string} paramName - El nombre del parámetro en la URL (por defecto es 'id')
 */
export const validarExistencia = (Modelo, paramName = 'id') => {
    return async (req, res, next) => {
        try {
            const id = req.params[paramName];

            // 1. Validar que el ID sea un número entero válido
            if (!id || isNaN(Number(id))) {
                return res.status(400).json({
                    error: `El parámetro '${paramName}' debe ser un ID numérico válido.`
                });
            }

            // 2. Buscar en la base de datos usando findByPk (Primary Key) de Sequelize
            // Buscar el recurso dentro del centro autorizado
            const condiciones = {id};

            // Los modelos que pertenecen a un centro deben filtrarse por tenant
            if (Modelo.rawAttributes.centro_id) {
                if (!req.centroId) {
                    return res.status(403).json({
                        error: 'No hay un centro autorizado para esta operación.'
                    });
                }

                condiciones.centro_id = req.centroId;
            }

            const instancia = await Modelo.findOne({
                where: condiciones
            });

            // 3. Si no existe, cortamos la ejecución con un 404
            if (!instancia) {
                const nombreModelo = Modelo.name || 'Recurso';
                return res.status(404).json({
                    error: `El recurso con id ${id} en '${nombreModelo}' no existe.`
                });
            }

            // 4. Inyectamos la instancia encontrada en el objeto req 
            // por si el controlador quiere usarla directamente sin volver a buscarla
            req.recursoEncontrado = instancia;

            next();
        } catch (error) {
            console.error(`Error de validación en el modelo ${Modelo.name}:`, error);
            return res.status(500).json({ error: 'Error del servidor' });
        }
    };
};

/**
 * Middleware específico para verificar si un email ya está registrado en el centro actual.
 */
import { col, fn, Op, where } from 'sequelize';
import { Usuario } from '../db/models/usuario.js';

const construirCondicionUnicidad = (req) => {
    const where = { centro_id: req.centroId };
    if (req.params?.id) {
        where.id = { [Op.ne]: req.params.id };
    }
    return where;
};

export const validarEmailExistente = (Modelo = Usuario) => async (req, res, next) => {
    try {
        if (req.method === 'GET' && Modelo === Usuario) {
            const email = (req.params.email || req.query.email || '').trim().toLowerCase();
            if (!email) {
                return res.status(400).json({
                    success: false,
                    error: 'Debe proporcionar un correo electrónico.'
                });
            }

            const usuario = await Usuario.findOne({
                where: { email, centro_id: req.centroId }
            });
            if (!usuario) {
                return res.status(404).json({
                    success: false,
                    error: 'El usuario con ese correo electrónico no existe.'
                });
            }

            req.usuarioEncontrado = usuario;
            return next();
        }

        if (!['POST', 'PUT', 'PATCH'].includes(req.method)) {
            return next();
        }

        const email = req.body?.email;
        if (email === undefined || email === null || email === '') {
            return next();
        }

        const emailNormalizado = email.trim().toLowerCase();
        req.body.email = emailNormalizado;
        const existente = await Modelo.findOne({
            where: {
                [Op.and]: [
                    where(fn('LOWER', col('email')), emailNormalizado),
                    construirCondicionUnicidad(req)
                ]
            }
        });

        if (existente) {
            return res.status(409).json({
                success: false,
                error: 'El correo electrónico ya se encuentra registrado en este centro.'
            });
        }

        next();
    } catch (error) {
        return res.status(500).json({
            success: false,
            error: 'Error al validar el correo electrónico.',
            detalle: error.message
        });
    }
};

export const validarTelefonoExistente = (Modelo = Usuario) => async (req, res, next) => {
    try {
        if (!['POST', 'PUT', 'PATCH'].includes(req.method)) {
            return next();
        }

        const telefono = req.body?.telefono;
        if (telefono === undefined || telefono === null || telefono === '') {
            return next();
        }

        const telefonoNormalizado = telefono.trim();
        req.body.telefono = telefonoNormalizado;
        const existente = await Modelo.findOne({
            where: {
                [Op.and]: [
                    where(fn('TRIM', col('telefono')), telefonoNormalizado),
                    construirCondicionUnicidad(req)
                ]
            }
        });

        if (existente) {
            return res.status(409).json({
                success: false,
                error: 'El número de teléfono ya está en uso en este centro.'
            });
        }

        next();
    } catch (error) {
        return res.status(500).json({
            success: false,
            error: 'Error al validar el número de teléfono.',
            detalle: error.message
        });
    }
};


export const validarServiciosExistente = async (req, res, next) => {
    const servicios = req.body?.servicios;
    if (!Array.isArray(servicios) || servicios.length === 0) {
        return next();
    }

    try {
        const encontrados = await Servicio.findAll({
            attributes: ['id'],
            where: {
                id: servicios,
                centro_id: req.centroId
            }
        });
        const idsEncontrados = new Set(encontrados.map(servicio => servicio.id));
        const idsInvalidos = servicios.filter(id => !idsEncontrados.has(id));

        if (idsInvalidos.length > 0) {
            return res.status(400).json({
                success: false,
                error: 'Uno o más servicios no existen o no pertenecen a este centro.',
                servicios_invalidos: idsInvalidos
            });
        }

        next();
    } catch (error) {
        console.error('Error al validar los servicios del profesional:', error);
        return res.status(500).json({
            success: false,
            error: 'No se pudieron validar los servicios del profesional.'
        });
    }
};
