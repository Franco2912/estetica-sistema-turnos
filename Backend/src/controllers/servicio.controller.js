import servicioRepository from '../repositories/servicio.repository.js';
import centroRepository from '../repositories/centro.repository.js';

// 1. Obtener todos los servicios
export const obtenerServicios = async (req, res) => {
    const centroId = req.centroId;

    // Los clientes solo pueden consultar servicios activos.
    // Los administradores conservan el listado completo.
    const soloActivos = req.usuario.rol === 'CLIENTE';

    const servicios = await servicioRepository.obtenerTodosPorCentro(
        centroId,
        soloActivos
    );

    return res.status(200).json(servicios);
};

export const obtenerServiciosPublicos = async (req, res) => {
    try {
        const { slug } = req.params;

        // Identificar el centro mediante su slug.
        const centro = await centroRepository.obtenerPorSlug(slug);

        if (!centro ) {
            return res.status(404).json({
                status: 'error',
                message: 'Centro no encontrado'
            });
        }

        // Obtener únicamente los servicios activos del centro.
        const servicios = await servicioRepository.obtenerTodosPorCentro(
            centro.id,
            true
        );

        return res.status(200).json({
            status: 'success',
            data: servicios
        });

    } catch (error) {
        console.error('Error al obtener servicios públicos:', error);

        return res.status(500).json({
            status: 'error',
            message: 'Error al obtener los servicios del centro'
        });
    }
};



// 2. Obtener un servicio por ID
export const obtenerServicioPorId = async (req, res) => {
    // Se usa la instancia ya convertida a plano:
    const servicio = req.recursoEncontrado.get({ plain: true });
    return res.status(200).json(servicio);
};

// 3. Crear un nuevo servicio
export const crearServicio = async (req, res) => {
    const centroId = req.centroId ?? req.body.centro_id;

    if (!centroId) {
        return res.status(400).json({
            error: 'Debe especificar el centro mediante el token, el encabezado x-centro-id o centro_id en el body.'
        });
    }

    const nuevoServicio = await servicioRepository.crear({
        ...req.body,
        centro_id: centroId
    });

    return res.status(201).json({
        mensaje: 'Servicio creado con éxito',
        servicio: nuevoServicio
    });
};

// 4. Actualizar un servicio existente
export const actualizarServicio = async (req, res) => {
    const servicioActualizado = await servicioRepository.actualizar(
        req.recursoEncontrado,
        req.body
    );

    return res.status(200).json({
        mensaje: 'Servicio actualizado con éxito',
        servicio: servicioActualizado
    });
};


export const activarServicio = async (req, res) => {
    const servicio = await servicioRepository.activar(
        req.recursoEncontrado
    );

    return res.status(200).json({
        mensaje: 'Servicio activado con éxito',
        servicio
    });
};


export const desactivarServicio = async (req, res) => {
    const servicio = await servicioRepository.desactivar(
        req.recursoEncontrado
    );

    return res.status(200).json({
        mensaje: 'Servicio desactivado con éxito',
        servicio
    });
};


export const obtenerProfesionalesPorServicio = async (req, res) => {
    const centroId = req.centroId;
    const servicioId = req.params.id;

    const servicio = await servicioRepository.obtenerProfesionalesPorServicio(
        servicioId,
        centroId
    );

    if (!servicio) {
        return res.status(404).json({
            mensaje: 'Servicio no encontrado o inactivo en este centro.'
        });
    }

    return res.status(200).json({
        servicio_id: servicio.id,
        servicio: servicio.nombre,
        profesionales: servicio.profesionales
    });
};

// 5. Eliminar un servicio existente
// export const eliminarServicio = async (req, res) => {
// // Le pasamos la instancia al repositorio para que la borre
// await servicioRepository.eliminar(req.recursoEncontrado);

// return res.status(200).json({
//     mensaje: 'Servicio eliminado con éxito'
// });
// };