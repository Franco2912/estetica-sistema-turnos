# Ejemplos JSON por endpoint

Archivos de referencia para probar la API con herramientas como **curl**, **Postman** o **Thunder Client**.

**URL base:** `http://localhost:4000`

========================================================================
         DOCUMENTACIÓN TÉCNICA DE ENDPOINTS - SISTEMA DE GESTIÓN ESTÉTICA
========================================================================

------------------------------------------------------------------------
MÓDULO: AUTENTICACIÓN (Auth)
------------------------------------------------------------------------
* POST /api/auth/centros/:slug/registro
  - Request (Payload): JSON con `nombre`, `email`, `password` y opcionalmente `telefono`.
  - Descripción: Registra un cliente en el centro identificado por su slug.

* POST /api/auth/centros/:slug/login
  - Request (Payload): JSON con `email` y `password`.
  - Descripción: Inicia sesión en el centro y devuelve un token JWT y los datos del usuario.

Para probar ambas rutas en Thunder Client, reemplaza `:slug` por el slug del centro
(por ejemplo, `salon-estetica-bella-vista`). Para las peticiones protegidas,
selecciona **Auth > Bearer Token** y pega el JWT devuelto por el login.

* GET /api/auth/perfil
  - Middlewares: verificarToken
  - Request (Payload): —
  - Response (JSON): [get-perfil.response.json](./examples/auth/get-perfil.response.json)
  - Descripción: Obtiene el perfil detallado del usuario autenticado actualmente.


------------------------------------------------------------------------
MÓDULO: CENTROS (Centros Estéticos)
------------------------------------------------------------------------
* GET /api/centros
  - Middlewares: Ninguno.
  - Request (Payload): —
  - Response (JSON): [get-centros.response.json](./examples/centros/get-centros.response.json)
  - Descripción: Obtiene el listado de todos los centros registrados en el sistema.

* GET /api/centros/:id
  - Middlewares: validarExistencia(Centro)
  - Request (Payload): —
  - Response (JSON): [get-centro-id.response.json](./examples/centros/get-centro-id.response.json)
  - Descripción: Obtiene el detalle de un centro estético por su ID.

* POST /api/centros
  - Middlewares: validarSchema(crearCentroSchema)
  - Request (Payload): [post-centro.request.json](./examples/centros/post-centro.request.json)
  - Response (JSON): [post-centro.response.json](./examples/centros/post-centro.response.json)
  - Descripción: Crea un nuevo centro estético (generalmente por SUPERADMIN).

* PUT /api/centros/:id
  - Middlewares: validarExistencia(Centro), validarSchema(actualizarCentroSchema)
  - Request (Payload): [put-centro.request.json](./examples/centros/put-centro.request.json)
  - Response (JSON): [put-centro.response.json](./examples/centros/put-centro.response.json)
  - Descripción: Actualiza la información (nombre, dirección, slug, banner, etc.) de un centro.

* DELETE /api/centros/:id
  - Middlewares: validarExistencia(Centro)
  - Request (Payload): —
  - Response (JSON): [delete-centro.response.json](./examples/centros/delete-centro.response.json)
  - Descripción: Elimina un centro estético del sistema.


------------------------------------------------------------------------
MÓDULO: USUARIOS (Users)
------------------------------------------------------------------------
* GET /api/usuarios
  - Middlewares: verificarToken, extraerCentroId, permitirRoles('SUPERADMIN', 'ADMIN_CENTRO')
  - Request (Payload): —
  - Response (JSON): [get-usuarios.response.json](./examples/usuarios/get-usuarios.response.json)
  - Descripción: Lista todos los usuarios pertenecientes al centro contextualizado.

* GET /api/usuarios/:id
  - Middlewares: verificarToken, extraerCentroId, permitirRoles('SUPERADMIN', 'ADMIN_CENTRO'), validarExistencia(Usuario)
  - Request (Payload): —
  - Response (JSON): [get-usuario-id.response.json](./examples/usuarios/get-usuario-id.response.json)
  - Descripción: Obtiene el detalle de un usuario por su ID dentro del centro.

* GET /api/usuarios/email/:email
  - Middlewares: verificarToken, extraerCentroId, validarEmailExistente
  - Request (Payload): —
  - Response (JSON): [get-usuario-email.response.json](./examples/usuarios/get-usuario-email.response.json)
  - Descripción: Busca y obtiene los datos de un usuario mediante su correo electrónico.

