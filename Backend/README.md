# 🛠️ Agendia — Backend API

API REST desarrollada con Node.js, Express y PostgreSQL para la gestión de turnos en centros de estética. Incluye autenticación, modelado de datos, agenda inteligente y validaciones de negocio.

## 🚀 Inicio Rápido

### Requisitos
- **Node.js** 22+
- **npm** 10+ o **pnpm** 10+
- **Docker y Docker Compose** (recomendado)
- **PostgreSQL** 15 (si ejecutas localmente sin Docker)

### Con Docker Compose

```bash
# Desde la carpeta Backend/
docker compose up -d --build
```

La API estará disponible en `http://localhost:4000/api`. La base de datos se configura automáticamente.

### Sin Docker (Ejecución Local)

1. **Instala dependencias:**
   ```bash
   npm install
   ```

2. **Configura variables de entorno:**
   ```bash
   cp .env.example .env
   ```
   Ajusta `DB_HOST`, `DB_USER`, `DB_PASSWORD` según tu instalación de PostgreSQL.

3. **Inicia el servidor:**
   ```bash
   npm run dev
   ```

---

## 📋 Estructura Principal

```
Backend/
├── src/
│   ├── config/            # Configuración de Express, middleware
│   ├── db/
│   │   ├── config/        # Configuración de Sequelize
│   │   ├── migrations/    # Migraciones de base de datos
│   │   ├── models/        # Modelos Sequelize
│   │   └── seeders/       # Datos iniciales
│   ├── routes/            # Rutas agrupadas por módulo
│   ├── controllers/       # Lógica de negocio
│   ├── middleware/        # Autenticación, validación
│   ├── services/          # Servicios reutilizables
│   ├── utils/             # Funciones auxiliares
│   └── app.js             # Exporta la app de Express
├── index.js               # Punto de entrada (inicia servidor)
├── .env.example           # Variables de entorno de referencia
├── package.json
├── .sequelizerc            # Config CLI de Sequelize
├── Dockerfile
└── docs/
    ├── README.md          # Documentación detallada
    ├── swagger.yaml       # Especificación OpenAPI
    └── examples/          # Ejemplos de request/response
```

---

## ⚙️ Configuración

### Variables de Entorno

Copia `.env.example` a `.env` y ajusta los valores:

```bash
cp .env.example .env
```

**Variables principales:**

| Variable | Desarrollo | Producción | Descripción |
|----------|-----------|-----------|------------|
| `DB_HOST` | `localhost` | IP/Host del servidor | Host de PostgreSQL |
| `DB_PORT` | `5432` | `5432` | Puerto de PostgreSQL |
| `DB_USER` | `usuario_estetica` | — | Usuario con permisos |
| `DB_PASSWORD` | `clave_secreta_estetica` | — | ⚠️ Cambiar en producción |
| `DB_NAME` | `estetica_db` | — | Nombre de la base de datos |
| `DB_DIALECT` | `postgres` | `postgres` | Motor de BD |
| `NODE_ENV` | `development` | `production` | Entorno |
| `PORT` | `4000` | `4000` | Puerto del servidor |
| `JWT_SECRET` | — | — | ⚠️ Generar valor único y seguro |
| `TELEGRAM_BOT_TOKEN` | — | — | Token de @BotFather (si usas Telegram) |
| `TELEGRAM_CENTRO_ID` | — | — | ID del centro para Telegram |

Consulta `.env.example` para la lista completa.

Para enviar correos de turnos, configura `EMAIL_USER` con una cuenta de Gmail y `EMAIL_APP_PASSWORD` con su contraseña de aplicación en `Backend/.env`. No compartas ni subas estas credenciales. Si usas Docker Compose, recrea el contenedor backend después de editar el archivo para cargar los nuevos valores: `docker compose up -d --no-deps --force-recreate backend`. El turno se guarda aunque el correo falle y el panel avisa del error.

---

## 🗄️ Base de Datos

### Crear la Base de Datos

```bash
docker compose exec backend npx sequelize-cli db:create
```

### Aplicar Migraciones

```bash
docker compose exec backend npx sequelize-cli db:migrate
```

### Ver Estado de Migraciones

```bash
docker compose exec backend npx sequelize-cli db:migrate:status
```

### Crear una Nueva Migración

```bash
docker compose exec backend npx sequelize-cli migration:generate --name nombre-descriptivo
```

### Deshacer Migraciones (Rollback)

```bash
# Última migración
docker compose exec backend npx sequelize-cli db:migrate:undo

# Migración específica
docker compose exec backend npx sequelize-cli db:migrate:undo --name 20261020000001-add-email.cjs

# Todas las migraciones
docker compose exec backend npx sequelize-cli db:migrate:undo:all
```

---

## 🌱 Poblamiento de Datos (Seeders)

El proyecto usa un script personalizado en `src/db/seeders/seed.js` en lugar de los seeders estándar de Sequelize.

### Ejecutar Seeders

```bash
docker compose exec backend npm run seed
```

Este script crea de forma idempotente:
- 2 centros de estética (`Bella Vista`, `Aurora Spa`)
- 5 servicios por centro
- 2 profesionales por centro
- 5 usuarios cliente distribuidos
- 1 Admin de Centro por centro
- 1 Superadmin global

**Credenciales de desarrollo:**

