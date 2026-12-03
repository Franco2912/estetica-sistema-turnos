# 🔧 Troubleshooting — Solución de Problemas Comunes

Guía para resolver problemas frecuentes al desarrollar o ejecutar Agendia.

## 📑 Tabla de Contenidos

- [Frontend](#frontend)
- [Backend](#backend)
- [Base de Datos](#base-de-datos)
- [Docker](#docker)
- [Autenticación](#autenticación)
- [Telegram](#telegram)
- [Rendimiento](#rendimiento)

---

## 🎨 Frontend

### "Module not found" / "Cannot find module"

**Síntoma:** Error en la consola: `Cannot find module 'react'` o similar.

**Solución:**

```bash
cd Frontend

# 1. Elimina node_modules
rm -r node_modules pnpm-lock.yaml

# 2. Reinstala dependencias
pnpm install

# 3. Limpia cache de Vite
pnpm run dev  # Vite limpia automáticamente
```

**En Windows:**
```powershell
cd Frontend
Remove-Item -Recurse -Force node_modules
Remove-Item pnpm-lock.yaml
pnpm install
```

---

### "Cannot GET /:slug" — Ruta del centro no encontrada

**Síntoma:** Accedes al enlace directo de un centro y ves error 404.

**Causa:** Vite está serviendo el index.html pero React Router no reconoce la ruta.

**Solución:**

1. **Verifica el enlace** proporcionado por el centro y que React Router esté configurado correctamente.
2. **Asegúrate que la ruta esté definida** en `Frontend/src/routes/AppRoutes.tsx`:
   ```typescript
   <Route path="/:businessSlug" element={<ClientBookingPage />} />
   ```
3. **Verifica el orden de rutas** — Las rutas más específicas deben ir primero
4. **Reinicia el servidor de desarrollo:**
   ```bash
   pnpm dev
   ```

---

### "Failed to fetch" / "CORS Error"

**Síntoma:** Error en la consola: `Access to XMLHttpRequest has been blocked by CORS policy`.

**Causa:** Frontend y Backend están en orígenes diferentes o CORS no está configurado.

**Solución:**

1. **Verifica que el Backend esté corriendo:**
   ```bash
   curl http://localhost:4000/api/health
   ```

2. **En desarrollo con Vite**, el proxy está configurado en `vite.config.ts`. Verifica:
   ```typescript
   server: {
     proxy: {
       '/api': {
         target: 'http://localhost:4000',
         changeOrigin: true,
       }
     }
   }
   ```

3. **Si usas una URL de API diferente**, configura `.env.local`:
   ```env
   VITE_API_URL=http://localhost:4000/api
   VITE_PROXY_TARGET=http://localhost:4000
   ```

4. **Reinicia Vite:**
   ```bash
   pnpm dev
   ```

---

### CSS no se aplica / Estilos desaparecen

**Síntoma:** Los estilos no cargan o desaparecen después de navegar.

**Solución:**

1. **Verifica que CSS esté siendo importado** en `src/App.tsx`:
   ```typescript
   import './index.css';
   ```

2. **Limpia la caché del navegador:**
   - Abre DevTools (F12)
   - Right-click en el icono de refresh
   - Selecciona "Empty cache and hard refresh"

3. **Verifica rutas de importación de CSS** en componentes:
   ```typescript
   // ✅ Correcto
   import styles from './MiComponente.module.css';
   
   // ❌ Evitar
   import './../../styles/style.css';  // Rutas relativas frágiles
   ```

---

### Cambios no se reflejan en el navegador

**Síntoma:** Haces cambios en código pero el navegador no se actualiza.

**Solución:**

1. **Verifica que `pnpm dev` esté corriendo:**
   ```bash
   pnpm dev
   ```

2. **Revisa que Vite esté en modo watch:**
   - Deberías ver: `➜  Local: http://localhost:5173/`

3. **Si aún no funciona, reinicia:**
   ```bash
   # Ctrl+C para detener
   # Luego
   pnpm dev
   ```

4. **Limpia caché del navegador (Hard Reload):**
   - Windows: `Ctrl + Shift + R`
   - Mac: `Cmd + Shift + R`

---

### "localStorage is not defined"

**Síntoma:** Error durante SSR o en Node.js: `localStorage is not defined`.

**Solución:**

Verifica que `localStorage` solo se use en componentes que se renderizen en el navegador:

```typescript
// ✅ Correcto - Solo en useEffect
useEffect(() => {
  const token = localStorage.getItem('token');
  // ...
}, []);

// ❌ Evitar - En el nivel superior del módulo
const token = localStorage.getItem('token');
```

---

## 🛠️ Backend

### "Cannot connect to database"

**Síntoma:** Error: `connect ECONNREFUSED 127.0.0.1:5432`

**Solución:**

1. **Verifica que PostgreSQL esté corriendo:**
   ```bash
   # Con Docker
   docker compose ps
   
   # Deberías ver: postgres | UP
   ```

2. **Si PostgreSQL no está activo:**
   ```bash
   docker compose up -d postgres
   ```

3. **Verifica variables de entorno en `.env`:**
   ```bash
   cat .env | grep DB_
   ```

4. **En desarrollo local** (sin Docker):
   ```bash
   # Instala PostgreSQL
   # Luego ajusta .env con:
   DB_HOST=localhost
   DB_USER=postgres  # o tu usuario
   DB_PASSWORD=tu_contraseña
   ```

---

### "JWT is invalid" / "Invalid token"

**Síntoma:** Recibe error 401 después de login con token válido.

**Solución:**

1. **Verifica que `JWT_SECRET` sea el mismo en servidor y cliente:**
   ```bash
   # Backend
   cat .env | grep JWT_SECRET
   ```

2. **Si acabas de cambiar `JWT_SECRET`**, necesitas volver a hacer login con un nuevo token

3. **Regenera `JWT_SECRET` si está corrupto:**
   ```bash
   # Linux/Mac
   openssl rand -hex 32
   
   # Windows (PowerShell)
   [System.Convert]::ToBase64String((1..32 | ForEach-Object { Get-Random -Maximum 256 }))
   ```
   
   Luego actualiza `.env` y reinicia el servidor.

---

### "Database migrations are pending"

**Síntoma:** Error: `No migrations to run` o queries fallan con columnas que no existen.

**Solución:**

1. **Aplica migraciones pendientes:**
   ```bash
   docker compose exec backend npx sequelize-cli db:migrate
   ```

2. **Verifica estado de migraciones:**
   ```bash
   docker compose exec backend npx sequelize-cli db:migrate:status
   ```

3. **Si hay una migración rota**, deshaz y reaaplica:
   ```bash
   docker compose exec backend npx sequelize-cli db:migrate:undo
   docker compose exec backend npx sequelize-cli db:migrate
   ```

---

### "Port 4000 is already in use"

**Síntoma:** Error: `listen EADDRINUSE :::4000`

**Solución:**

```bash
# Encuentra el proceso usando puerto 4000
# Windows (PowerShell)
Get-Process -Id (Get-NetTCPConnection -LocalPort 4000 -ErrorAction Ignore).OwningProcess

# Linux/Mac
lsof -i :4000

# Termina el proceso (si es seguro) o usa otro puerto
# Cambia PORT en .env:
PORT=4001
```

---

### "Cannot find module 'node:test'"

**Síntoma:** Error al ejecutar `npm test` con Node.js < 18.

**Solución:**

1. **Verifica versión de Node:**
   ```bash
   node --version
   # Debe ser ≥ 18 (preferiblemente 22)
   ```

2. **Actualiza Node.js** si es necesario:
   - [nodejs.org](https://nodejs.org/)

---

### Tests pasan localmente pero fallan en CI/CD

**Síntoma:** `npm test` funciona pero falla en GitHub Actions/GitLab CI.

**Soluciones:**

1. **Verifica versión de Node en CI:**
   - Tu `package.json` requiere Node 22+
   - Asegúrate que el CI use la versión correcta

2. **Limpia datos de test:**
   ```bash
   npm test -- --no-coverage
   ```

3. **Revisa logs del CI** para errores específicos

---

## 🗄️ Base de Datos

### "ERROR: database 'estetica_db' does not exist"

**Síntoma:** Error durante migraciones.

**Solución:**

```bash
# Crea la base de datos
docker compose exec backend npx sequelize-cli db:create

# Luego aplica migraciones
docker compose exec backend npx sequelize-cli db:migrate
```

---

### "ERROR: permission denied for schema public"

**Síntoma:** Usuario de BD no tiene permisos suficientes.

**Solución:**

```bash
# Conecta a PostgreSQL
docker compose exec postgres psql -U postgres -d estetica_db

# Otorga permisos
GRANT ALL PRIVILEGES ON SCHEMA public TO usuario_estetica;
GRANT ALL PRIVILEGES ON ALL TABLES IN SCHEMA public TO usuario_estetica;
```

---

### "Cannot undo the last migration"

**Síntoma:** Error al hacer `db:migrate:undo`.

**Solución:**

```bash
# Verifica historial de migraciones
docker compose exec backend npx sequelize-cli db:migrate:status

# Deshaz una migración específica
docker compose exec backend npx sequelize-cli db:migrate:undo --name 20261020000001-initial.cjs
```

---

### Datos de test no aparecen en la BD

**Síntoma:** Ejecutaste seeders pero no hay datos.

**Solución:**

```bash
# Verifica que las migraciones se ejecutaron primero
docker compose exec backend npx sequelize-cli db:migrate:status

# Luego ejecuta seeders
docker compose exec backend npm run seed

# Verifica datos
docker compose exec postgres psql -U usuario_estetica -d estetica_db -c "SELECT COUNT(*) FROM centros;"
```

---

## 🐳 Docker

### "Docker daemon is not running"

**Síntoma:** Error: `Cannot connect to Docker daemon`.

**Solución:**

```bash
# Windows: Abre Docker Desktop
# Linux: Inicia el demonio
sudo systemctl start docker

# Verifica que funciona
docker --version
docker compose version
```

---

### "Service 'postgres' failed to start"

**Síntoma:** `docker compose up` falla para PostgreSQL.

**Solución:**

```bash
# Revisa logs de PostgreSQL
docker compose logs postgres

# Si hay conflicto de puerto:
# 1. Detén servicios
docker compose down -v

# 2. Verifica que el puerto 5432 esté disponible
# 3. Reinicia
docker compose up -d --build
```

---

### "Cannot find .env file"

**Síntoma:** Docker no puede leer variables de entorno.

**Solución:**

```bash
# Asegúrate que .env exista
# En Backend/
cp .env.example .env

# Docker Compose busca .env en la raíz
# Si necesitas ubicación diferente:
docker compose --env-file Backend/.env up -d
```

---

### "Volumes are mounted but files are not syncing"

**Síntoma:** Cambios locales no se reflejan en el contenedor.

**Solución:**

```bash
# Reinicia contenedores
docker compose restart

# O reconstruye
docker compose down -v
docker compose up -d --build
```

---

## 🔐 Autenticación

### "Invalid credentials" al hacer login

**Síntoma:** Email/contraseña correctos pero falla el login.

**Solución:**

1. **Verifica que el usuario exista:**
   ```bash
   docker compose exec postgres psql -U usuario_estetica -d estetica_db -c "SELECT email, rol FROM usuarios WHERE email='admin@bellavista.com';"
   ```

2. **Regenera datos de test:**
   ```bash
   docker compose exec backend npm run seed
   ```

3. **Verifica que esté usando credenciales correctas:**
   - Superadmin: `superadmin@sistema.com`
   - Admin: `admin@bellavista.com`
   - Contraseña: `Password123*` (default)

---

### "Token expired" / "Token not found"

**Síntoma:** Recibe error de autenticación aunque acabas de hacer login.

**Solución:**

1. **Verifica que el token se esté guardando en cliente:**
   - Abre DevTools (F12)
   - Ve a Application → Cookies/Storage
   - Busca el token (podría ser en `localStorage`, `sessionStorage` o cookies)

2. **Verifica la expiración en `.env`:**
   ```bash
   JWT_EXPIRES_IN=7d  # Cambiar si es muy corto
   ```

3. **Vuelve a hacer login**

---

## 💬 Telegram

### "Webhook returns 403 (Forbidden)"

**Síntoma:** Telegram no puede entregar mensajes.

**Solución:**

1. **Verifica que el secreto sea correcto:**
   ```bash
   # En .env
   cat .env | grep TELEGRAM_WEBHOOK_SECRET
   ```

2. **El secreto debe contener solo:** letras, números, `-`, `_` (1-256 caracteres)

3. **Vuelve a registrar el webhook:**
   ```powershell
   # Ver Backend/docs/README.md
   # Sección "Telegram Bot" para comandos de registro
   ```

---

### "Telegram bot doesn't respond"

**Síntoma:** Escribes en el bot pero no responde.

**Solución:**

1. **Verifica que el backend esté escuchando:**
   ```bash
   curl http://localhost:4000/api/health
   ```

2. **Revisa logs del backend:**
   ```bash
   docker compose logs -f --tail 100 backend
   ```

3. **Verifica configuración en `.env`:**
   ```bash
   TELEGRAM_BOT_TOKEN=  # ¿Está lleno?
   TELEGRAM_CENTRO_ID=1  # ¿Centro existe en BD?
   ```

4. **Comprueba que el webhook esté registrado:**
   ```powershell
   # Ver Backend/docs/README.md para script de verificación
   ```

---

### "Ollama model not found"

**Síntoma:** Error: `model not found`.

**Solución:**

```bash
# Descarga el modelo
docker compose exec ollama ollama pull qwen2.5

# Verifica modelos disponibles
docker compose exec ollama ollama list

# Actualiza .env si usas otro modelo
OLLAMA_MODEL=llama2  # u otro disponible
```

---

## 📊 Rendimiento

### "API requests are slow"

**Síntoma:** Las consultas tardan > 5 segundos.

**Solución:**

1. **Revisa logs del backend:**
   ```bash
   docker compose logs -f backend
   ```
   Busca queries SQL lentas.

2. **Verifica índices de BD:**
   ```bash
   docker compose exec postgres psql -U usuario_estetica -d estetica_db -c "\d+ centros"
   ```

3. **Aumenta timeout en cliente:**
   ```env
   # Frontend/.env.local
   VITE_API_TIMEOUT=60000  # 60 segundos
   ```

4. **Revisa recursos de máquina:**
   ```bash
   docker stats
   ```

---

### "Frontend build is slow"

**Síntoma:** `pnpm build` tarda mucho.

**Solución:**

```bash
# Analiza el bundle
pnpm build --mode analyze

# Elimina dependencias no usadas
pnpm remove <package>

# Actualiza pnpm
pnpm add -g pnpm@latest
```

---

### "Database queries are slow"

**Síntoma:** Migraciones o seeders tardan demasiado.

**Solución:**

```bash
# Verifica que PostgreSQL tenga recursos suficientes
docker compose logs postgres | grep memory

# Aumenta recursos en docker-compose.yml:
# services:
#   postgres:
#     deploy:
#       resources:
#         limits:
#           memory: 2G
```

---

## 📞 Si Nada Funciona

1. **Reinicia todo completamente:**
   ```bash
   docker compose down -v
   rm -rf Backend/node_modules Frontend/node_modules
   docker compose up -d --build
   docker compose exec backend npx sequelize-cli db:migrate
   docker compose exec backend npm run seed
   ```

2. **Revisa logs de todos los servicios:**
   ```bash
   docker compose logs -f
   ```

3. **Abre un [Issue](https://github.com/Franco2912/estetica-sistema-turnos/issues)** con:
   - Descripción del problema
   - Pasos para reproducirlo
   - Logs relevantes
   - Tu sistema operativo y versiones

---

**¡Esperamos haber resuelto tu problema! 🎉**
