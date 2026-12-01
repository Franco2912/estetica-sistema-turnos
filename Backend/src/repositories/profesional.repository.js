import { Profesional, Servicio } from '../db/models/index.js';

export default class ProfesionalRepository {

    static async obtenerTodosPorCentro(centro_id, soloActivos = false) {
        const condiciones = { centro_id };

        if (soloActivos) {
            condiciones.activo = true;
        }

        const profesionales = await Profesional.findAll({
            where: condiciones,
            include: [
                {
                    model: Servicio,
                    as: 'servicios',
                    through: { attributes: [] },
                    ...(soloActivos && {
                        where: { activo: true },
                        required: false
                    })
                }
            ]

        });

        return profesionales.map(p => p.get({ plain: true }));
    }


    static async obtenerPorId(id, centro_id) {
        const profesional = await Profesional.findOne({
            where: { id, centro_id },
            include: [
                {
                    model: Servicio,
                    as: 'servicios',
                    through: { attributes: [] }
                }
            ]
        });
        return profesional ? profesional.get({ plain: true }) : null;
    }

    static async obtenerTodos(req, res) {
        const { centro_id } = req;
        const profesionales = await ProfesionalRepository.obtenerTodosPorCentro(centro_id);
        return res.status(200).json({ status: 'success', data: profesionales });
    }


    static async crear(datosProfesional) {
        const nuevoProfesional = await Profesional.create(datosProfesional);
        return nuevoProfesional.get({ plain: true });
    }

    static async actualizar(instancia, datosActualizados) {
        await instancia.update(datosActualizados);
        return instancia.get({ plain: true });
    }

    static async desactivar(instancia) {
        await instancia.update({ activo: false });
        return instancia.get({ plain: true });
    }

    static async activar(instancia) {
        await instancia.update({ activo: true });
        return instancia.get({ plain: true });
    }

    // Método para asociar servicios a un profesional (relación N:M)
    static async asignarServicios(instancia, serviciosIds) {
        if (instancia.setServicios) {
            await instancia.setServicios(serviciosIds);
        }
        return this.obtenerPorId(instancia.id, instancia.centro_id);
    }
}