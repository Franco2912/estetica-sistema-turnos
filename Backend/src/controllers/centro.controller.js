import { unlink } from 'node:fs/promises';
import path from 'node:path';
import { guardarBanner, guardarIconoCentro } from '../services/banner.service.js';
import centroRepository from '../repositories/centro.repository.js';
import { normalizarTexto } from '../utils/text.utils.js';


export const obtenerTodosLosCentros = async (req, res) => {
    const centros = await centroRepository.obtenerTodos();
    res.json(centros);
};


export const buscarCentrosPublicos = async (req, res) => {
    try {
        const { nombre } = req.query;

        // Validar el término de búsqueda.
        if (typeof nombre !== 'string' || !nombre.trim()) {
            return res.status(400).json({
                status: 'error',
                message: 'Debe ingresar el nombre de un centro.'
            });
        }

        const busqueda = normalizarTexto(nombre.trim());

        // Reutilizar el repositorio existente.
        const centros = await centroRepository.obtenerTodos();

        // Mostrar únicamente centros activos que coincidan
        // con el nombre buscado.
        const resultados = centros
            .filter(centro =>
                centro.activo &&
                normalizarTexto(centro.nombre).includes(busqueda)
            )
            .map(centro => ({
                nombre: centro.nombre,
                slug: centro.slug
            }));

        return res.status(200).json({
            status: 'success',
            data: resultados
        });

    } catch (error) {
        console.error('Error al buscar centros:', error);

        return res.status(500).json({
            status: 'error',
            message: 'Error al buscar los centros.'
        });
    }
};


export const obtenerCentroPorId = async (req, res) => {
    const centro = await centroRepository.obtenerPorId(req.params.id);
    if (!centro) {
        return res.status(404).json({ message: 'Centro no encontrado' });
    }
    res.json(centro);
};


export const obtenerMiCentro = async (req, res) => {
    try {
        const centroId = req.centroId;

        const centro = await centroRepository.obtenerPorId(centroId);

        if (!centro) {
            return res.status(404).json({
                status: 'error',
                message: 'Centro no encontrado'
            });
        }

        return res.status(200).json({
            status: 'success',
            data: centro
        });

    } catch (error) {
        console.error('Error al obtener mi centro:', error);

        return res.status(500).json({
            status: 'error',
            message: 'Error al obtener la información del centro'
        });
    }
};


export const crearCentro = async (req, res) => {
    const nuevoCentro = await centroRepository.crear(req.body);
    res.status(201).json(nuevoCentro);
};

export const actualizarCentro = async (req, res) => {
    const centro = await centroRepository.obtenerPorId(req.params.id);
    if (!centro) {
        return res.status(404).json({ message: 'Centro no encontrado' });
    }
    const centroActualizado = await centroRepository.actualizar(centro, req.body);
    res.json(centroActualizado);
};

export const desactivarCentro = async (req, res) => {
    try {
        const { id } = req.params;
        const centroDesactivado = await centroRepository.desactivar(id);

        if (centroDesactivado === null) {
            return res.status(404).json({ error: 'Centro no encontrado.' });
        }

        if (centroDesactivado === false) {
            return res.status(400).json({ error: 'El centro ya se encuentra desactivado.' });
        }


        return res.json({ mensaje: 'Centro desactivado correctamente.' });
    } catch (error) {
        return res.status(500).json({
            error: 'Error al desactivar el centro.',
            detalle: error.message
        });
    }
};
export const activarCentro = async (req, res) => {
    try {
        const { id } = req.params;
        const centroActivado = await centroRepository.activar(id);

        if (centroActivado === null) {
            return res.status(404).json({ error: 'Centro no encontrado.' });
        }

        if (centroActivado === false) {
            return res.status(400).json({ error: 'El centro ya se encuentra activo.' });
        }

        return res.json({ mensaje: 'Centro activado correctamente.', data: centroActivado });
    } catch (error) {
        return res.status(500).json({
            error: 'Error al activar el centro.',
            detalle: error.message
        });
    }
};


