import { Router } from 'express';
import {
    obtenerServicios,
    obtenerServicioPorId,
    crearServicio,
    actualizarServicio,
    activarServicio,
    desactivarServicio,
    obtenerProfesionalesPorServicio
} from '../controllers/servicio.controller.js';
import { validarExistencia } from '../middlewares/validarExistencia.js';
import { validarDuplicado } from '../middlewares/validarDuplicado.js';
import { Servicio } from '../db/models/index.js';
import { validarSchema } from '../middlewares/validarSchema.js';
import { crearServicioSchema, actualizarServicioSchema } from '../schemas/servicio.schema.js';
import { extraerCentroId } from '../middlewares/negocio.middleware.js';
import { verificarToken, permitirRoles } from '../middlewares/auth.middleware.js';

const router = Router();

// Todas las rutas de usuarios requieren estar autenticadas y extraer el contexto del centro
router.use(verificarToken, extraerCentroId);

// Rutas públicas / generales
router.get('/', permitirRoles('SUPERADMIN', 'ADMIN_CENTRO', 'CLIENTE'), obtenerServicios);
router.post('/',
    permitirRoles('SUPERADMIN', 'ADMIN_CENTRO'),
    extraerCentroId,
    validarDuplicado(Servicio),
    validarSchema(crearServicioSchema),
    crearServicio);


router.get('/:id/profesionales', permitirRoles('SUPERADMIN', 'ADMIN_CENTRO', 'CLIENTE'), obtenerProfesionalesPorServicio);



// Rutas que requieren un ID válido y existente
router.get('/:id', permitirRoles('SUPERADMIN', 'ADMIN_CENTRO', 'CLIENTE'), validarExistencia(Servicio), obtenerServicioPorId);
router.put('/:id', permitirRoles('SUPERADMIN', 'ADMIN_CENTRO'), validarExistencia(Servicio), validarSchema(actualizarServicioSchema), actualizarServicio);
router.patch('/:id/desactivar', permitirRoles('SUPERADMIN', 'ADMIN_CENTRO'), validarExistencia(Servicio), desactivarServicio);
router.patch('/:id/activar', permitirRoles('SUPERADMIN', 'ADMIN_CENTRO'), validarExistencia(Servicio), activarServicio);

export default router;