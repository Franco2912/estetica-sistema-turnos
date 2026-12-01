import { Servicio } from '../db/models/index.js';

export default class ServicioRepository {
    static async obtenerTodosPorCentro(centroId, soloActivos = false) {
        const condiciones = { centro_id: centroId };

        if (soloActivos) {
            condiciones.activo = true;
        }

        const servicios = await Servicio.findAll({
            where: condiciones
        });

        return servicios.map(servicio => servicio.get({ plain: true }));
    }


    static async obtenerPorId(id) {
        const servicio = await Servicio.findByPk(id);
        return servicio ? servicio.get({ plain: true }) : null;
    }

    static async crear(datosServicio) {
        const nuevoServicio = await Servicio.create(datosServicio);
        return nuevoServicio.get({ plain: true });
    }

    static async actualizar(instancia, datosActualizados) {
        await instancia.update(datosActualizados);
        return instancia.get({ plain: true });
    }

    static async activar(instancia) {
        await instancia.update({ activo: true });
        return instancia.get({ plain: true });
    }

    static async desactivar(instancia) {
        await instancia.update({ activo: false });
        return instancia.get({ plain: true });
    }



    static async obtenerProfesionalesPorServicio(
        servicioId,
        centroId
    ) {
        return await Servicio.findOne({
            where: {
                id: servicioId,
                centro_id: centroId,
                activo: true
            },
            include: [
                {
                    association: 'profesionales',
                    where: {
                        centro_id: centroId,
                        activo: true
                    },
                    through: {
                        attributes: []
                    },
                    required: false
                }
            ]
        });
    }



    // static async eliminar(instancia) {
    //     await instancia.destroy();
    //     return true;
    // }
}
