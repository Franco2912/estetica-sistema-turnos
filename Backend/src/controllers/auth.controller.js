import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { Op, col, fn, where } from 'sequelize';
import UsuarioRepository from '../repositories/usuario.repository.js';
import { Centro } from '../db/models/centro.js';
import { Usuario } from '../db/models/usuario.js';

/**
 * Registro de nuevos usuarios (Clientes o Administradores)
 */
export const registrar = async (req, res) => {
    try {
        const { nombre, email, password, telefono, rol } = req.body;

        // El centroId puede provenir de req.centroId (vía tenant.middleware) o del token del usuario
        const centroId = req.centroId || (req.usuario ? req.usuario.centro_id : null);

        // 1. Encriptar la contraseña
        const salt = await bcrypt.genSalt(10);
        const passwordHash = await bcrypt.hash(password, salt);

        // 2. Determinar el rol (Por defecto CLIENTE a menos que un ADMIN cree otra cuenta)
        let rolAsignado = 'CLIENTE';
        if (rol && req.usuario && ['SUPERADMIN', 'ADMIN_CENTRO'].includes(req.usuario.rol)) {
            rolAsignado = rol;
        }

        // 3. Crear el usuario
        const nuevoUsuario = await UsuarioRepository.crear({
            nombre,
            email,
            password_hash: passwordHash,
            telefono,
            rol: rolAsignado,
            centro_id: centroId
        });

        // 4. Retornar respuesta sin la contraseña encriptada
        const { password_hash, ...usuarioSinPassword } = nuevoUsuario.toJSON();

        return res.status(201).json({
            mensaje: 'Usuario registrado con éxito.',
            usuario: usuarioSinPassword
        });

    } catch (error) {
        return res.status(500).json({
            error: 'Error interno al registrar el usuario.',
            detalle: error.message
        });
    }
};


/**
 * Registro público de clientes dentro de un centro
 */
export const registrarCliente = async (req, res) => {
    try {
        const { nombre, email, password, telefono } = req.body;
        const { slug } = req.params;

        // 1. Buscar el centro por su slug
        const centro = await Centro.findOne({
            where: {
                slug,
                activo: true
            }
        });

        if (!centro) {
            return res.status(404).json({
                error: 'Centro no encontrado o inactivo.'
            });
        }

        // 2. Verificar si el email ya existe dentro del centro
        const usuarioExistente =
            await UsuarioRepository.buscarPorEmailYCentro(
                email,
                centro.id
            );

        if (usuarioExistente) {
            return res.status(409).json({
                error: 'El email ya está registrado en este centro.'
            });
        }

        // 3. Encriptar la contraseña
        const passwordHash = await bcrypt.hash(password, 10);

        // 4. Crear el usuario como CLIENTE
        const nuevoUsuario = await UsuarioRepository.crear({
            nombre,
            email,
            password_hash: passwordHash,
            telefono,
            rol: 'CLIENTE',
            centro_id: centro.id
        });

        // 5. Excluir la contraseña de la respuesta
        const { password_hash, ...usuarioSinPassword } =
            nuevoUsuario.toJSON();

        return res.status(201).json({
            mensaje: 'Cliente registrado con éxito.',
            usuario: usuarioSinPassword
        });

    } catch (error) {
        console.error('Error al registrar cliente:', error);

        // Manejar emails duplicados por restricción de la BD
        if (error.name === 'SequelizeUniqueConstraintError') {
            return res.status(409).json({
                error: 'El email ya está registrado en este centro.'
            });
        }

        return res.status(500).json({
            error: 'Error interno al registrar el cliente.'
        });
    }
};


/**
 * Inicio de Sesión y Generación de Token JWT
 */

