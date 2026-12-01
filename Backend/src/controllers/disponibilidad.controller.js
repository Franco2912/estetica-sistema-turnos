import DisponibilidadRepository from '../repositories/disponibilidad.repository.js';
import ProfesionalRepository from '../repositories/profesional.repository.js';

export const obtenerDisponibilidades = async (req, res) => {
    const disponibilidades = await DisponibilidadRepository.obtenerTodasPorCentro(req.centroId);
    return res.status(200).json(disponibilidades);
};

export const obtenerDisponibilidadesPorProfesional = async (req, res) => {
    const profesionalId = Number(req.params.profesionalId);
    if (!Number.isSafeInteger(profesionalId) || profesionalId <= 0) {
        return res.status(400).json({
            status: 'error',
            message: 'El ID del profesional debe ser un entero positivo.'
        });
    }

    const profesional = await ProfesionalRepository.obtenerPorId(profesionalId, req.centroId);
    if (!profesional) {
        return res.status(404).json({
            status: 'error',
            message: 'Profesional no encontrado en este centro.'
        });
    }

    const disponibilidades = await DisponibilidadRepository.obtenerPorProfesional(
        req.centroId,
        profesionalId
    );
    return res.status(200).json({ status: 'success', data: disponibilidades });
};

export const obtenerDisponibilidadPorId = async (req, res) => {
    const disponibilidad = req.recursoEncontrado.get({ plain: true });
    return res.status(200).json(disponibilidad);
};

export const crearDisponibilidad = async (req, res) => {
    const nuevaDisponibilidad = await DisponibilidadRepository.crear({
        ...req.body,
        centro_id: req.centroId
    });
    return res.status(201).json({ 
        mensaje: 'Disponibilidad creada con éxito.', 
        disponibilidad: nuevaDisponibilidad 
    });
};

export const actualizarDisponibilidad = async (req, res) => {
    const disponibilidadActualizada = await DisponibilidadRepository.actualizar(
        req.recursoEncontrado,
        req.centroId,
        req.body
    );
    return res.status(200).json({ 
        mensaje: 'Disponibilidad actualizada con éxito.', 
        disponibilidad: disponibilidadActualizada 
    });
};

export const eliminarDisponibilidad = async (req, res) => {
    await DisponibilidadRepository.eliminar(req.recursoEncontrado, req.centroId);
    return res.status(204).send();
};