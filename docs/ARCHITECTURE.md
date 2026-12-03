# 🏗️ Arquitectura de Agendia

Documento que describe la arquitectura general del sistema, componentes, capas y cómo se comunican.

## 📐 Visión General

```
┌─────────────────────────────────────────────────────────────┐
│                      Cliente (Navegador)                     │
│                                                               │
│  ┌────────────────────────────────────────────────────────┐  │
│  │              Frontend (React + TypeScript)              │  │
│  │  ┌────────────────────────────────────────────────────┐ │  │
│  │  │  Módulos de Negocio                                 │ │  │
│  │  │  ├── Agendia (Búsqueda de centros)                 │ │  │
│  │  │  ├── Client (Reserva de turnos)                    │ │  │
│  │  │  ├── Owner (Admin de centro)                       │ │  │
│  │  │  ├── SuperAdmin (Administración global)            │ │  │
│  │  │  └── Telegram (Registro por Telegram)              │ │  │
│  │  └────────────────────────────────────────────────────┘ │  │
│  │  ┌────────────────────────────────────────────────────┐ │  │
│  │  │  Componentes Compartidos + Routing                  │ │  │
│  │  └────────────────────────────────────────────────────┘ │  │
│  │  ┌────────────────────────────────────────────────────┐ │  │
│  │  │  Cliente HTTP (Servicios de API)                    │ │  │
│  │  └────────────────────────────────────────────────────┘ │  │
│  └────────────────────────────────────────────────────────┘  │
│                           HTTP/REST                          │
└─────────────────────────────────────────────────────────────┘
                              ↓↑ /api
┌─────────────────────────────────────────────────────────────┐
│                   Backend API (Node.js)                      │
│                                                               │
│  ┌────────────────────────────────────────────────────────┐  │
│  │               Express Application                       │  │
│  │  ┌────────────────────────────────────────────────────┐ │  │
│  │  │  Routes & Controllers                               │ │  │
│  │  │  ├── /api/auth (Autenticación)                      │ │  │
│  │  │  ├── /api/centros (Centros)                         │ │  │
│  │  │  ├── /api/servicios (Servicios)                     │ │  │
│  │  │  ├── /api/profesionales (Profesionales)             │ │  │
│  │  │  ├── /api/disponibilidad (Disponibilidad)           │ │  │
│  │  │  ├── /api/turnos (Turnos)                           │ │  │
│  │  │  ├── /api/usuarios (Usuarios)                       │ │  │
│  │  │  └── /webhooks/telegram (Telegram)                  │ │  │
│  │  └────────────────────────────────────────────────────┘ │  │
│  │  ┌────────────────────────────────────────────────────┐ │  │
│  │  │  Middleware                                         │ │  │
│  │  │  ├── Autenticación (JWT)                            │ │  │
│  │  │  ├── Validación de entrada                          │ │  │
│  │  │  ├── Autorización (roles)                           │ │  │
│  │  │  └── Error handling                                 │ │  │
│  │  └────────────────────────────────────────────────────┘ │  │
│  │  ┌────────────────────────────────────────────────────┐ │  │
│  │  │  Business Logic (Services)                          │ │  │
│  │  │  ├── TurnoService (Lógica de turnos)                │ │  │
│  │  │  ├── HorarioService (Cálculo de disponibilidad)     │ │  │
│  │  │  ├── AuthService (Autenticación)                    │ │  │
│  │  │  └── Otros servicios de negocio                     │ │  │
│  │  └────────────────────────────────────────────────────┘ │  │
│  │  ┌────────────────────────────────────────────────────┐ │  │
│  │  │  Data Access Layer (Sequelize ORM)                  │ │  │
│  │  │  ├── Models (Centro, Usuario, Turno, etc.)          │ │  │
│  │  │  ├── Validaciones de modelo                         │ │  │
│  │  │  └── Hooks de ciclo de vida                         │ │  │
│  │  └────────────────────────────────────────────────────┘ │  │
│  └────────────────────────────────────────────────────────┘  │
│                                                               │
│         ↓ SQL / Transacciones                               │
└─────────────────────────────────────────────────────────────┘
                              ↓↑
┌─────────────────────────────────────────────────────────────┐
│              PostgreSQL Database (Persistencia)              │
│                                                               │
│  Tablas principales:                                        │
│  ├── centros                                                │
│  ├── usuarios                                               │
│  ├── servicios                                              │
│  ├── profesionales                                          │
│  ├── disponibilidades                                       │
│  ├── turnos                                                 │
│  └── (Tablas de auditoría y control)                       │
│                                                               │
└─────────────────────────────────────────────────────────────┘

Servicios Externos (Opcionales):
├── 🤖 Ollama (IA para chatbot Telegram)
├── 📧 Email (Notificaciones por correo)
└── 💬 Telegram Bot API (Integración de chatbot)
```