const responderLogin = async (res, usuario, password) => {
    const credencialesInvalidas = {
        error: 'Credenciales inválidas.'
    };

    if (!usuario) {
        return res.status(401).json(credencialesInvalidas);
    }

    const passwordValida = await bcrypt.compare(
        password,
        usuario.password_hash
    );

    if (!passwordValida) {
        return res.status(401).json(credencialesInvalidas);
    }

    if (!usuario.activo) {
        return res.status(403).json({
            error: 'La cuenta está desactivada.'
        });
    }

    if (usuario.centro_id !== null &&
        usuario.centro?.activo === false) {
        return res.status(403).json({
            error: 'El centro está desactivado.'
        });
    }

    if (!process.env.JWT_SECRET) {
        throw new Error('JWT_SECRET no configurado');
    }

    const payload = {
        id: usuario.id,
        nombre: usuario.nombre,
        email: usuario.email,
        rol: usuario.rol,
        centro_id: usuario.centro_id
    };

    const token = jwt.sign(
        payload,
        process.env.JWT_SECRET,
        { expiresIn: '8h' }
    );

    return res.status(200).json({
        mensaje: 'Inicio de sesión exitoso.',
        token,
        usuario: {
            id: usuario.id,
            nombre: usuario.nombre,
            email: usuario.email,
            rol: usuario.rol,
            centro_id: usuario.centro_id,
            centro: usuario.centro?.nombre ?? null
        }
    });
};

export const loginSuperAdmin = async (req, res) => {
    try {
        const { email, password } = req.body;

        const usuario =
            await UsuarioRepository.buscarSuperAdminPorEmail(email);

        return await responderLogin(res, usuario, password);
    } catch (error) {
        console.error('Error en login SuperAdmin:', error);
        return res.status(500).json({
            error: 'Error interno al iniciar sesión.'
        });
    }
};

export const loginCentro = async (req, res) => {
    try {
        const { email, password } = req.body;
        const { slug } = req.params;

        const centro = await Centro.findOne({
            where: { slug, activo: true }
        });

        if (!centro) {
            return res.status(401).json({
                error: 'Credenciales inválidas.'
            });
        }

        const usuario =
            await UsuarioRepository.buscarPorEmailYCentro(
                email,
                centro.id
            );

        if (usuario?.rol === 'SUPERADMIN') {
            return res.status(401).json({
                error: 'Credenciales inválidas.'
            });
        }

        return await responderLogin(res, usuario, password);
    } catch (error) {
        console.error('Error en login de centro:', error);
        return res.status(500).json({
            error: 'Error interno al iniciar sesión.'
        });
    }
};


/**
 * Obtener perfil del usuario autenticado actual
 */
export const obtenerPerfil = async (req, res) => {
    try {
        const usuario = await UsuarioRepository.buscarPorId(req.usuario.id);
        if (!usuario) {
            return res.status(404).json({ error: 'Usuario no encontrado.' });
        }
        return res.json(usuario);
    } catch (error) {
        return res.status(500).json({
            error: 'Error al obtener el perfil de usuario.',
            detalle: error.message
        });
    }
};

export const actualizarPerfilCliente = async (req, res) => {
    try {
        const usuario = await UsuarioRepository.buscarPorId(req.usuario.id, req.centroId);
        if (!usuario || usuario.rol !== 'CLIENTE') {
            return res.status(404).json({ error: 'Perfil de cliente no encontrado.' });
        }

        const datosActualizados = {
            nombre: req.body.nombre.trim(),
            email: req.body.email.trim().toLowerCase(),
            telefono: req.body.telefono.trim()
        };
        const usuarioDuplicado = await Usuario.findOne({
            where: {
                centro_id: req.centroId,
                id: { [Op.ne]: usuario.id },
                [Op.or]: [
                    where(fn('LOWER', col('email')), datosActualizados.email),
                    { telefono: datosActualizados.telefono }
                ]
            }
        });

        if (usuarioDuplicado) {
            return res.status(409).json({
                error: 'El correo electrónico o teléfono ya está registrado en este centro.'
            });
        }

        const usuarioActualizado = await usuario.update(datosActualizados);
        const datosPerfil = usuarioActualizado.toJSON();
        delete datosPerfil.password_hash;

        return res.status(200).json({
            status: 'success',
            data: datosPerfil
        });
    } catch (error) {
        console.error('Error al actualizar el perfil del cliente:', error);

        if (error.name === 'SequelizeUniqueConstraintError') {
            return res.status(409).json({
                error: 'El correo electrónico ya está registrado en este centro.'
            });
        }

        return res.status(500).json({
            error: 'Error al actualizar el perfil del cliente.'
        });
    }
};