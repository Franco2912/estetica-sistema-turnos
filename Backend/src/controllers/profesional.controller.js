import ProfesionalRepository from '../repositories/profesional.repository.js';
import centroRepository from '../repositories/centro.repository.js';
import servicioRepository from '../repositories/servicio.repository.js';
import { Profesional } from '../db/models/index.js';

export const obtenerProfesionales = async (req, res) => {
    const centro_id = req.centroId;

    const soloActivos = req.usuario.rol === 'CLIENTE';
    const profesionales = await ProfesionalRepository.obtenerTodosPorCentro(
        centro_id,
        soloActivos
    );

    return res.status(200).json({ status: 'success', data: profesionales });
}


export const obtenerProfesionalPorId = async (req, res) => {
    const { id } = req.params;
    const centro_id = req.centroId;

    const profesional = await ProfesionalRepository.obtenerPorId(
        id,
        centro_id
    );

    if (!profesional) {
        return res.status(404).json({
            status: 'error',
            message: 'Profesional no encontrado'
        });
    }

    // Un cliente no puede consultar profesionales inactivos.
    if (req.usuario.rol === 'CLIENTE' && !profesional.activo) {
        return res.status(404).json({
            status: 'error',
            message: 'Profesional no encontrado'
        });
    }

    // Ocultar servicios inactivos al cliente.
    if (req.usuario.rol === 'CLIENTE') {
        profesional.servicios = profesional.servicios.filter(
            servicio => servicio.activo
        );
    }

    return res.status(200).json({
        status: 'success',
        data: profesional
    });
};


export const crearProfesional = async (req, res) => {
    const centro_id = req.centroId;
    const { servicios, ...datos } = req.body;

    const nuevoProfesional = await ProfesionalRepository.crear({
        ...datos,
        centro_id
    });

    if (servicios && Array.isArray(servicios)) {
        const instancia = await Profesional.findByPk(nuevoProfesional.id);
        await ProfesionalRepository.asignarServicios(instancia, servicios);
    }

    const resultadoFinal = await ProfesionalRepository.obtenerPorId(nuevoProfesional.id, centro_id);
    return res.status(201).json({ status: 'success', data: resultadoFinal });
}

export const actualizarProfesional = async (req, res) => {
    const { id } = req.params;
    const centro_id = req.centroId;
    const { servicios, ...datos } = req.body;

    const profesional = await Profesional.findOne({ where: { id, centro_id } });
    if (!profesional) {
        return res.status(404).json({ status: 'error', message: 'Profesional no encontrado' });
    }

    await ProfesionalRepository.actualizar(profesional, datos);

    if (servicios && Array.isArray(servicios)) {
        await ProfesionalRepository.asignarServicios(profesional, servicios);
    }

    const actualizado = await ProfesionalRepository.obtenerPorId(id, centro_id);
    return res.status(200).json({ status: 'success', data: actualizado });
}

export const desactivarProfesional = async (req, res) => {
    const profesional = await ProfesionalRepository.desactivar(
        req.recursoEncontrado
    );

    return res.status(200).json({
        status: 'success',
        message: 'Profesional desactivado correctamente',
        data: profesional
    });
};

export const activarProfesional = async (req, res) => {
    const profesional = await ProfesionalRepository.activar(
        req.recursoEncontrado
    );

    return res.status(200).json({
        status: 'success',
        message: 'Profesional activado correctamente',
        data: profesional
    });
};



export const obtenerProfesionalesPublicos = async (req, res) => {
    try {
        const { slug } = req.params;
        const { servicio_id } = req.query;

        // 1. Verificar que se haya seleccionado un servicio.
        if (servicio_id === undefined) {
            return res.status(400).json({
                status: 'error',
                message: 'Debe seleccionar un servicio'
            });
        }

        // 2. Validar el ID del servicio.
        const servicioId = Number(servicio_id);

        if (
            typeof servicio_id !== 'string' ||
            !/^[1-9]\d*$/.test(servicio_id) ||
            !Number.isSafeInteger(servicioId)
        ) {
            return res.status(400).json({
                status: 'error',
                message: 'El servicio_id debe ser un ID válido'
            });
        }

        // 3. Buscar el centro por su slug.
        const centro = await centroRepository.obtenerPorSlug(slug);

        if (!centro ) {
            return res.status(404).json({
                status: 'error',
                message: 'Centro no encontrado'
            });
        }

        // 4. Verificar que el servicio exista,
        // esté activo y pertenezca al centro.
        const servicio = await servicioRepository.obtenerProfesionalesPorServicio(
            servicioId,
            centro.id
        );

        if (!servicio) {
            return res.status(404).json({
                status: 'error',
                message: 'Servicio no encontrado o inactivo en este centro'
            });
        }

        // 5. Obtener únicamente los profesionales activos
        // asociados al servicio seleccionado.
        const profesionales = servicio.profesionales.map(profesional => ({
            id: profesional.id,
            nombre: profesional.nombre,
            apellido: profesional.apellido,
            especialidad: profesional.especialidad
        }));

        return res.status(200).json({
            status: 'success',
            servicio_id: servicioId,
            data: profesionales
        });

    } catch (error) {
        console.error('Error al obtener profesionales públicos:', error);

        return res.status(500).json({
            status: 'error',
            message: 'Error al obtener los profesionales del servicio'
        });
    }
};
