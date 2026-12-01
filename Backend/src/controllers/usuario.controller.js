import bcrypt from 'bcryptjs';
import UsuarioRepository from '../repositories/usuario.repository.js';

/**
 * Obtener todos los usuarios del centro actual
 */
export const obtenerUsuarios = async (req, res) => {
    const centroId = req.centroId;
    const usuarios = await UsuarioRepository.obtenerTodosPorCentro(centroId);

    return res.status(200).json({
        status: 'Completado',
        data: usuarios
    });
};

/**
 * Obtener un usuario específico por su ID (inyectado previamente por el middleware)
 */
export const obtenerUsuarioPorId = async (req, res) => {
    const usuario = req.recursoEncontrado.get({ plain: true });
    delete usuario.password_hash; // Seguridad: nunca exponemos el hash

    return res.status(200).json({
        status: 'Completado',
        data: usuario
    });
};

/**
 * Buscar un usuario por email dentro del centro
 */
export const obtenerUsuarioPorEmail = async (req, res) => {
    const centroId = req.centroId;
    const { email } = req.params;

    const usuario = await UsuarioRepository.buscarPorEmail(email, centroId);

    if (!usuario) {
        return res.status(404).json({
            status: 'error',
            message: 'Usuario no encontrado'
        });
    }

    const usuarioPlain = usuario.get({ plain: true });
    delete usuarioPlain.password_hash;

    return res.status(200).json({
        status: 'Completado',
        data: usuarioPlain
    });
};

/**
 * Crear un nuevo usuario hasheando su contraseña
 */
export const crearUsuario = async (req, res) => {
    try {
        const centroId = req.centroId;
        const { nombre, email, password, telefono } = req.body;

        const passwordHash = await bcrypt.hash(password, 10);

        const usuarioCreado = await UsuarioRepository.crear({
            nombre,
            email,
            telefono,
            password_hash: passwordHash,
            rol: 'CLIENTE',
            centro_id: centroId
        });

        const usuarioPlain = usuarioCreado.toJSON();
        delete usuarioPlain.password_hash;

        return res.status(201).json({
            status: 'Completado',
            data: usuarioPlain
        });

    } catch (error) {
        console.error('Error al crear usuario:', error);

        if (error.name === 'SequelizeUniqueConstraintError') {
            return res.status(409).json({
                error: 'Ya existe un usuario con esos datos.'
            });
        }

        return res.status(500).json({
            error: 'Error interno al crear usuario.'
        });
    }
};

/**
 * Actualizar datos de un usuario existente
 */
export const actualizarUsuario = async (req, res) => {
    try {
        const usuario = req.recursoEncontrado;

        // Este módulo solo administra cuentas CLIENTE
        if (usuario.rol !== 'CLIENTE') {
            return res.status(403).json({
                error: 'No tiene permisos para modificar este usuario.'
            });
        }

        const { nombre, email, telefono, activo, password } = req.body;

        // Lista explícita de campos modificables
        const datosActualizados = {};

        if (nombre !== undefined) datosActualizados.nombre = nombre;
        if (email !== undefined) datosActualizados.email = email;
        if (telefono !== undefined) datosActualizados.telefono = telefono;
        if (activo !== undefined) datosActualizados.activo = activo;

        // Si cambia la contraseña, generar un nuevo hash
        if (password !== undefined) {
            datosActualizados.password_hash =
                await bcrypt.hash(password, 10);
        }

        const usuarioActualizado =
            await UsuarioRepository.actualizar(
                usuario.id,
                req.centroId,
                datosActualizados
            );

        const usuarioPlain = usuarioActualizado.toJSON();
        delete usuarioPlain.password_hash;

        return res.status(200).json({
            status: 'Completado',
            data: usuarioPlain
        });

    } catch (error) {
        console.error('Error al actualizar usuario:', error);

        if (error.name === 'SequelizeUniqueConstraintError') {
            return res.status(409).json({
                error: 'Ya existe un usuario con esos datos.'
            });
        }

        return res.status(500).json({
            error: 'Error interno al actualizar usuario.'
        });
    }
};

/**
 * Eliminar un usuario con manejo seguro de restricciones de base de datos
 */
export const eliminarUsuario = async (req, res) => {
    const centroId = req.centroId;

    try {
        await UsuarioRepository.eliminar(req.recursoEncontrado.id, centroId);
    } catch (error) {
        if (error.name === 'SequelizeForeignKeyConstraintError') {
            return res.status(409).json({
                status: 'error',
                message: 'No se puede eliminar el usuario porque tiene registros asociados (ej: turnos).'
            });
        }
        throw error; // Re-lanza para que lo atrape el manejador global si ocurre otra cosa
    }

    // Usamos 204 puro (estándar REST) o podemos devolver un JSON de éxito. 
    // Como mantuvimos el contrato estandarizado, un 200 con mensaje JSON suele ser muy cómodo para el Frontend:
    return res.status(200).json({
        status: 'Completado',
        message: 'Usuario eliminado correctamente'
    });
};