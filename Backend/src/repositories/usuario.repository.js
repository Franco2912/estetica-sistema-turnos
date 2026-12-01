import { Usuario } from '../db/models/usuario.js';
import { Centro } from '../db/models/centro.js';

export default class UsuarioRepository {
    /**
     * Busca un usuario por su email y opcionalmente filtrado por centro_id.
     */
    static async buscarPorEmail(email, centroId = null) {
        const whereCondition = { email };

        // Si se proporciona centroId, se filtra por ese centro específico
        if (centroId) {
            whereCondition.centro_id = centroId;
        }

        return await Usuario.findOne({
            where: whereCondition,
            include: [
                {
                    model: Centro,
                    as: 'centro',
                    attributes: ['id', 'nombre', 'slug']
                }
            ]
        });
    }

    /**
     * Busca un usuario por su ID y opcionalmente filtrado por centro_id.
     */
    static async buscarPorId(id, centroId = null) {
        const whereCondition = { id };

        if (centroId) {
            whereCondition.centro_id = centroId;
        }

        return await Usuario.findOne({
            where: whereCondition,
            attributes: { exclude: ['password_hash'] },
            include: [
                {
                    model: Centro,
                    as: 'centro',
                    attributes: ['id', 'nombre', 'slug']
                }
            ]
        });
    }


    static async buscarSuperAdminPorEmail(email) {
        return Usuario.findOne({
            where: {
                email,
                rol: 'SUPERADMIN',
                centro_id: null
            }
        });
    }

    static async buscarPorEmailYCentro(email, centroId) {
        return Usuario.findOne({
            where: {
                email,
                centro_id: centroId
            },
            include: [{
                model: Centro,
                as: 'centro',
                attributes: ['id', 'nombre', 'slug']
            }]
        });
    }


    /**
     * Crea un nuevo usuario en la base de datos.
     */
    static async crear(datosUsuario) {
        return await Usuario.create(datosUsuario);
    }

    /**
     * Obtiene todos los usuarios pertenecientes a un centro determinado.
     */
    static async obtenerTodosPorCentro(centroId) {
        return await Usuario.findAll({
            where: { centro_id: centroId },
            attributes: { exclude: ['password_hash'] }
        });
    }

    // Actualiza los datos de un usuario existente.
    static async actualizar(id, centroId, datosActualizados) {
        const usuario = await this.buscarPorId(id, centroId);
        if (!usuario) {
            throw new Error('Usuario no encontrado');
        }
        return await usuario.update(datosActualizados);
    }

    // Elimina un usuario de la base de datos.
    static async eliminar(id, centroId) {
        const usuario = await this.buscarPorId(id, centroId);
        if (!usuario) {
            throw new Error('Usuario no encontrado');
        }

        return await usuario.destroy();
    }
}
