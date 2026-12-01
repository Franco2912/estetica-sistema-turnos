import { Router } from 'express';
import { 
    obtenerTodosLosCentros,
    obtenerCentroPorId,
    crearCentro,
    actualizarCentro,
    desactivarCentro,
    activarCentro,
    actualizarConfiguracionMiCentro,
    obtenerCentroPublicoPorSlug,
    obtenerMiCentro,
    buscarCentrosPublicos
} from '../controllers/centro.controller.js';
import { validarExistencia } from '../middlewares/validarExistencia.js';
import { validarDuplicado } from '../middlewares/validarDuplicado.js';
import { Centro } from '../db/models/index.js';
import { validarSchema } from '../middlewares/validarSchema.js';
import { crearCentroSchema, actualizarCentroSchema, actualizarConfiguracionCentroSchema } from '../schemas/centro.schema.js';
import { verificarToken, permitirRoles } from '../middlewares/auth.middleware.js';
import { extraerCentroId } from '../middlewares/negocio.middleware.js';
import { subirBanner, validarConfiguracionMiCentro, manejarErrorBanner } from '../middlewares/banner.middleware.js';
import { obtenerServiciosPublicos } from '../controllers/servicio.controller.js';
import { obtenerProfesionalesPublicos } from '../controllers/profesional.controller.js';
import { obtenerHorariosDisponiblesPublicos } from '../controllers/turno.controller.js';

const router = Router();

//ruta para buscar todos los centros, con info limitada (público).
router.get('/publico/buscar', buscarCentrosPublicos);
//ruta para obtener la información del centro mediante su slug (público).
router.get('/publico/:slug', obtenerCentroPublicoPorSlug);

//ruta para obtener los servicios de un centro mediante su slug (público).
router.get('/publico/:slug/servicios', obtenerServiciosPublicos);

//ruta para obtener los profesionales de un centro y un servicio mediante su slug (público).
router.get('/publico/:slug/profesionales', obtenerProfesionalesPublicos);

//ruta para obtener los horarios disponibles de un centro y un servicio mediante su slug (público).
router.get('/publico/:slug/horarios-disponibles', obtenerHorariosDisponiblesPublicos);

// La administración de centros es global y solo está permitida al superadmin.
router.use(verificarToken);

//Ruta para obtener todos los centros y crear un nuevo centro (solo superadmin).
router.get('/', permitirRoles('SUPERADMIN'), obtenerTodosLosCentros);
router.post('/', permitirRoles('SUPERADMIN'), validarDuplicado(Centro, ['slug', 'email', 'telefono']), validarSchema(crearCentroSchema), crearCentro);

//Ruta para obtener la información del centro del Admin autenticado.
router.get('/mi-centro', permitirRoles('ADMIN_CENTRO'), extraerCentroId, obtenerMiCentro);

// Rutas para obtener, actualizar, desactivar y activar un centro específico (solo superadmin).
router.get('/:id', permitirRoles('SUPERADMIN'), validarExistencia(Centro), obtenerCentroPorId);
router.put('/:id', permitirRoles('SUPERADMIN'), validarExistencia(Centro), validarDuplicado(Centro, ['slug', 'email', 'telefono']), validarSchema(actualizarCentroSchema), actualizarCentro);
router.patch('/:id/desactivar', permitirRoles('SUPERADMIN'), validarExistencia(Centro), desactivarCentro);
router.patch('/:id/activar', permitirRoles('SUPERADMIN'), validarExistencia(Centro), activarCentro);

//Ruta para actualizar la configuración estetica del centro (solo admin del centro).
router.patch('/mi-centro/configuracion', permitirRoles('ADMIN_CENTRO'), extraerCentroId, subirBanner, manejarErrorBanner, validarConfiguracionMiCentro, actualizarConfiguracionMiCentro);





export default router;