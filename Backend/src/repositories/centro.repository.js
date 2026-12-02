import { Centro } from '../db/models/index.js';

export default class CentroRepository {
    static async obtenerTodos() {
        const centros = await Centro.findAll();
        return centros.map(centro => centro.get({ plain: true }));
    }

    static async obtenerPorId(id) {
        const centro = await Centro.findByPk(id);
        return centro ? centro.get({ plain: true }) : null;
    }


    static async obtenerPorSlug(slug) {
        const centro = await Centro.findOne({
            where: {
                slug,
                activo: true
            },
            attributes: [
                'id',
                'nombre',
                'slug',
                'titulo_pagina',
                'descripcion_pagina',
                'banner_url',
                'icono_url',
                'banner_position_x',
                'banner_position_y'
            ]
        });

        return centro ? centro.get({ plain: true }) : null;
    }


    static async crear(datosCentro) {
        const nuevoCentro = await Centro.create(datosCentro);
        return nuevoCentro.get({ plain: true });
    }

    static async actualizar(centro, datosActualizados) {
        const instancia = await Centro.findByPk(centro.id);

        if (!instancia) {
            return null;
        }

        await instancia.update(datosActualizados);

        return instancia.get({ plain: true });
    }

    static async desactivar(id) {
        const centro = await Centro.findByPk(id);
        if (!centro) {
            return null; // Centro no encontrado
        }
        if (!centro.activo) {
            return false;
        }
        await centro.update({ activo: false });
        return centro.get({ plain: true });
    }

    static async activar(id) {
        const centro = await Centro.findByPk(id);
        if (!centro) {
            return null; // Centro no encontrado
        }
        if (centro.activo) {
            return false;
        }
        await centro.update({ activo: true });
        return centro.get({ plain: true });
    }

    static async eliminar(instancia) {
        await instancia.destroy();
        return instancia.get({ plain: true });
    }
}