---

## 🎯 Capas de la Aplicación

### 1. **Presentation Layer (Frontend - React)**

**Responsabilidad:** Renderizar la UI y capturar interacciones del usuario.

**Componentes:**

| Módulo | Ruta | Responsabilidad |
|--------|------|-----------------|
| **Agendia** | `/` | Búsqueda de centros públicos |
| **Client** | `/buscar/centros`, `/centros/:slug` | Reserva de turnos, consulta de turnos propios |
| **Owner** | `/admin` | Panel de administración de centro |
| **SuperAdmin** | `/admin` | Gestión global de centros y usuarios |
| **Telegram** | `/registro-telegram` | Finalización de registro por Telegram |

**Comunicación:**

```
Componente React
    ↓ (useState, useEffect)
Router (React Router 7)
    ↓ (dispatch actions)
Services (Cliente HTTP)
    ↓ (fetch/axios)
Backend API
```

---

### 2. **API Layer (Backend - Express)**

**Responsabilidad:** Validar solicitudes, orquestar lógica de negocio, coordinar persistencia.

**Rutas Principales:**

```
POST   /api/auth/register          Registro de usuario cliente
POST   /api/auth/login             Login de cualquier rol
GET    /api/health                 Health check

GET    /api/centros                Listar centros públicos
GET    /api/centros/:slug          Centro específico (público)

GET    /api/centros/:id/servicios  Servicios de un centro
GET    /api/centros/:id/profesionales  Profesionales de un centro
GET    /api/disponibilidad         Horarios disponibles

POST   /api/turnos                 Crear turno (cliente)
GET    /api/turnos                 Listar turnos del usuario
PATCH  /api/turnos/:id             Modificar turno (admin)
DELETE /api/turnos/:id             Cancelar turno

[Más rutas en docs/swagger.yaml]
```

**Autenticación:**

- **Mecanismo:** JWT en header `Authorization: Bearer <token>`
- **Roles:** `CLIENTE`, `ADMIN_CENTRO`, `SUPERADMIN`
- **Expiración:** Configurable, default 7 días

---

### 3. **Business Logic Layer (Services)**

**Responsabilidad:** Implementar reglas de negocio, validaciones, cálculos complejos.

**Servicios Clave:**

| Servicio | Responsabilidad |
|----------|-----------------|
| **TurnoService** | Crear, modificar, cancelar turnos; validar disponibilidad |
| **HorarioService** | Calcular horarios disponibles considerando profesionales y turnos |
| **AuthService** | Autenticación, generación de JWT, validación |
| **CentroService** | Gestión de centros y configuración pública |
| **UsuarioService** | Crear usuarios, validar contraseñas, gestión de roles |
| **TelegramService** | Comunicación con Telegram, registro de usuarios |

**Validaciones de Negocio:**

```javascript
// Ejemplo: Crear turno
1. Validar que el centro existe y está activo
2. Validar que el profesional existe y pertenece al centro
3. Validar que el horario está disponible
4. Validar que el cliente no tiene conflictos de horario
5. Crear turno en la BD
6. Enviar confirmación por email (si está configurado)
```

---

### 4. **Data Access Layer (ORM - Sequelize)**