* POST /api/usuarios
  - Middlewares: verificarToken, extraerCentroId, permitirRoles('SUPERADMIN', 'ADMIN_CENTRO'), validarSchema(crearUsuarioSchema), validarEmailExistente, validarTelefonoExistente
  - Request (Payload): [post-usuario.request.json](./examples/usuarios/post-usuario.request.json)
  - Response (JSON): [post-usuario.response.json](./examples/usuarios/post-usuario.response.json)
  - Descripción: Crea manualmente un nuevo usuario en el centro actual.

* PUT /api/usuarios/:id
  - Middlewares: verificarToken, extraerCentroId, permitirRoles('SUPERADMIN', 'ADMIN_CENTRO'), validarSchema(actualizarUsuarioSchema), validarExistencia(Usuario), validarEmailExistente, validarTelefonoExistente
  - Request (Payload): [put-usuario.request.json](./examples/usuarios/put-usuario.request.json)
  - Response (JSON): [put-usuario.response.json](./examples/usuarios/put-usuario.response.json)
  - Descripción: Actualiza los datos parciales o totales de un usuario existente.

* DELETE /api/usuarios/:id
  - Middlewares: verificarToken, extraerCentroId, permitirRoles('SUPERADMIN', 'ADMIN_CENTRO'), validarExistencia(Usuario)
  - Request (Payload): —
  - Response (JSON): [delete-usuario.response.json](./examples/usuarios/delete-usuario.response.json)
  - Descripción: Elimina un usuario del centro. (Devuelve 409 Conflict si posee turnos o datos relacionados).


------------------------------------------------------------------------
MÓDULO: SERVICIOS (Services)
------------------------------------------------------------------------
* GET /api/servicios
  - Middlewares: Ninguno.
  - Request (Payload): —
  - Response (JSON): [get-servicios.response.json](./examples/servicios/get-servicios.response.json)
  - Descripción: Obtiene el catálogo completo de servicios del centro.

* GET /api/servicios/:id
  - Middlewares: validarExistencia(Servicio)
  - Request (Payload): —
  - Response (JSON): [get-servicio-id.response.json](./examples/servicios/get-servicio-id.response.json)
  - Descripción: Obtiene la información detallada de un servicio por ID.

* POST /api/servicios
  - Middlewares: extraerCentroId, validarSchema(crearServicioSchema)
  - Request (Payload): [post-servicio.request.json](./examples/servicios/post-servicio.request.json)
  - Response (JSON): [post-servicio.response.json](./examples/servicios/post-servicio.response.json)
  - Descripción: Crea un nuevo servicio en el centro (definición de nombre, precio, duración).

* PUT /api/servicios/:id
  - Middlewares: validarExistencia(Servicio), validarSchema(actualizarServicioSchema)
  - Request (Payload): [put-servicio.request.json](./examples/servicios/put-servicio.request.json)
  - Response (JSON): [put-servicio.response.json](./examples/servicios/put-servicio.response.json)
  - Descripción: Actualiza el precio, nombre, descripción o duración de un servicio.

* DELETE /api/servicios/:id
  - Middlewares: validarExistencia(Servicio)
  - Request (Payload): —
  - Response (JSON): [delete-servicio.response.json](./examples/servicios/delete-servicio.response.json)
  - Descripción: Elimina un servicio del centro.


------------------------------------------------------------------------
MÓDULO: PROFESIONALES (Professionals)
------------------------------------------------------------------------
* GET /api/profesionales
  - Middlewares: 
  - Request (Payload): 
  - Response (JSON): 
  - Descripción: 

* GET /api/profesionales/:id
  - Middlewares: 
  - Request (Payload): 
  - Response (JSON): 
  - Descripción: 

* POST /api/profesionales
  - Middlewares: verificarToken, extraerCentroId, permitirRoles('SUPERADMIN', 'ADMIN_CENTRO'), validarSchema(crearProfesionalSchema), validarDuplicado
  - Request (Payload): [post_profesional_req.json](./profesional/post_profesional_req.json)
  - Response (JSON): 
  - Descripción: Crea un profesional y opcionalmente lo asocia a servicios mediante el arreglo `servicios` de IDs.

* PUT /api/profesionales/:id
  - Middlewares: verificarToken, extraerCentroId, permitirRoles('SUPERADMIN', 'ADMIN_CENTRO'), validarSchema(actualizarProfesionalSchema), validarDuplicado
  - Request (Payload): `{ "servicios": [1, 3] }`
  - Response (JSON): 
  - Descripción: Actualiza un profesional y, si se envía `servicios`, reemplaza sus servicios asociados.

