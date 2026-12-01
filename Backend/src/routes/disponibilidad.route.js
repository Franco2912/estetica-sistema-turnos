import { Router } from 'express';
import { 
    obtenerDisponibilidades, 
    obtenerDisponibilidadesPorProfesional,
    obtenerDisponibilidadPorId, 
    crearDisponibilidad, 
    actualizarDisponibilidad, 
    eliminarDisponibilidad 
} from '../controllers/disponibilidad.controller.js';
import { verificarToken, permitirRoles } from '../middlewares/auth.middleware.js';
import { extraerCentroId } from '../middlewares/negocio.middleware.js';
import { validarSchema } from '../middlewares/validarSchema.js';
import { validarExistencia } from '../middlewares/validarExistencia.js';
import { validarDuplicado } from '../middlewares/validarDuplicado.js';
import { crearDisponibilidadSchema, actualizarDisponibilidadSchema } from '../schemas/disponibilidad.schema.js';
import { Disponibilidad, Profesional } from '../db/models/index.js';

const router = Router();

// Todas las rutas requieren autenticación y contexto de centro
router.use(verificarToken, extraerCentroId);

// Consultas
router.get('/', permitirRoles('SUPERADMIN', 'ADMIN_CENTRO', 'CLIENTE'), obtenerDisponibilidades);
router.get('/profesional/:profesionalId', permitirRoles('SUPERADMIN', 'ADMIN_CENTRO', 'CLIENTE'), validarExistencia(Profesional, 'profesionalId'), obtenerDisponibilidadesPorProfesional);
router.get('/:id', permitirRoles('SUPERADMIN', 'ADMIN_CENTRO', 'CLIENTE'),validarExistencia(Disponibilidad), obtenerDisponibilidadPorId);

// Escritura y modificaciones (restringidas a roles administrativos)
router.post('/', 
    permitirRoles('SUPERADMIN', 'ADMIN_CENTRO'), 
    validarSchema(crearDisponibilidadSchema), 
    crearDisponibilidad
);

router.put('/:id', 
    permitirRoles('SUPERADMIN', 'ADMIN_CENTRO'), 
    validarExistencia(Disponibilidad), 
    validarSchema(actualizarDisponibilidadSchema), 
    actualizarDisponibilidad
);

router.delete('/:id', 
    permitirRoles('SUPERADMIN', 'ADMIN_CENTRO'), 
    validarExistencia(Disponibilidad), 
    eliminarDisponibilidad
);

export default router;