| Rol | Email | Contraseña |
|-----|-------|-----------|
| Superadmin | `superadmin@sistema.com` | `Password123*` |
| Admin Bella Vista | `admin@bellavista.com` | `Password123*` |
| Admin Aurora | `admin@aurora.com` | `Password123*` |
| Cliente | `ana.perez@example.com` | `Password123*` |
| Cliente | `bruno.lopez@example.com` | `Password123*` |
| Cliente | `carla.gomez@example.com` | `Password123*` |
| Cliente | `diego.fernandez@example.com` | `Password123*` |
| Cliente | `elena.martinez@example.com` | `Password123*` |

> ⚠️ Cambiar credenciales en producción.

---

## ✅ Testing

### Ejecutar Pruebas

```bash
npm test
```

### Estrategia de Testing

**Pruebas Implementadas:**

- **Unitarias:** Cálculo de horarios, duraciones exactas, separación entre turnos
- **Integración HTTP:** Health check, validación de JSON
- **Endpoints:** 51 casos cubriendo los 7 módulos principales
  - Autenticación (`auth.test.js`)
  - Centros (`centro.test.js`)
  - Disponibilidad (`disponibilidad.test.js`)
  - Profesionales (`profesional.test.js`)
  - Servicios (`servicio.test.js`)
  - Turnos (`turno.test.js`)
  - Usuarios (`usuario.test.js`)

**Resultado Actual:** 94 casos ejecutados, 94 aprobados, 0 fallidos.

**Cobertura:** Persistencia y correo simulados para no afectar datos reales.

### Mejoras de Cobertura Sugeridas

1. Agregar pruebas unitarias para validaciones y reglas de negocio
2. Crear suite de integración contra PostgreSQL exclusiva de testing
3. Simular/sustituir servicios externos (correo, Ollama, Telegram)
4. Implementar pruebas end-to-end para flujos críticos
5. Ejecutar `npm test` en CI/CD antes de desplegar

---

## 📊 Modelos de Datos

**Modelos Principales:**

| Modelo | Descripción |
|--------|------------|
| `Centro` | Centro de estética con configuración pública |
| `Usuario` | Cliente, Admin de Centro o Superadmin |
| `Servicio` | Tipos de servicios ofrecidos (masaje, manicura, etc.) |
| `Profesional` | Empleados del centro con especialidades |
| `Disponibilidad` | Horarios semanales por profesional |
| `Turno` | Reserva confirmada de cliente |

---

## 🔐 Autenticación y Autorización

La API usa **JWT** (JSON Web Tokens) para autenticación.

### Flujo de Autenticación

1. Cliente envía credenciales a `POST /api/auth/login`
2. API retorna JWT con rol (`CLIENTE`, `ADMIN_CENTRO`, `SUPERADMIN`)
3. Cliente incluye token en header: `Authorization: Bearer <token>`
4. Middleware valida token y verificar rol para acceso a endpoints

### Rutas Públicas

- `GET /api/health` — Health check
- `GET /api/centros` — Listar centros públicos
- `GET /api/centros/:slug` — Página pública de un centro
- `POST /api/auth/register` — Registro de cliente
- `POST /api/auth/login` — Login

### Rutas Protegidas

Requieren JWT válido y rol específico en headers.

Consulta [swagger.yaml](./docs/swagger.yaml) para la especificación completa.

---

## 🚀 Despliegue

### Con Docker Compose (Desarrollo/Staging)

```bash
docker compose up -d --build
```

### Producción

1. Configura variables de entorno seguras (`.env`)
2. Genera un `JWT_SECRET` único y complejo
3. Configura base de datos remota en `DB_HOST`
4. Ejecuta migraciones: `npm run migrate`
5. Inicia con: `npm run start` (nodo en producción)

---

## 📋 Comandos Disponibles

| Comando | Descripción |
|---------|------------|
| `npm run dev` | Inicia servidor con nodemon (recarga en cambios) |
| `npm start` | Inicia servidor en modo producción |
| `npm test` | Ejecuta suite de pruebas |
| `npm run seed` | Pobla base de datos con datos iniciales |
| `npm run migrate` | Aplica migraciones pendientes |
| `npm run migrate:status` | Muestra estado de migraciones |

---

## 🐳 Docker

### Construir Imagen

```bash
docker build -t agendia-backend .
```

### Ejecutar Contenedor

```bash
docker run -p 4000:4000 --env-file .env agendia-backend
```

---

## 🌐 API Documentation

La documentación completa de endpoints está disponible en:

- **OpenAPI/Swagger:** [docs/swagger.yaml](./docs/swagger.yaml)
- **Ejemplos JSON:** [docs/examples/](./docs/examples/)
- **Documentación Detallada:** [docs/README.md](./docs/README.md)

Puedes importar `swagger.yaml` en [Swagger Editor](https://editor.swagger.io/) para explorar interactivamente.

---

## 🔧 Troubleshooting

### "Cannot connect to database"

```bash
# Verifica que PostgreSQL esté corriendo
docker compose logs -f postgres

# Verifica variables de entorno en .env
cat .env | grep DB_
```

### "JWT is invalid"

Regenera un `JWT_SECRET` en `.env` y reinicia el servidor.

### Cambios no se reflejan

En desarrollo con Docker:
```bash
# Reinicia el contenedor
docker compose restart backend

# O reconstruye
docker compose up -d --build
```

---

## 📚 Documentación Adicional

- [Documentación Detallada](./docs/README.md) — Configuración, Telegram, Ollama
- [Swagger OpenAPI](./docs/swagger.yaml) — Especificación de endpoints
- [README Raíz](../README.md) — Información general del proyecto

---

**Versión:** 1.0.0  
**Última actualización:** Diciembre 2024
