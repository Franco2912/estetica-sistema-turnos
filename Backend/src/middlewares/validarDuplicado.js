import { col, fn, Op, where } from 'sequelize';

/**
 * Middleware genérico para prevenir duplicados en campos únicos para cualquier modelo.
 * 
 * @param {Object} Modelo - El modelo de Sequelize (ej: Centro, Usuario, Servicio)
 * @param {Array<string>} campos - Array con los nombres de los campos a validar (ej: ['email', 'slug'])
 */
export const validarDuplicado = (Modelo, campos = []) => {
    return async (req, res, next) => {
        try {
            // Solo aplicar en métodos que envían datos (POST, PUT, PATCH)
            if (!['POST', 'PUT', 'PATCH'].includes(req.method)) {
                return next();
            }

            const idActual = req.params.id;

            for (const campo of campos) {
                const valor = req.body?.[campo];

                // Si el campo viene en el body, procedemos a validar
                if (valor !== undefined && valor !== null && valor !== '') {
                    // Normalizamos si es un texto (opcional: lowercase y trim)
                    const valorNormalizado = typeof valor === 'string' ? valor.toLowerCase().trim() : valor;
                    req.body[campo] = valorNormalizado; // Guardamos el valor limpio en el body

                    // Construimos la condición de búsqueda básica
                    const condiciones = [];

                    if (Modelo.rawAttributes?.centro_id && req.centroId !== undefined) {
                        condiciones.push({ centro_id: req.centroId });
                    }

                    // Si es una actualización (PUT/PATCH), excluimos el ID actual para evitar falsos positivos
                    if ((req.method === 'PUT' || req.method === 'PATCH') && idActual) {
                        condiciones.push({ id: { [Op.ne]: idActual } });
                    }

                    // Buscamos si ya existe el registro en la base de datos
                    condiciones.push(
                        typeof valorNormalizado === 'string'
                            ? where(fn('LOWER', col(campo)), valorNormalizado)
                            : { [campo]: valorNormalizado }
                    );
                    const registroExistente = await Modelo.findOne({
                        where: { [Op.and]: condiciones }
                    });

                    if (registroExistente) {
                        const nombreModelo = Modelo.name || 'Recurso';
                        return res.status(409).json({
                            success: false,
                            error: `El valor '${valor}' para el campo '${campo}' ya se encuentra registrado en ${nombreModelo}.`
                        });
                    }
                }
            }

            next();
        } catch (error) {
            console.error(`Error en validación de duplicados para ${Modelo.name}:`, error);
            return res.status(500).json({
                success: false,
                error: 'Error interno al validar la unicidad de los datos.',
                detalle: error.message
            });
        }
    };
};