**Responsabilidad:** Mapeo de objetos a tablas, migraciones, consultas tipadas.

**Modelos Principales:**

```
Centro
├── id (PK)
├── nombre
├── descripcion
├── slug (único)
├── estado (activo/inactivo)
├── imagen_banner
└── relaciones
    ├── hasMany(Usuario) [admins]
    ├── hasMany(Servicio)
    ├── hasMany(Profesional)
    └── hasMany(Turno)

Usuario
├── id (PK)
├── email (único)
├── nombre
├── telefono
├── rol (CLIENTE, ADMIN_CENTRO, SUPERADMIN)
├── contraseña_hash
├── centro_id (FK)
└── relaciones
    ├── belongsTo(Centro)
    └── hasMany(Turno)

Turno
├── id (PK)
├── centro_id (FK)
├── usuario_id (FK)
├── profesional_id (FK)
├── servicio_id (FK)
├── fecha_inicio
├── fecha_fin
├── estado (confirmado, cancelado, etc.)
└── relaciones
    ├── belongsTo(Centro)
    ├── belongsTo(Usuario)
    ├── belongsTo(Profesional)
    └── belongsTo(Servicio)

[Más modelos en Backend/src/db/models/]
```

---

### 5. **Database Layer (PostgreSQL)**

**Responsabilidad:** Almacenamiento persistente, integridad de datos.

**Características:**

- **Versión:** PostgreSQL 15
- **Migraciones:** Sequelize CLI
- **Seeders:** Script personalizado (`npm run seed`)
- **Índices:** En columnas frecuentemente consultadas (email, slug, etc.)
- **Triggers:** Para auditoría y validaciones complejas (si las hay)

---

## 🔄 Flujos de Datos Principales

### Flujo 1: Búsqueda y Reserva de Turno (Cliente)

```
1. Cliente abre http://localhost:5173/buscar/centros
   ↓
2. Frontend: BuscarCentros.tsx → useEffect fetcha GET /api/centros
   ↓
3. Backend: router.get('/centros') → CentroController.listar()
   ↓
4. CentroController: Llama a CentroService.listarPublicos()
   ↓
5. CentroService: Consulta Centro.findAll({ where: { estado: 'activo' } })
   ↓
6. ORM (Sequelize): Genera SELECT y ejecuta en PostgreSQL
   ↓
7. PostgreSQL: Retorna lista de centros
   ↓
8. Response viaja de vuelta: PostgreSQL → Sequelize → Service → Controller → HTTP → Frontend
   ↓
9. Frontend: React actualiza estado, renderiza lista de centros
   ↓
10. Cliente hace click en un centro
   ↓
11. Frontend: Navega a /centros/:slug → Fetcha GET /api/centros/:slug
    [Repite pasos similares para obtener detalles del centro, servicios, profesionales]
    ↓
12. Cliente selecciona servicio → Fetcha GET /api/disponibilidad
   ↓
13. Backend: HorarioService.calcularDisponibilidad()
    - Obtiene horarios del profesional
    - Consulta turnos existentes
    - Filtra horarios disponibles
   ↓
14. Frontend: Muestra horarios disponibles
   ↓
15. Cliente selecciona horario y confirma → POST /api/turnos
   ↓
16. Backend: TurnoService.crearTurno()
    - Valida disponibilidad
    - Crea registro en BD
    - Envía email de confirmación (opcional)
   ↓
17. Frontend: Muestra confirmación
```

### Flujo 2: Login y Autenticación

```
1. Cliente ingresa credenciales en formulario de login
   ↓
2. Frontend: FormLogin → POST /api/auth/login
   {
     "email": "admin@bellavista.com",
     "contraseña": "Password123*"
   }
   ↓
3. Backend: AuthController.login()
   - Busca usuario por email
   - Valida contraseña (bcrypt)
   - Genera JWT
   - Retorna token y datos del usuario
   ↓
4. Frontend: Almacena token en localStorage
   localStorage.setItem('token', token)
   ↓
5. En siguientes requests, Frontend incluye token:
   headers: { Authorization: `Bearer ${token}` }
   ↓
6. Backend: Middleware de autenticación valida token
   - Verifica firma JWT
   - Extrae rol del usuario
   - Adjunta usuario al request: req.user = { id, role, ... }
   ↓
7. Controller accede a req.user para autorizar acción
   if (req.user.role !== 'ADMIN_CENTRO') throw new UnauthorizedError()
```

