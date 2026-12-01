import { Router } from 'express';
import {
    crearUsuario,
    actualizarUsuario,
    obtenerUsuarios,
    obtenerUsuarioPorEmail,
    obtenerUsuarioPorId,
    eliminarUsuario
} from '../controllers/usuario.controller.js';

import { extraerCentroId } from '../middlewares/negocio.middleware.js';
import { validarExistencia, validarEmailExistente, validarTelefonoExistente } from '../middlewares/validarExistencia.js';
import { validarDuplicado } from '../middlewares/validarDuplicado.js';
import { validarSchema } from '../middlewares/validarSchema.js';
import { crearUsuarioSchema, actualizarUsuarioSchema } from '../schemas/usuario.schema.js';
import { verificarToken, permitirRoles } from '../middlewares/auth.middleware.js';
import { Usuario } from '../db/models/index.js';

const router = Router();


// Middleware para impedir eliminar usuarios administrativos
const permitirEliminarCliente = (req, res, next) => {
    if (req.recursoEncontrado.rol !== 'CLIENTE') {
        return res.status(403).json({
            error: 'Solo se pueden eliminar usuarios CLIENTE desde este módulo.'
        });
    }

    next();
};



// Todas las rutas de usuarios requieren estar autenticadas y extraer el contexto del centro
router.use(verificarToken, extraerCentroId);

/**
 * @route   GET /api/usuarios
 * @desc    Obtener todos los usuarios del centro actual
 */
router.get('/', permitirRoles('SUPERADMIN', 'ADMIN_CENTRO'), obtenerUsuarios);

/**
 * @route   GET /api/usuarios/:id
 * @desc    Obtener un usuario específico por su ID
 */
router.get('/:id', permitirRoles('SUPERADMIN', 'ADMIN_CENTRO'), validarExistencia(Usuario), obtenerUsuarioPorId);


/**
 * @route   GET /api/usuarios/email/:email
 * @desc    Buscar un usuario específico por su correo electrónico
 */
router.get('/email/:email', permitirRoles('SUPERADMIN', 'ADMIN_CENTRO'), validarEmailExistente(Usuario), obtenerUsuarioPorEmail
);

/**
 * @route   POST /api/usuarios
 * @desc    Crear un nuevo usuario en el centro actual
 */
router.post('/', permitirRoles('SUPERADMIN', 'ADMIN_CENTRO'),
    validarSchema(crearUsuarioSchema), validarDuplicado(Usuario, ['email', 'telefono']), crearUsuario);

/**
 * @route   PUT /api/usuarios/:id
 * @desc    Actualizar un usuario existente
 */
router.put('/:id', permitirRoles('SUPERADMIN', 'ADMIN_CENTRO'), validarSchema(actualizarUsuarioSchema),
    validarExistencia(Usuario), validarDuplicado(Usuario, ['email', 'telefono']), actualizarUsuario);

/**
 * @route   DELETE /api/usuarios/:id
 * @desc    Eliminar un usuario existente
 */

router.delete('/:id', permitirRoles('SUPERADMIN', 'ADMIN_CENTRO'), validarExistencia(Usuario), permitirEliminarCliente, eliminarUsuario);

export default router;