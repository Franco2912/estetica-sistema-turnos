# Informe del proyecto — Agendia

**Fecha del informe:** 3 de diciembre de 2026  
**Repositorio:** `Franco2912/estetica-sistema-turnos`  
**Estado observado:** repositorio con frontend y backend implementados; validaciones disponibles; ejecución integrada dependiente de PostgreSQL y servicios externos.

## 1. Resumen ejecutivo

Agendia es una plataforma multinegocio para gestionar turnos de centros de estética. Permite que clientes encuentren centros, consulten servicios y profesionales, vean horarios disponibles y reserven turnos. Los administradores pueden mantener centros, servicios, profesionales, disponibilidades, clientes y turnos, mientras que el superadministrador gestiona centros y administradores globalmente.

La solución está separada en dos aplicaciones:

- **Frontend:** React 19, TypeScript y Vite.
- **Backend:** Node.js con Express, PostgreSQL y Sequelize.
- **Operación local:** Docker Compose para PostgreSQL, backend, frontend y Ollama.
- **Integraciones adicionales:** Telegram, chatbot con Ollama, correo mediante Nodemailer y almacenamiento de imágenes.

## 2. Objetivo y usuarios

### Clientes

- Acceden mediante la ruta pública `/:slug`.
- Consultan datos, servicios y profesionales del centro.
- Registran una cuenta, inician sesión y reservan turnos.
- Consultan y cancelan sus reservas futuras.
- Pueden completar parte del flujo mediante Telegram.

### Administradores de centro

- Administran servicios, profesionales y disponibilidades.
- Revisan la agenda y los turnos.
- Consultan clientes.
- Configuran título, descripción, banner e icono del centro.

### Superadministradores

- Consultan indicadores globales.
- Crean, editan, activan y desactivan centros.
- Gestionan administradores por centro.

## 3. Arquitectura

```text
Navegador
  ├── React / TypeScript / Vite
  │   ├── Página pública del centro
  │   ├── Reserva de turnos
  │   ├── Registro y autenticación
  │   ├── Panel de administrador
  │   └── Panel de superadministrador
  ↓ /api, /uploads y /webhooks/telegram
Express
  ├── Middlewares de autenticación y tenant
  ├── Validación de esquemas
  ├── Controladores
  ├── Servicios
  ├── Repositorios
  ↓ Sequelize
PostgreSQL
```

El backend expone el prefijo `/api` y usa aislamiento por `centro_id`. Además, incluye un middleware para extraer el centro asociado al usuario o a la solicitud. La aplicación inicializa las asociaciones de Sequelize al arrancar.

## 4. Componentes técnicos

### Frontend

- React 19.
- React Router 7.
- TypeScript 5.
- Vite 8.
- CSS propio.
- Tema claro y oscuro guardado en el navegador.
- Cliente HTTP centralizado para consumir el backend.
- No incluye actualmente una suite propia de pruebas.

Las rutas principales son:

- `/`: búsqueda y inicio de Agendia.
- `/:slug`: reserva pública del centro.
- `/centros/:slug/admin/login`: autenticación del administrador de centro.
- `/centros/:slug/admin/*`: panel del administrador de centro.
- `/__platform/9e4c2b71/access`: acceso privado del superadministrador.
- `/__platform/9e4c2b71/panel`: panel global.
- `/registro-telegram`: finalización del registro vinculado a Telegram.

### Backend

- Node.js con módulos ES.
- Express 5.
- Sequelize 6.
- PostgreSQL 15.
- JWT y bcrypt/bcryptjs para autenticación y contraseñas.
- Joi para validación de solicitudes.
- Multer para cargas de archivos.
- Nodemailer para correo.
- node-cron para tareas programadas.
- Ollama como proveedor del chatbot.
- Integración Telegram mediante webhook.

El backend incluye rutas para autenticación, centros, servicios, profesionales, disponibilidades, turnos, usuarios, chatbot y Telegram.

### Persistencia

Los modelos principales son:

- `Centro`.
- `Usuario`.
- `Servicio`.
- `Profesional`.
- `Disponibilidad`.
- `Turno`.
- `TelegramConversation`.
- `TelegramInboundMessage`.

Las relaciones representan el multinegocio y la reserva:

- Un centro tiene usuarios, servicios, profesionales, disponibilidades y turnos.
- Profesionales y servicios tienen una relación muchos a muchos.
- Profesionales tienen disponibilidades.
- Usuarios crean turnos.
- Un turno pertenece a un centro, cliente, servicio y profesional.

## 5. Funcionalidades implementadas

- Búsqueda de centros con normalización de texto y acentos.
- Página pública configurable por centro.
- Registro e inicio de sesión de clientes y administradores.
- Roles: `SUPERADMIN`, `ADMIN_CENTRO` y `CLIENTE`.
- Reserva de turnos según disponibilidad.
- Consulta de horarios disponibles.
- Cancelación y reprogramación de turnos.
- Actualización automática de turnos vencidos.
- Envío de recordatorios programados.
- Gestión de servicios y profesionales.
- Asignación de servicios a profesionales.
- Configuración semanal de disponibilidades.
- Configuración visual de cada centro.
- Consulta de clientes y turnos.
- Indicadores básicos del superadministrador.
- Registro seguro relacionado con Telegram.
- Webhook y conversaciones de Telegram.
- Chatbot para catálogo y reservas.
- Envío opcional de correos de confirmación y modificación.

