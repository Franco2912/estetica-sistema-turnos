import { Router } from 'express';
import { registrar, registrarCliente,loginSuperAdmin, obtenerPerfil, actualizarPerfilCliente, loginCentro} from '../controllers/auth.controller.js';
import { verificarToken } from '../middlewares/auth.middleware.js';
import { extraerCentroId } from '../middlewares/negocio.middleware.js';
import { validarSchema } from '../middlewares/validarSchema.js';
import { validarExistencia, validarEmailExistente } from '../middlewares/validarExistencia.js';
import { registroSchema, registroClienteSchema, loginSchema, actualizarPerfilClienteSchema } from '../schemas/auth.schema.js';
import { Usuario } from '../db/models/index.js';
import { permitirRoles } from '../middlewares/auth.middleware.js';

const router = Router();


// Endpoint para Registro
router.post('/registro', verificarToken, permitirRoles('SUPERADMIN'), extraerCentroId, validarSchema(registroSchema), validarEmailExistente(Usuario), registrar);

//Endpoint público para Registro de clientes dentro de un centro.
router.post('/centros/:slug/registro', validarSchema(registroClienteSchema), registrarCliente);

// Endpoint público para Login
router.post('/admin/login', validarSchema(loginSchema), loginSuperAdmin);

router.post('/centros/:slug/login', validarSchema(loginSchema), loginCentro);


// Endpoint privado para consultar perfil autenticado
router.get('/perfil', verificarToken, obtenerPerfil);
router.patch('/perfil', verificarToken, permitirRoles('CLIENTE'), extraerCentroId, validarSchema(actualizarPerfilClienteSchema), actualizarPerfilCliente);

export default router;