import { Centro } from '../db/models/centro.js';

/**
 * Middleware para identificar el centro (tenant) correspondiente a la petición.
 */
export const extraerCentroId = async (req, res, next) => {
    try {
        const usuario = req.usuario;
        const slug = req.params.slug;

        // 1. Las rutas protegidas requieren un usuario autenticado
        if (!usuario) {
            return res.status(401).json({
                error: 'Debe iniciar sesión.'
            });
        }

        // 2. Identificar el centro solicitado mediante el slug
        let centroPorSlug = null;

        if (slug) {
            centroPorSlug = await Centro.findOne({
                where: { slug, activo: true }
            });

            if (!centroPorSlug) {
                return res.status(404).json({
                    error: 'Centro no encontrado o inactivo.'
                });
            }
        }

        let centroId;

        // 3. El SUPERADMIN puede seleccionar un centro
        if (usuario.rol === 'SUPERADMIN') {
            centroId =
                centroPorSlug?.id ??
                req.body?.centro_id ??
                req.query.centro_id ??
                req.headers['x-centro-id'];
        } else {
            // 4. Los usuarios normales solo pueden usar su propio centro
            centroId = usuario.centro_id;

            if (!centroId) {
                return res.status(403).json({
                    error: 'El usuario no tiene un centro asignado.'
                });
            }

            // Si la URL contiene un slug, debe coincidir con su centro
            if (
                centroPorSlug &&
                Number(centroPorSlug.id) !== Number(centroId)
            ) {
                return res.status(403).json({
                    error: 'No tiene permisos para acceder a este centro.'
                });
            }

            // Rechazar intentos de seleccionar otro centro por header
            const centroHeader = req.headers['x-centro-id'];

            if (
                centroHeader !== undefined &&
                Number(centroHeader) !== Number(centroId)
            ) {
                return res.status(403).json({
                    error: 'No tiene permisos para acceder a este centro.'
                });
            }
        }

        // 5. Validar el ID del centro
        const centroIdNumerico = Number(centroId);

        if (
            !Number.isSafeInteger(centroIdNumerico) ||
            centroIdNumerico <= 0
        ) {
            return res.status(400).json({
                error: 'Debe especificar un centro válido.'
            });
        }

        // 6. Comprobar que el centro exista y esté activo
        const centro = await Centro.findOne({
            where: {
                id: centroIdNumerico,
                activo: true
            }
        });

        if (!centro) {
            return res.status(404).json({
                error: 'Centro no encontrado o inactivo.'
            });
        }

        // 7. Establecer el contexto autorizado
        req.centroId = centro.id;

        next();

    } catch (error) {
        console.error('Error en extraerCentroId:', error);

        return res.status(500).json({
            error: 'Error al identificar el centro.'
        });
    }
};

export const validarCentroExistente = async (req, res, next) => {
    const centro = await Centro.findByPk(req.centroId);

    if (!centro) {
        return res.status(404).json({
            error: `No existe un centro/negocio con ID ${req.centroId}.`
        });
    }

    next();
};

/**
 * Middleware estricto para asegurar que la petición contenga un centro_id válido.
 * Utilizar en rutas públicas que requieran obligatoriamente contexto de un negocio.
 */
export const requerirCentro = (req, res, next) => {
    if (!req.centroId && (!req.usuario || req.usuario.rol !== 'SUPERADMIN')) {
        return res.status(400).json({
            error: 'Debe especificar el centro o negocio para realizar esta operación.'
        });
    }
    next();
};