## 6. Infraestructura

El archivo raíz `docker-compose.yml` define:

- PostgreSQL 15.
- Backend en el puerto 4000.
- Frontend en el puerto 5173.
- Ollama en el puerto 11434.
- Ngrok como túnel opcional.
- Volúmenes persistentes para PostgreSQL y Ollama.
- Red interna `red-estetica`.

El backend posee comprobación de salud en `/api/health`, y Compose controla el arranque mediante las dependencias y los health checks.

## 7. Documentación disponible

El proyecto contiene documentación técnica y funcional en:

- `README.md`: visión general e inicio rápido.
- `QUICKSTART.md`: puesta en marcha.
- `TROUBLESHOOTING.md`: problemas comunes.
- `docs/ARCHITECTURE.md`: arquitectura detallada.
- `Backend/README.md`: configuración y API del backend.
- `Backend/docs/swagger.yaml`: especificación OpenAPI.
- `Backend/docs/examples/`: ejemplos de solicitudes y respuestas.
- `Frontend/README.md`: instalación y estructura del frontend.
- Documentos académicos en `docs/` para la defensa y las especificaciones funcionales.

## 8. Validación realizada

### Compilación del frontend

**Resultado:** exitosa.

Se ejecutó:

```powershell
cd Frontend
corepack pnpm build
```

Vite construyó la aplicación de producción sin errores. La salida generó `dist/` y produjo un único bundle JavaScript principal de aproximadamente 113 KB comprimido. Vite emitió una advertencia futura sobre el uso de `__dirname` en la configuración y recomienda migrar a `import.meta.dirname`.

### Pruebas del backend

**Resultado observado:** 102 pruebas ejecutadas, 92 aprobadas y 10 fallidas.

Se ejecutó:

```powershell
cd Backend
npm test
```

La suite no encontró contenedores activos y el backend quedó configurado localmente con el host Docker `postgres`, por lo que las pruebas que necesitan PostgreSQL reportaron `SequelizeHostNotFoundError: getaddrinfo ENOTFOUND postgres`.

Las pruebas independientes de la base de datos y la mayoría de autenticación, centros, servicios, profesionales y disponibilidad sí ejecutaron correctamente. Los fallos se concentraron en escenarios que intentaban consultar PostgreSQL o completar operaciones del chatbot apoyadas en turnos reales.

### Estado de Docker

No había contenedores activos al ejecutar `docker compose ps`. Por ello, PostgreSQL y Ollama no estaban disponibles durante la validación local. Esto explica la incapacidad de resolver el host `postgres` desde el entorno de pruebas fuera de Compose.

## 9. Riesgos y aspectos pendientes

### Validación integral

- Falta ejecutar la suite completa con PostgreSQL iniciado y configurado en la red Docker.
- El frontend no posee actualmente pruebas automatizadas propias.
- No se confirmó una prueba end-to-end completa entre navegador, API y base de datos.

### Seguridad

- Las credenciales incluidas en Compose y los valores predeterminados son adecuados solo para desarrollo.
- En producción deben reemplazarse JWT_SECRET, usuarios y contraseñas de PostgreSQL, datos de Telegram y credenciales de correo.
- Las variables `VITE_*` no deben contener secretos, ya que se incluyen en el bundle del navegador.
- Conviene revisar políticas CORS y dominios permitidos antes de publicar.

### Configuración

- `sequelize.sync({ alter: true })` puede ser práctico en desarrollo, pero es preferible controlar cambios de esquema mediante migraciones en entornos productivos.
- Docker Compose publica PostgreSQL y Ollama en puertos del host; esto puede no ser necesario o seguro fuera de un entorno de desarrollo.
- La disponibilidad del chatbot depende de Ollama y del modelo configurado.
- Telegram depende de un bot válido, dominio HTTPS y credenciales externas.
- El envío de correo depende de credenciales válidas y puede fallar sin impedir la creación del turno.

### Productos y comportamiento

- El README indica que el frontend no procesa pagos.
- El README anterior menciona una cifra de 94 pruebas; la ejecución actual encontró 102 pruebas, por lo que esa documentación quedó desactualizada.
- La interfaz administradora no permite editar directamente un turno; la operación vigente se realiza cancelando y creando otro, aunque el backend ahora incorpora una ruta de edición/reprogramación.

## 10. Recomendaciones

1. Levantar el entorno con `docker compose up -d --build` antes de ejecutar las pruebas integradas.
2. Ejecutar nuevamente `npm test` dentro del contenedor backend o con `DB_HOST=localhost` y PostgreSQL disponible.
3. Agregar al frontend pruebas unitarias y end-to-end para reserva, autenticación y administración.
4. Incorporar ejecución automática de build y tests en CI/CD.
5. Reemplazar el uso de `sequelize.sync({ alter: true })` por migraciones versionadas en producción.
6. Revisar y reemplazar secretos y contraseñas de desarrollo antes de publicar.
7. Migrar la configuración de Vite a `import.meta.dirname` para evitar la advertencia futura.
8. Mantener README y resultados de testing sincronizados con las pruebas reales.
9. Documentar variables obligatorias y opcionales por entorno.
10. Validar de extremo a extremo la reserva, cancelación, reprogramación, Telegram y correo.