* DELETE /api/profesionales/:id
  - Middlewares: 
  - Request (Payload): 
  - Response (JSON): 
  - Descripción: 


------------------------------------------------------------------------
MÓDULO: DISPONIBILIDADES (Availability)
------------------------------------------------------------------------
* GET /api/disponibilidades
  - Middlewares: verificarToken, extraerCentroId
  - Request (Payload): —
  - Response (JSON): [get-disponibilidades.response.json](./examples/disponibilidades/get-disponibilidades.response.json)
  - Descripción: Obtiene todas las franjas horarias configuradas en el centro.

* GET /api/disponibilidades/profesional/:profesionalId
  - Middlewares: verificarToken, extraerCentroId
  - Request (Payload): —
  - Descripción: Obtiene las franjas horarias de un profesional del centro actual.

* GET /api/disponibilidades/:id
  - Middlewares: verificarToken, extraerCentroId, validarExistencia(DisponibilidadRepository)
  - Request (Payload): —
  - Response (JSON): [get-disponibilidad-id.response.json](./examples/disponibilidades/get-disponibilidad-id.response.json)
  - Descripción: Obtiene el detalle de una franja horaria por su ID.

* POST /api/disponibilidades
  - Middlewares: verificarToken, extraerCentroId, permitirRoles('SUPERADMIN', 'ADMIN_CENTRO'), validarSchema(crearDisponibilidadSchema)
  - Request (Payload): [post-disponibilidad.request.json](./examples/disponibilidades/post-disponibilidad.request.json)
  - Response (JSON): [post-disponibilidad.response.json](./examples/disponibilidades/post-disponibilidad.response.json)
  - Descripción: Agrega un horario de atención disponible para un profesional.

* PUT /api/disponibilidades/:id
  - Middlewares: verificarToken, extraerCentroId, permitirRoles('SUPERADMIN', 'ADMIN_CENTRO'), validarExistencia(DisponibilidadRepository), validarSchema(actualizarDisponibilidadSchema)
  - Request (Payload): [put-disponibilidad.request.json](./examples/disponibilidades/put-disponibilidad.request.json)
  - Response (JSON): [put-disponibilidad.response.json](./examples/disponibilidades/put-disponibilidad.response.json)
  - Descripción: Actualiza el día o rango de horas de una disponibilidad existente.

* DELETE /api/disponibilidades/:id
  - Middlewares: verificarToken, extraerCentroId, permitirRoles('SUPERADMIN', 'ADMIN_CENTRO'), validarExistencia(DisponibilidadRepository)
  - Request (Payload): —
  - Response (JSON): [delete-disponibilidad.response.json](./examples/disponibilidades/delete-disponibilidad.response.json)
  - Descripción: Elimina una franja horaria de atención.


------------------------------------------------------------------------
MÓDULO: TURNOS (Appointments)
------------------------------------------------------------------------
* GET /api/turnos
  - Middlewares: verificarToken, extraerCentroId
  - Request (Payload): —
  - Response (JSON): [get-turnos.response.json](./examples/turnos/get-turnos.response.json)
  - Descripción: Lista todos los turnos reservados en el centro.

* GET /api/turnos/mis-turnos
  - Middlewares: verificarToken, extraerCentroId, permitirRoles('CLIENTE')
  - Request (Payload): —
  - Descripción: Devuelve los turnos del cliente autenticado, con fecha, servicio, profesional y estado actual.

* GET /api/turnos/:id
  - Middlewares: verificarToken, extraerCentroId, validarExistencia(TurnoRepository)
  - Request (Payload): —
  - Response (JSON): [get-turno-id.response.json](./examples/turnos/get-turno-id.response.json)
  - Descripción: Muestra los detalles de un turno específico por ID.

* POST /api/turnos
  - Middlewares: verificarToken, extraerCentroId, validarSchema(crearTurnoSchema)
  - Request (Payload): [post_turno_req.json](./turno/post_turno_req.json)
  - Response (JSON): [post_turno_res.json](./turno/post_turno_res.json)
  - Descripción: Reserva un turno. El cliente se obtiene del usuario autenticado y el backend calcula la hora de fin usando la duración del servicio; no envíes `fecha_hora_fin`.
  - En Thunder Client configura **Auth → Bearer** con el token del cliente y envía el JSON del ejemplo. Reemplaza la fecha por una futura en horario disponible.

