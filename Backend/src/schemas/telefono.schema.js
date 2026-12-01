import Joi from 'joi';

export const telefonoInternacionalSchema = Joi.string()
    .trim()
    .max(50)
    .pattern(/^\+[0-9\s().-]+$/)
    .custom((telefono, helpers) => {
        const cantidadDigitos = telefono.replace(/\D/g, '').length;
        if (cantidadDigitos < 8 || cantidadDigitos > 15) {
            return helpers.error('telefono.digitos');
        }
        return telefono;
    })
    .messages({
        'string.pattern.base': 'Incluye el código de país y el código de área, por ejemplo +54 11 2866 1809.',
        'telefono.digitos': 'El teléfono debe tener entre 8 y 15 dígitos, incluyendo el código de país y el código de área.'
    });