### Flujo 3: Panel Admin - Gestionar Turnos

```
1. Admin entra a http://localhost:5173/admin
   ↓
2. Frontend: AdminPanel → Protegido por PrivateRoute
   - Verifica token en localStorage
   - Si no existe, redirige a login
   ↓
3. AdminPanel fetcha GET /api/admin/turnos?centro_id=1
   ↓
4. Backend: Middleware valida JWT y verifica admin
   ↓
5. TurnoController.listarPorCentro() → TurnoService
   ↓
6. ORM: Turno.findAll({ where: { centro_id: 1 }, include: [...] })
   ↓
7. Retorna turnos con detalles de cliente, profesional, servicio
   ↓
8. Frontend: Renderiza tabla/calendario de turnos
   ↓
9. Admin hace cambios (ej: reprogramar) → PATCH /api/turnos/:id
   ↓
10. Backend: Valida cambios, actualiza BD, notifica cliente
```

---

## 🔐 Seguridad

### Capas de Protección

| Capa | Mecanismo | Responsable |
|------|-----------|------------|
| **Transporte** | HTTPS (en producción) | Servidor web |
| **Autenticación** | JWT con firma | Backend |
| **Autorización** | Validación de rol | Middleware Backend |
| **Validación** | Schema validation | Backend |
| **SQL Injection** | Prepared statements (Sequelize) | ORM |
| **XSS** | Sanitización en Frontend | React (escapa por defecto) |
| **CORS** | Whitelist de orígenes | Backend |

### Flujo de Validación de Solicitud

```
Request HTTP
    ↓
1. CORS Check: ¿Origen permitido?
    ↓ No → 403 Forbidden
    ↓ Sí
2. Autenticación: ¿Token presente y válido?
    ↓ No/Inválido → 401 Unauthorized
    ↓ Válido
3. Autorización: ¿Rol tiene permiso?
    ↓ No → 403 Forbidden
    ↓ Sí
4. Validación de entrada: ¿Datos válidos (tipo, rango, formato)?
    ↓ No → 400 Bad Request
    ↓ Válido
5. Lógica de negocio: ¿Reglas de negocio se cumplen?
    ↓ No → 422 Unprocessable Entity
    ↓ Sí
6. Persistencia: ¿Cambios se guardan en BD?
    ↓ Error → 500 Internal Server Error
    ↓ Éxito → 200/201 Success
```

---

## 🔧 Configuración e Integración

### Variables de Entorno Críticas

**Frontend:**
- `VITE_API_URL` — Base URL para requests a API
- `VITE_PROXY_TARGET` — Destino del proxy en desarrollo

**Backend:**
- `DB_*` — Conexión a PostgreSQL
- `JWT_SECRET` — Clave para firmar tokens
- `NODE_ENV` — Entorno (development/production)
- `TELEGRAM_BOT_TOKEN`, etc. — Configuración de servicios externos

### Docker Compose Orquestación

```yaml
services:
  postgres:         # BD
    image: postgres:15
    ports: ["5432:5432"]
    volumes: [data_postgres:/var/lib/postgresql/data]
  
  backend:          # API
    build: ./Backend
    ports: ["4000:4000"]
    depends_on: [postgres]
    environment: [DB_HOST=postgres, ...]
    volumes: [./Backend:/app]  # Hot reload
  
  frontend:         # UI
    build: ./Frontend
    ports: ["5173:5173"]
    depends_on: [backend]
    # Vite proxy redirige /api a backend:4000
  
  ollama:           # (Opcional) IA
    image: ollama/ollama
    ports: ["11434:11434"]
  
  ngrok:            # (Opcional) Tunnel para Telegram
    image: ngrok/ngrok:latest
    # Expone backend:4000 a internet
```

