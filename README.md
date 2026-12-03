# 🏥 Agendia — Plataforma de Gestión de Turnos

Plataforma web completa para la gestión de turnos en centros de estética. Permite a clientes buscar centros, reservar turnos y a administradores gestionar su operación completa.

## 📁 Estructura del Proyecto

```
estetica-sistema-turnos/
├── Frontend/              # Aplicación React + TypeScript con Vite
├── Backend/               # API REST con Node.js + Express + PostgreSQL
├── docs/                  # Documentación general
└── docker-compose.yml     # Orquestación de servicios
```

## 🚀 Inicio Rápido

**⏱️ 5 minutos para comenzar.** Para guía paso a paso, consulta [QUICKSTART.md](./QUICKSTART.md).

### Opción 1: Con Docker Compose (Recomendado)

```bash
# Desde la raíz del proyecto
docker compose up -d --build
```

Luego accede a:
- **Frontend:** `http://localhost:5173`
- **API:** `http://localhost:4000/api`
- **Admin:** Email `admin@bellavista.com` / Contraseña `Password123*`

> **Nota:** La primera vez descargará dependencias y preparará la base de datos automáticamente.

### Opción 2: Ejecución Local

#### Backend
```bash
cd Backend
npm install
npm run dev
```
> Requiere Node.js 22+, PostgreSQL corriendo localmente (o ajustar `.env`)

#### Frontend
```bash
cd Frontend
pnpm install
pnpm dev
```
> Requiere pnpm 10+

Luego abre `http://localhost:5173`

---

**📖 Consulta [QUICKSTART.md](./QUICKSTART.md) para una guía completa con credenciales, funcionalidades y troubleshooting rápido.**

---

## 📚 Documentación

### Frontend
- 📖 [Frontend README](./Frontend/README.md) — Funcionalidades, estructura de carpetas, instalación y comandos

### Backend
- 📖 [Backend README](./Backend/README.md) — API, migraciones, seeders, testing
- 📋 [Documentación OpenAPI](./Backend/docs/swagger.yaml) — Especificación de endpoints

---

## 🎯 Características Principales

### Para Clientes
- 🔍 Buscar centros por nombre
- 📅 Reservar turnos consultando disponibilidad
- 👤 Crear cuenta y gestionar reservas propias
- ❌ Cancelar turnos reservados

### Para Administradores de Centro
- 📊 Panel de control con resumen operativo
- 👨‍⚕️ Gestionar profesionales y sus disponibilidades
- 🛠️ Administrar servicios ofrecidos
- 👥 Consultar y gestionar clientes y turnos
- 🎨 Configurar presentación pública del centro
- 📅 Visualizar agenda

### Para Superadministradores
- 🏢 Crear y gestionar centros
- 📈 Consultar indicadores de operación
- 👤 Gestionar administradores por centro

---

## 🛠️ Tecnologías

### Frontend
- **React** 19 + **TypeScript**
- **React Router** 7
- **Vite** 8
- **CSS** personalizado

### Backend
- **Node.js** ES Modules
- **Express** — Framework web
- **PostgreSQL** 15 — Base de datos
- **Sequelize** — ORM
- **Jest** — Testing

---

## 📝 Configuración

### Variables de Entorno

Consulta los archivos `.env.example` en cada directorio:

- [Frontend/.env.example](./Frontend/.env.example)
- [Backend/.env.example](./Backend/.env.example)

Para desarrollo local, copia el archivo y ajusta los valores según tu entorno.

---

## ✅ Testing

### Backend
```bash
cd Backend
npm test
```

La suite incluye:
- ✓ Pruebas unitarias (cálculo de horarios, duraciones)
- ✓ Pruebas de integración HTTP (51 casos en 7 módulos)
- ✓ Validación de persistencia y correo simulados

**Resultado actual:** 94 casos ejecutados, 94 aprobados, 0 fallidos.

> **Nota:** El frontend no tiene suite de pruebas automatizadas en este momento.

---

## 🐳 Docker Compose

El proyecto incluye `docker-compose.yml` con:
- **frontend** — Vite en puerto 5173
- **backend** — API REST en puerto 4000
- **postgres** — Base de datos en puerto 5432
- **ollama** (opcional) — Modelos de IA para chatbot

Para incluir el servicio de Telegram/ngrok:
```bash
docker compose --profile tunnel up -d --build
```

Consulta [Backend/README.md](./Backend/README.md) para configuración detallada.

---

## 🌐 Acceso a la Aplicación

| Rol | Email | Contraseña | URL |
|-----|-------|-----------|-----|
| Superadmin | `superadmin@sistema.com` | `Password123*` | `/admin` |
| Admin Centro | `admin@bellavista.com` | `Password123*` | `/admin` |
| Admin Centro | `admin@aurora.com` | `Password123*` | `/admin` |
| Cliente | `ana.perez@example.com` | `Password123*` | `/buscar/centros` |

> ⚠️ Credenciales de desarrollo únicamente. Cambiar en producción.

---

## 📞 Endpoints Principales

| Ruta | Descripción |
|------|------------|
| `/` | Home - Búsqueda de centros o panel según rol |
| `/buscar/centros` | Búsqueda de centros públicos |
| `/centros/:slug` | Página pública de un centro |
| `/admin` | Panel de administración |
| `/mis-turnos` | Consulta de turnos propios (cliente) |
| `/registro` | Registro de cliente nuevo |

Para la especificación completa de endpoints, consulta [Backend/docs/swagger.yaml](./Backend/docs/swagger.yaml).

---

## 🔧 Mantenimiento

### Migraciones de Base de Datos
```bash
cd Backend
docker compose exec backend npx sequelize-cli db:migrate
```

### Poblar Datos Iniciales
```bash
docker compose exec backend npm run seed
```

### Reinicio Completo
```bash
docker compose down -v
docker compose up -d --build
docker compose exec backend npx sequelize-cli db:migrate
docker compose exec backend npm run seed
```

---

## 📖 Documentación Adicional

- [Frontend — Funcionalidades y estructura](./Frontend/README.md)
- [Backend — API, configuración, testing](./Backend/README.md)
- [Swagger — Especificación OpenAPI](./Backend/docs/swagger.yaml)
- [Ejemplos JSON — Request/Response](./Backend/docs/examples/)

---

## 📄 Licencia

Proyecto Integrador — 2024

---

**¿Problemas?** Consulta el README del [Frontend](./Frontend/README.md) o [Backend](./Backend/README.md) para información más específica.
