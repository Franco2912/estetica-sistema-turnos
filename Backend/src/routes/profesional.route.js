import { Router } from 'express';
import {obtenerProfesionales, 
        obtenerProfesionalPorId, 
        crearProfesional,
        actualizarProfesional,
        desactivarProfesional,
        activarProfesional
    } from '../controllers/profesional.controller.js';
import { validarExistencia, validarServiciosExistente} from '../middlewares/validarExistencia.js';
import { validarDuplicado } from '../middlewares/validarDuplicado.js';
import { validarSchema } from '../middlewares/validarSchema.js';
import { crearProfesionalSchema, actualizarProfesionalSchema } from '../schemas/profesional.schema.js';
import { verificarToken, permitirRoles } from '../middlewares/auth.middleware.js';
import { extraerCentroId, validarCentroExistente } from '../middlewares/negocio.middleware.js';
import { Profesional } from '../db/models/index.js';

const router = Router();

// Todas las rutas requieren autenticación y contexto de centro
router.use(verificarToken, extraerCentroId);

// GET /api/profesionales
router.get('/', permitirRoles('SUPERADMIN', 'ADMIN_CENTRO', 'CLIENTE'), obtenerProfesionales);

// GET /api/profesionales/:id
router.get('/:id', permitirRoles('SUPERADMIN', 'ADMIN_CENTRO', 'CLIENTE'), validarExistencia(Profesional), obtenerProfesionalPorId);

// POST /api/profesionales
router.post('/', permitirRoles('SUPERADMIN', 'ADMIN_CENTRO'), validarCentroExistente, validarSchema(crearProfesionalSchema), validarServiciosExistente, validarDuplicado(Profesional, ['email', 'telefono']), crearProfesional);

// PUT /api/profesionales/:id
router.put('/:id', permitirRoles('SUPERADMIN', 'ADMIN_CENTRO'), validarExistencia(Profesional),validarSchema(actualizarProfesionalSchema), validarServiciosExistente, validarDuplicado(Profesional, ['email', 'telefono']),actualizarProfesional);

// PATCH /api/profesionales/:id/desactivar
router.patch('/:id/desactivar', permitirRoles('SUPERADMIN', 'ADMIN_CENTRO'), validarExistencia(Profesional), desactivarProfesional);

// PATCH /api/profesionales/:id/activar
router.patch('/:id/activar', permitirRoles('SUPERADMIN', 'ADMIN_CENTRO'), validarExistencia(Profesional), activarProfesional);

export default router;