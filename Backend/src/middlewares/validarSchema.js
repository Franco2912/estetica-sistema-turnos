/**
 * Valida un objeto de datos contra un Schema de Joi.
 * 
 * @param {Object} schema - El schema de Joi
 * @param {Object} data - Los datos a validar
 * @returns {Object} Objeto que contiene el error (si lo hay) y el valor procesado
 */
export const genericSchemaValidator = (schema, data) => {
    // Validación con Joi, abortEarly: false para obtener todos los errores
    const { error, value } = schema.validate(data, { abortEarly: false });
    return { error, value };
};

/**
 * Middleware genérico para Express que valida el req.body de cualquier entidad.
 * 
 * @param {Object} schema - El schema de Joi a utilizar
 */
export const validarSchema = (schema) => {
    return (req, res, next) => {
        const { error, value } = genericSchemaValidator(schema, req.body);

        if (error) {
            const errorMessages = error.details.map(detail => detail.message);
            return res.status(400).json({ errors: errorMessages });
        }

        // Actualizamos el req.body con los valores limpios y procesados por Joi
        req.body = value;
        next();
    };
};