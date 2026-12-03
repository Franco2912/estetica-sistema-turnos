import { Router } from 'express';
import {
    obtenerTurnos,
    obtenerTurnoPorId,
    obtenerTurnosPorCliente,
    obtenerMisTurnos,
    crearTurno,
    eliminarTurno,
    reprogramarTurno,
    editarTurno,
    obtenerHorariosDisponibles
} from '../controllers/turno.controller.js';
import { verificarToken, permitirRoles } from '../middlewares/auth.middleware.js';
import { extraerCentroId } from '../middlewares/negocio.middleware.js';
import { validarSchema } from '../middlewares/validarSchema.js';
import { validarExistencia } from '../middlewares/validarExistencia.js';
import { validarDuplicado } from '../middlewares/validarDuplicado.js';
import {
    crearTurnoSchema,
    reprogramarTurnoSchema,
    editarTurnoSchema
} from '../schemas/turno.schema.js';
import { Turno, Usuario } from '../db/models/index.js';

const router = Router();

// Todas las rutas de turnos requieren estar autenticado y extraer el centro_id
router.use(verificarToken, extraerCentroId);

// Obtener todos los turnos del centro
router.get('/', permitirRoles('SUPERADMIN', 'ADMIN_CENTRO'), obtenerTurnos);


router.get('/disponibles', permitirRoles('SUPERADMIN', 'ADMIN_CENTRO', 'CLIENTE'), obtenerHorariosDisponibles);

router.get('/mis-turnos', permitirRoles('CLIENTE'), obtenerMisTurnos);

router.patch(
    '/:id/reprogramar',
    permitirRoles('CLIENTE'),
    validarExistencia(Turno),
    validarSchema(reprogramarTurnoSchema),
    reprogramarTurno
);

router.put(
    '/:id',
    permitirRoles('SUPERADMIN', 'ADMIN_CENTRO'),
    validarExistencia(Turno),
    validarSchema(editarTurnoSchema),
    editarTurno
);

// Obtener un turno por ID (validando que exista y pertenezca al centro)
router.get('/:id', validarExistencia(Turno), obtenerTurnoPorId);

router.get('/cliente/:clienteId', permitirRoles('SUPERADMIN', 'ADMIN_CENTRO'), validarExistencia(Usuario, 'clienteId'), obtenerTurnosPorCliente);

// Crear un nuevo turno
router.post('/', permitirRoles('SUPERADMIN', 'ADMIN_CENTRO', 'CLIENTE'), validarDuplicado(Turno), validarSchema(crearTurnoSchema), crearTurno);


// Eliminar un turno
router.delete('/:id', permitirRoles('SUPERADMIN', 'ADMIN_CENTRO', 'CLIENTE'), validarExistencia(Turno), eliminarTurno);

export default router;