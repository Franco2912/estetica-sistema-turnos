import { Op } from 'sequelize';
import { Turno } from '../db/models/index.js';

export const completarTurnosVencidos = async (centroId = null) => {
    const where = {
        estado: 'reservado',
        fecha_hora_fin: {
            [Op.lte]: new Date()
        }
    };

    if (centroId !== null) {
        where.centro_id = centroId;
    }

    const [cantidadActualizada] = await Turno.update(
        { estado: 'completado' },
        { where }
    );

    return cantidadActualizada;
};

export const iniciarActualizacionAutomaticaTurnos = (intervaloMs = 60_000) => {
    const ejecutarBarrido = async () => {
        try {
            await completarTurnosVencidos();
        } catch (error) {
            console.error('[TURNOS] Error al completar turnos vencidos automáticamente:', error);
        }
    };

    void ejecutarBarrido();
    const timer = setInterval(ejecutarBarrido, intervaloMs);
    timer.unref?.();
    return timer;
};