* PUT /api/turnos/:id
  - Roles: `ADMIN_CENTRO`, `SUPERADMIN`.
  - Request: `{ "cliente_id": 41, "servicio_id": 12, "profesional_id": 23, "fecha_hora_inicio": "2030-01-07T12:00:00.000Z" }`.
  - Descripción: Edita un turno reservado que aún no comenzó. Cliente, servicio y profesional deben estar activos y pertenecer al centro; el profesional debe ofrecer el servicio. La hora debe estar disponible y ser futura. El servidor calcula la hora de fin y conserva el precio histórico salvo que cambie el servicio.
  - Tras guardar, se envía al cliente un correo indicando que el turno fue modificado, con sus datos actualizados y opciones para agendarlo. Response: `{ "mensaje": "...", "turno": { ... }, "notificacionEmail": { "success": true }, "notificacionAnterior": null }`. Si cambia el cliente, `notificacionAnterior` informa el resultado del correo de cancelación al cliente anterior. Si falla el correo, el turno queda guardado y se devuelve `success: false` para la notificación correspondiente.

* GET /api/turnos/disponibles
  - Parámetros: `servicio_id`, `profesional_id`, `fecha` (`YYYY-MM-DD`). Para edición administrativa se puede añadir `turno_id`, que excluye ese turno del cálculo de disponibilidad. El turno debe pertenecer al centro, estar reservado y no haber comenzado.

* DELETE /api/turnos/:id
  - Middlewares: verificarToken, extraerCentroId, validarExistencia(TurnoRepository)
  - Request (Payload): —
  - Response (JSON): [delete-turno.response.json](./examples/turnos/delete-turno.response.json)
  - Descripción: Cancela un turno reservado futuro. El cliente solo puede cancelar sus propios turnos; el registro se conserva con estado `cancelado`.

* PATCH /api/turnos/:id/reprogramar
  - Middlewares: verificarToken, extraerCentroId, permitirRoles('CLIENTE'), validarExistencia(Turno), validarSchema(reprogramarTurnoSchema)
  - Request (Payload): [patch_turno_reprogramar_req.json](./turno/patch_turno_reprogramar_req.json)
  - Descripción: Reprograma un turno propio reservado que aún no comenzó, conservando el servicio y profesional. La nueva hora debe ser una opción vigente devuelta por `GET /api/turnos/disponibles`.
  - En Thunder Client configura **Auth > Bearer Token** y reemplaza `:id` y la fecha por los valores deseados.

------------------------------------------------------------------------
MÓDULO: CHATBOT
------------------------------------------------------------------------
* POST /api/chatbot
  - Middlewares: verificarToken, extraerCentroId, validarSchema(enviarMensajeChatbotSchema)
  - Request (Payload): [post_chatbot_req.json](./chatbot/post_chatbot_req.json)
  - Response (JSON): [post_chatbot_res.json](./chatbot/post_chatbot_res.json)
  - URL en Thunder Client: `http://localhost:4000/api/chatbot`
  - Configuración: selecciona **Auth > Bearer Token** y pega el JWT de un usuario asociado al centro.
  - Descripción: Envía un mensaje al asistente del centro. `historial` es opcional; cada elemento debe tener `role` (`user` o `assistant`) y `content`.
  - El asistente consulta los datos vigentes del centro, servicios, profesionales y horarios antes de responder hechos. Para reservar, el cliente debe indicar servicio, profesional y horario; el asistente consulta disponibilidad y solicita confirmación explícita antes de crear el turno.
  - El cliente también puede preguntar "¿Qué turnos tengo?" o "¿Cuál es el estado de mi reserva?". Puede pedir cancelar o reprogramar; el asistente identifica el turno, verifica horarios y solicita confirmación explícita antes de modificarlo.

========================================================================

## Ejemplo con curl

```bash
# Registrar un nuevo usuario
curl -X POST http://localhost:4000/api/auth/registro \
  -H "Content-Type: application/json" \
  -H "x-centro-id: 1" \
  -d @examples/auth/post-registro.request.json

# Consultar turnos
curl http://localhost:4000/api/turnos \
  -H "Authorization: Bearer <TU_TOKEN_JWT>" \
  -H "x-centro-id: 1"

# Crear un servicio
curl -X POST http://localhost:4000/api/servicios \
  -H "Content-Type: application/json" \
  -H "x-centro-id: 1" \
  -d @examples/servicios/post-servicio.request.json
```