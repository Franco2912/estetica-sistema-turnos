# 🚀 Guía de Inicio Rápido — Agendia

Comienza con Agendia en **5 minutos**.

## ⚡ Opción 1: Con Docker (Recomendado)

```bash
# 1. Clona el repositorio
git clone https://github.com/Franco2912/estetica-sistema-turnos.git
cd estetica-sistema-turnos

# 2. Inicia los servicios (incluye frontend, backend, BD)
docker compose up -d --build

# 3. Accede a:
# Frontend: http://localhost:5173
# API: http://localhost:4000/api
# Admin: http://localhost:5173/admin
# Email: admin@bellavista.com
# Contraseña: Password123*
```

**Listo en 3 comandos.** La base de datos se configura automáticamente.

---

## 🛠️ Opción 2: Local (Sin Docker)

### Backend

```bash
cd Backend
npm install
cp .env.example .env
# Ajusta DB_HOST=localhost en .env si PostgreSQL está local
npm run dev
```

**Requisitos:** Node.js 22+, PostgreSQL corriendo

### Frontend

```bash
cd Frontend
pnpm install
pnpm dev
```

**Requisitos:** pnpm 10+

---

## 📋 Primeros Pasos

### 1. Acceder a la Aplicación

| Rol | Email | Contraseña | URL |
|-----|-------|-----------|-----|
| Admin | `admin@bellavista.com` | `Password123*` | `/admin` |
| Usuario | `ana.perez@example.com` | `Password123*` | `/:slug` (enlace del centro) |
| Superadmin | `superadmin@sistema.com` | `Password123*` | `/admin` |

### 2. Funcionalidades Básicas

**Como Usuario (Cliente):**
- 🔗 Abre el enlace `/:slug` proporcionado por el centro
- 📅 Selecciona un servicio y profesional
- 📝 Elige un horario disponible
- 📌 Crea tu turno

**Como Admin de Centro:**
- 📊 Visualiza dashboard en `/admin`
- 👤 Gestiona profesionales y servicios
- 📅 Visualiza agenda de turnos
- 🛠️ Configura descripción y datos del centro

**Como Superadmin:**
- 🏢 Crea y gestiona centros
- 📈 Visualiza indicadores
- 👨‍💼 Gestiona admins por centro

---

## 🔧 Configuración de Entorno

### Frontend

```bash
cd Frontend
cp .env.example .env.local
```

Variables principales:
- `VITE_API_URL=/api` — API en desarrollo (redirigida)
- `VITE_PROXY_TARGET=http://localhost:4000` — Destino en dev

### Backend

```bash
cd Backend
cp .env.example .env
```

Variables principales:
- `DB_HOST=postgres` — En Docker, `localhost` si es local
- `DB_USER=usuario_estetica`
- `DB_PASSWORD=clave_secreta_estetica`
- `JWT_SECRET=your_secret_key` — ⚠️ Cambiar en producción

---

## 📊 Base de Datos

La base de datos se inicializa automáticamente. Si necesitas reiniciar:

```bash
# Con Docker
docker compose down -v              # Elimina volumen
docker compose up -d --build        # Reinicia

# Local
# Elimina BD manualmente y rearranca
```

### Dados de Prueba

Se cargan automáticamente 2 centros con servicios, profesionales y usuarios.

**Para recargar datos:**

```bash
docker compose exec backend npm run seed
```

---

## ✅ Verificar que Todo Funciona

### Health Check

```bash
# API está corriendo
curl http://localhost:4000/api/health

# Respuesta esperada:
# {"status":"ok"}
```

### Acceso Frontend

Abre en navegador: `http://localhost:5173`

---

## 🐛 Problemas Comunes

| Problema | Solución |
|----------|----------|
| **"Cannot connect to database"** | Verifica que PostgreSQL esté corriendo: `docker compose ps` |
| **"Cannot GET /:slug"** | Verifica el enlace del centro y reinicia Vite: `pnpm dev` en Frontend |
| **"CORS Error"** | Verifica proxy en `vite.config.ts` |
| **"Token inválido"** | Vuelve a hacer login |
| **Puerto 5173 ocupado** | Cambia puerto: `pnpm dev -- --port 5174` |

**Para más soluciones:** Consulta [TROUBLESHOOTING.md](./TROUBLESHOOTING.md)

---

## 📚 Documentación Completa

Después de esta guía rápida, consulta:

- **[README.md](./README.md)** — Visión general del proyecto
- **[Frontend/README.md](./Frontend/README.md)** — Detalles del frontend
- **[Backend/README.md](./Backend/README.md)** — Detalles del backend
- **[TROUBLESHOOTING.md](./TROUBLESHOOTING.md)** — Resolver problemas
- **[docs/ARCHITECTURE.md](./docs/ARCHITECTURE.md)** — Arquitectura del sistema

---

## 🚀 Próximos Pasos

1. **Explora el código:** Comienza en `src/` del frontend o backend
2. **Realiza cambios:** Modifica algo pequeño y verifica que funciona
3. **Lee la arquitectura:** Entiende cómo se comunican frontend y backend

---

## 💬 ¿Dudas?

- **Error específico:** Consulta [TROUBLESHOOTING.md](./TROUBLESHOOTING.md)
- **Cómo funciona X:** Consulta [docs/ARCHITECTURE.md](./docs/ARCHITECTURE.md)

---

**¡Listo para comenzar!** 🎉

Versión: 1.0  
Última actualización: Diciembre 2024