---

## 📊 Modelos de Datos

### Diagrama de Relaciones (ER)

```
┌──────────────┐         ┌──────────────┐
│   CENTRO     │1───────∞│   USUARIO    │
├──────────────┤         ├──────────────┤
│ id (PK)      │         │ id (PK)      │
│ nombre       │         │ email        │
│ slug         │         │ rol          │
│ estado       │         │ centro_id(FK)│
└──────────────┘         └──────────────┘
      │1                        │∞
      │                         │
      ├─ ∞ ───┐                 ├─ ∞ ───┐
      │       │                 │       │
   ┌──┴───────────────────────────────┴────┐
   │        SERVICIO                        │
   ├─────────────────────────────────────────┤
   │ id (PK)                                 │
   │ centro_id (FK)                          │
   │ nombre                                  │
   │ precio                                  │
   │ duracion_minutos                        │
   └─────────────────────────────────────────┘
            │
            └─ ∞ ───┐
                    │
   ┌────────────────────────┐
   │      PROFESIONAL       │
   ├────────────────────────┤
   │ id (PK)                │
   │ centro_id (FK)         │
   │ nombre                 │
   │ especialidad           │
   └────────────────────────┘
            │
            ├─ ∞ ───┐
            │       │
   ┌────────────────────────────────────────┐
   │      DISPONIBILIDAD                    │
   ├────────────────────────────────────────┤
   │ id (PK)                                │
   │ profesional_id (FK)                    │
   │ dia_semana                             │
   │ hora_inicio                            │
   │ hora_fin                               │
   └────────────────────────────────────────┘
            │
            └─ 1 ───┐
                    │
   ┌────────────────────────────────────────┐
   │          TURNO                         │
   ├────────────────────────────────────────┤
   │ id (PK)                                │
   │ centro_id (FK)                         │
   │ usuario_id (FK) [cliente]              │
   │ profesional_id (FK)                    │
   │ servicio_id (FK)                       │
   │ fecha_inicio                           │
   │ fecha_fin                              │
   │ estado                                 │
   └────────────────────────────────────────┘
```

---

## 🚀 Despliegue

### Desarrollo Local

```bash
docker compose up -d --build
# Frontend: http://localhost:5173
# Backend: http://localhost:4000/api
```

### Staging/Producción

```bash
# En servidor
git clone https://github.com/Franco2912/estetica-sistema-turnos.git
cd estetica-sistema-turnos
# Configurar .env con valores seguros
docker compose up -d --build
# Configurar reverse proxy (nginx) hacia puerto 5173 y 4000
```

### Variables Críticas para Producción

| Variable | Dev | Producción |
|----------|-----|-----------|
| `NODE_ENV` | `development` | `production` |
| `JWT_SECRET` | Corto | Generar con `openssl rand -hex 32` |
| `DB_HOST` | `postgres` (local) | IP del servidor remoto |
| `DB_PASSWORD` | Simple | Contraseña fuerte y única |
| `CORS_ORIGIN` | `localhost:*` | Dominio público |
| `HTTPS` | No requerida | Obligatoria (certificado SSL) |

---

## 📈 Escalabilidad

### Consideraciones Futuras

1. **Caché (Redis):**
   - Sesiones de usuarios
   - Disponibilidad de horarios
   - Resultados de búsquedas

2. **API Gateway:**
   - Rate limiting
   - Autenticación centralizada
   - Enrutamiento

3. **Microservicios:**
   - Separar Telegram, Email, pagos
   - Escalado independiente

4. **Queue System (Bull/RabbitMQ):**
   - Procesamiento de emails
   - Notificaciones
   - Webhooks de Telegram

5. **Monitoreo:**
   - Prometheus + Grafana
   - ELK Stack (Elasticsearch, Logstash, Kibana)

---

**Versión:** 1.0.0  
**Última actualización:** Diciembre 2024