export const actualizarConfiguracionMiCentro = async (req, res) => {
    let nuevaRutaBanner = null;
    let nuevaRutaIcono = null;

    try {
        const centroId = req.centroId;

        const centro = await centroRepository.obtenerPorId(centroId);

        if (!centro) {
            return res.status(404).json({
                message: 'Centro no encontrado'
            });
        }

        const datosActualizar = {};

        if (req.body.tiempo_entre_turnos !== undefined) {
            datosActualizar.tiempo_entre_turnos =
                req.body.tiempo_entre_turnos;
        }

        if (req.body.titulo_pagina !== undefined) {
            datosActualizar.titulo_pagina =
                req.body.titulo_pagina;
        }

        if (req.body.descripcion_pagina !== undefined) {
            datosActualizar.descripcion_pagina =
                req.body.descripcion_pagina;
        }

        if (req.body.banner_position_x !== undefined) {
            datosActualizar.banner_position_x =
                req.body.banner_position_x;
        }

        if (req.body.banner_position_y !== undefined) {
            datosActualizar.banner_position_y =
                req.body.banner_position_y;
        }

        const archivoBanner = req.files?.banner?.[0];
        const archivoIcono = req.files?.icono?.[0];

        if (req.body.eliminar_banner === true && !archivoBanner) {
            datosActualizar.banner_url = null;
            datosActualizar.banner_position_x = 50;
            datosActualizar.banner_position_y = 50;
        }

        if (req.body.eliminar_icono === true && !archivoIcono) {
            datosActualizar.icono_url = null;
        }

        if (archivoBanner || archivoIcono) {
            try {
                if (archivoBanner) {
                    nuevaRutaBanner = await guardarBanner(archivoBanner);
                }
                if (archivoIcono) {
                    nuevaRutaIcono = await guardarIconoCentro(archivoIcono);
                }
            } catch (error) {
                if (nuevaRutaBanner) {
                    await unlink(path.resolve('uploads', 'banners', path.basename(nuevaRutaBanner)));
                }
                return res.status(400).json({
                    status: 'error',
                    message: error.message
                });
            }
            if (nuevaRutaBanner) datosActualizar.banner_url = nuevaRutaBanner;
            if (nuevaRutaIcono) datosActualizar.icono_url = nuevaRutaIcono;
        }

        const centroActualizado = await centroRepository.actualizar(
            centro,
            datosActualizar
        );

        if (!centroActualizado) {
            throw new Error('No se pudo actualizar el centro');
        }

        // Si reemplazamos el banner, eliminamos el archivo anterior.
        if (
            nuevaRutaBanner &&
            centro.banner_url &&
            centro.banner_url.startsWith('/uploads/banners/') &&
            centro.banner_url !== nuevaRutaBanner
        ) {
            try {
                const nombreAnterior = path.basename(centro.banner_url);

                await unlink(
                    path.resolve('uploads', 'banners', nombreAnterior)
                );
            } catch (error) {
                console.error('No se pudo eliminar el banner anterior:', error);
            }
        }

        if (
            nuevaRutaIcono &&
            centro.icono_url &&
            centro.icono_url.startsWith('/uploads/centros/') &&
            centro.icono_url !== nuevaRutaIcono
        ) {
            try {
                await unlink(
                    path.resolve('uploads', 'centros', path.basename(centro.icono_url))
                );
            } catch (error) {
                console.error('No se pudo eliminar el icono anterior:', error);
            }
        }

        if (
            req.body.eliminar_banner === true &&
            !archivoBanner &&
            centro.banner_url?.startsWith('/uploads/banners/')
        ) {
            try {
                await unlink(
                    path.resolve('uploads', 'banners', path.basename(centro.banner_url))
                );
            } catch (error) {
                console.error('No se pudo eliminar el banner:', error);
            }
        }

        if (
            req.body.eliminar_icono === true &&
            !archivoIcono &&
            centro.icono_url?.startsWith('/uploads/centros/')
        ) {
            try {
                await unlink(
                    path.resolve('uploads', 'centros', path.basename(centro.icono_url))
                );
            } catch (error) {
                console.error('No se pudo eliminar el icono:', error);
            }
        }

        return res.status(200).json({
            status: 'success',
            message: 'Configuración del centro actualizada correctamente',
            data: centroActualizado
        });

    } catch (error) {
        console.error('Error al actualizar configuración:', error);

        // Si guardamos una imagen pero falló la actualización,
        // eliminamos el archivo nuevo para evitar archivos sobrantes.
        if (nuevaRutaBanner) {
            try {
                await unlink(
                    path.resolve(
                        'uploads',
                        'banners',
                        path.basename(nuevaRutaBanner)
                    )
                );
            } catch (errorArchivo) {
                console.error(
                    'No se pudo limpiar el banner nuevo:',
                    errorArchivo
                );
            }
        }
        if (nuevaRutaIcono) {
            try {
                await unlink(
                    path.resolve('uploads', 'centros', path.basename(nuevaRutaIcono))
                );
            } catch (errorArchivo) {
                console.error(
                    'No se pudo limpiar el icono nuevo:',
                    errorArchivo
                );
            }
        }

        return res.status(500).json({
            status: 'error',
            message: 'Error al actualizar la configuración del centro'
        });
    }
};



export const obtenerCentroPublicoPorSlug = async (req, res) => {
    try {
        const { slug } = req.params;

        const centro = await centroRepository.obtenerPorSlug(slug);

        if (!centro) {
            return res.status(404).json({
                status: 'error',
                message: 'Centro no encontrado o inactivo'
            });
        }

        return res.status(200).json({
            status: 'success',
            data: centro
        });

    } catch (error) {
        console.error('Error al obtener centro público:', error);

        return res.status(500).json({
            status: 'error',
            message: 'Error al obtener la información del centro'
        });
    }
};
