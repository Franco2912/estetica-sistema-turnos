# 📖 Documentación del Backend API

Esta guía explica cómo levantar el entorno de backend con Docker, administrar la base de datos PostgreSQL mediante migraciones de Sequelize y poblar el sistema con datos iniciales de desarrollo.

---

## 🛠️ Requisitos Previos

- **Docker Engine** o **Docker Desktop** con Docker Compose.
- **Git** (para clonación de repositorio).

> **Nota:** No se requiere instalación local de Node.js ni PostgreSQL si se utiliza la ejecución en contenedores con Docker Compose.

---

## 🚀 Opción: 1. Levantar el Proyecto con Docker

El archivo `docker-compose.yml` gestiona la infraestructura mediante dos servicios interconectados dentro de la red `red-estetica`:

- **`postgres`**: PostgreSQL 15 en puerto `5432`, base de datos `estetica_db` (o `turnos_multinegocio`).
- **`backend`**: Aplicación Node.js (ES Modules) en puerto `4000`, configurada para conectarse al host de base de datos `postgres`.

## a - Iniciar los Servicios
Desde la raíz del backend (`/Backend`):

```bash
docker-compose up -d --build
```
*(También es válido `docker compose up -d --build` en versiones recientes).*

### b - Verificar el Estado de los Contenedores
```bash
docker-compose ps
docker-compose logs -f backend
docker-compose logs -f postgres
```
*(Para salir de los logs presionar `Ctrl + C`; los servicios permanecerán en ejecución).*

La API estará accesible en `http://localhost:4000`. El volumen de la aplicación sincroniza la carpeta local con `/app` en el contenedor para reflejar cambios en tiempo real.

Dentro de Docker, el backend se conecta a Ollama mediante `http://ollama:11434`; no uses `localhost` para esta conexión, porque apuntaría al propio contenedor del backend. La primera vez, descarga el modelo configurado en `OLLAMA_MODEL` (por defecto `qwen2.5`):

```bash
docker compose exec ollama ollama pull qwen2.5
docker compose exec ollama ollama list
```

Compose espera a que PostgreSQL y Ollama estén disponibles antes de iniciar el backend. Si el chatbot no puede conectarse o informa que no encuentra el modelo, verifica el servicio y el modelo descargado:

```bash
docker-compose ps
docker-compose logs --tail=100 postgres
docker-compose logs --tail=100 ollama
```

Después de cambiar la configuración de Compose, aplicar los cambios recreando los servicios:

```bash
docker-compose up -d
docker-compose logs -f backend
```


## 🚀 Opción: 2. Iniciar / Ejecutar el Servidor de Desarrollo

El servicio de backend dentro del contenedor ejecuta el servidor `Node.js`. Si necesitas reiniciar o ejecutar manualmente el script de desarrollo con recarga automática:

### Opción A (Mediante Docker):
El contenedor backend ejecuta automáticamente el comando configurado. Puedes consultar los logs del servidor corriendo con:

```bash
docker-compose logs -f backend
```

### Opción B (Comando NPM en Desarrollo Local):
Si estás ejecutando el entorno directamente en tu máquina local:

```bash
npm run dev
```
---

## Verificar que la API esté respondiendo

Una vez levantados los servicios, la API quedará escuchando en `http://localhost:4000`. Puedes verificar el estado de la aplicación realizando una petición al endpoint de prueba:

* curl http://localhost:4000/api/health

## Testing y calidad

El proyecto usa el runner de pruebas integrado en Node.js; no requiere instalar otro framework. La configuración de Express está separada del arranque del servidor para permitir probar la API sin conectar PostgreSQL ni iniciar tareas programadas.

### Ejecutar las pruebas

Desde la raíz del backend:

```bash
npm test
```

El reporte del runner muestra la cantidad de pruebas ejecutadas, aprobadas y fallidas. La suite actual cubre:

- **Pruebas unitarias:** generación de horarios, duración exacta, separación entre turnos, reservas desordenadas y bloques insuficientes.
- **Pruebas de integración HTTP:** respuesta del healthcheck y rechazo de JSON mal formado.
- **Pruebas HTTP por endpoint:** hay al menos un caso para cada método y ruta declarados en los siete módulos solicitados (51 casos). La persistencia y el transporte de correo se simulan para no modificar datos reales ni enviar correos.

Los casos de los endpoints están separados en `auth.test.js`, `centro.test.js`, `disponibilidad.test.js`, `profesional.test.js`, `servicio.test.js`, `turno.test.js` y `usuario.test.js`. Cada caso incluye un identificador y un comentario con su objetivo. La suite combina pruebas HTTP de las rutas con persistencia y correo simulados, además de pruebas unitarias para el cálculo de horarios.

La última ejecución completa obtuvo **95 casos ejecutados, 95 aprobados y 0 fallidos**. Estas pruebas verifican rutas y respuestas, pero no miden cobertura de líneas/ramas ni validan la persistencia contra PostgreSQL real.

### Estrategia para ampliar la cobertura

1. Agregar pruebas unitarias para validaciones, reglas de negocio y transformaciones, sin depender de servicios externos.
2. Probar rutas y persistencia con una base PostgreSQL exclusiva de testing; aplicar migraciones y datos de prueba aislados. Nunca apuntar las pruebas a producción.
3. Simular o sustituir servicios externos como correo y Ollama para que una caída externa no vuelva inestable la suite.
4. Incorporar pruebas end-to-end para flujos críticos, como autenticación, disponibilidad y creación/reprogramación de turnos.
5. Ejecutar `npm test` en cada cambio y en CI; investigar toda falla antes de aprobar el cambio.

Para un informe de calidad, registrar la salida real de `npm test` (ejecutadas, aprobadas y fallidas) junto con los bugs detectados y su estado. Para validar consultas, transacciones y restricciones reales, agregar una suite de integración contra una base PostgreSQL exclusiva de testing.

El conteo de bugs debe mantenerse aparte del conteo de pruebas: registrar cada defecto con su síntoma, pasos para reproducirlo, severidad, estado, solución y prueba de regresión asociada.

---

## ⚙️ Configuración y Variables de Entorno

La conexión de Sequelize utiliza la configuración definida en `src/db/config/config.cjs`. El archivo `.sequelizerc` mapea las rutas para CLI y migraciones.

### Variables por defecto en Docker Compose:

| Variable | Valor de desarrollo | Descripción |
| --- | --- | --- |
| `DB_HOST` | `postgres` | Nombre del servicio dentro de la red Docker |
| `DB_PORT` | `5432` | Puerto interno de PostgreSQL |
| `DB_USER` | `usuario_estetica` | Usuario con permisos de base |
| `DB_PASSWORD` | `clave_secreta_estetica` | Clave de acceso |
| `DB_NAME` | `estetica_db` | Nombre de la base de datos principal |
| `DB_DIALECT` | `postgres` | Motor de base de datos |

### Archivo `.env.example`
Para portabilidad fuera de Docker, crea tu archivo local copiando la plantilla de referencia:
```bash
cp .env.example .env
```

---

## 🗄️ Migraciones con Sequelize

Las migraciones administran el control de versiones del esquema de base de datos. Se definen con extensión `.cjs` para garantizar compatibilidad CommonJS con la CLI de Sequelize en proyectos configurados como ES Modules (`"type": "module"`).

El servidor autentica la conexión al iniciar, pero no modifica automáticamente el esquema con `sequelize.sync({ alter: true })`. Las migraciones son la fuente de verdad del esquema: después de actualizar el código, aplica las migraciones antes de usar la API.

### 1. Crear la Base de Datos (Si no existe)
```bash
docker-compose exec backend npx sequelize-cli db:create
```

### 2. Aplicar Migraciones Pendientes
```bash
docker-compose exec backend npx sequelize-cli db:migrate
```

### 3. Consultar el Estado de las Migraciones
```bash
docker-compose exec backend npx sequelize-cli db:migrate:status
```

### 4. Generar una Nueva Migración
```bash
docker-compose exec backend npx sequelize-cli migration:generate --name nombre-de-la-migracion
```

### 5. Deshacer Migraciones (Rollback)
- **Última migración:**
  ```bash
  docker-compose exec backend npx sequelize-cli db:migrate:undo
  ```
- **Migración específica:**
  ```bash
  docker-compose exec backend npx sequelize-cli db:migrate:undo --name 20261020000001-add-email-and-activo-to-centros.cjs
  ```
- **Todas las migraciones:**
  ```bash
  docker-compose exec backend npx sequelize-cli db:migrate:undo:all
  ```

---

## 🌱 Semillas (Seeders)

El poblamiento de datos iniciales se gestiona mediante un script personalizado en `src/db/seeders/seed.js` ejecutado con Node.js, y **no** mediante los seeders estándar de `sequelize-cli`.

### Ejecución de Semillas
```bash
docker-compose exec backend npm run seed
```

Este script utiliza `findOrCreate` e inserta los datos iniciales de forma idempotente:
- Dos centros de estética, cada uno con cinco servicios y dos profesionales asociados a esos servicios.
- Cuatro disponibilidades: el primer profesional de cada centro atiende los lunes
  de 09:00 a 17:00 y el segundo, los martes de 10:00 a 18:00.
- Cinco usuarios cliente distribuidos entre los dos centros.
- Un usuario **Admin de Centro** por centro y un **Superadmin**.

Todos los usuarios nuevos comparten la contraseña inicial `Password123*`. Define
`SEED_PASSWORD` para establecer otra antes de ejecutar la semilla. Usa estas
credenciales solo en desarrollo.

### Cuentas de desarrollo

- **Superadmin:** `superadmin@sistema.com`
- **Admins:** `admin@bellavista.com`, `admin@aurora.com`
- **Clientes:** `ana.perez@example.com`, `bruno.lopez@example.com`,
  `carla.gomez@example.com`, `diego.fernandez@example.com`,
  `elena.martinez@example.com`

> **Importante:** No es necesario ejecutar `npx sequelize-cli db:seed:all`, ya que el proyecto utiliza el script personalizado `npm run seed`.

---

## 🧹 Reinicio Completo del Entorno

Si requieres limpiar la base de datos por completo y reaplicar las migraciones desde cero:

```bash
# 1. Detener contenedores y eliminar el volumen persistente
docker-compose down -v

# 2. Reconstruir y levantar servicios
docker-compose up -d --build

# 3. Reaplicar esquema de base de datos
docker-compose exec backend npx sequelize-cli db:migrate

# 4. Poblar datos iniciales
docker-compose exec backend npm run seed
```

---

## 🌐 Documentación OpenAPI / Swagger

La especificación de los endpoints y ejemplos en formato JSON se encuentran en la carpeta `docs/`:

- **Especificación Swagger:** [`docs/swagger.yaml`](./docs/swagger.yaml)
- **Ejemplos JSON:** [`docs/examples/`](./docs/examples/)

Puedes importar el archivo YAML en [Swagger Editor](https://editor.swagger.io/) para explorar los endpoints de manera interactiva.

## Telegram Bot

El backend recibe actualizaciones en `POST /webhooks/telegram/:centroId` y valida
el encabezado `X-Telegram-Bot-Api-Secret-Token`. El endpoint solo procesa chats
privados y no requiere JWT. Un backend compartido puede atender un bot distinto
por centro: el centro de la URL selecciona las credenciales y los datos usados
para procesar el mensaje. Cada respuesta del bot comienza con el nombre del
centro.

### Configuración inicial

1. Crea un bot por centro desde Telegram:

   - Abre el chat con **@BotFather**, envía `/newbot` y sigue las instrucciones
     para elegir el nombre visible y un nombre de usuario único que termine en
     `bot`.
   - Copia el token que entrega BotFather y mantenlo privado. Repite el proceso
     para cada centro; cada bot debe tener su propio token.
   - Consulta los IDs de los centros desde la raíz del proyecto:

     ```powershell
     docker compose exec postgres psql -U root -d turnos_multinegocio -c "SELECT id, nombre, activo FROM centros ORDER BY id;"
     ```

   En `Backend/.env`, configura `TELEGRAM_BOTS` como un arreglo JSON en una
   sola línea. Cada objeto relaciona un bot con el `centroId` existente, su
   token y un secreto de webhook único de 1 a 256 caracteres (solo letras,
   números, guion y guion bajo). Puedes generar cada secreto en Node.js(Terminal) con
   `node -e "console.log(require('crypto').randomBytes(24).toString('hex'))"`. Por ejemplo:

   ```env
   TELEGRAM_BOTS=[{"centroId":1,"botToken":"123456:token-del-bot-1","webhookSecret":"secreto_bot_1"},{"centroId":2,"botToken":"789012:token-del-bot-2","webhookSecret":"secreto_bot_2"}]
   TELEGRAM_REGISTRATION_URL=https://tu-dominio/registro-telegram
   ```

   `TELEGRAM_REGISTRATION_URL` es la URL HTTPS pública del frontend terminada
   en `/registro-telegram`; no puede ser `localhost` porque Telegram no puede
   abrir servicios locales. El formulario y los webhooks pueden compartir un
   mismo dominio ngrok: Vite sirve el frontend y reenvía `/api`, `/uploads` y
   `/webhooks/telegram` al backend. Al agregar un bot, agrega otro objeto al
   arreglo sin borrar los existentes. No publiques tokens ni secretos. Después
   de modificar `Backend/.env`, recrea el backend desde la raíz para que cargue
   la configuración nueva:

   ```powershell
   docker compose up -d --force-recreate backend
   ```
2. Usa el Compose de la raíz como único punto de arranque para backend,
   frontend, base de datos, Ollama y ngrok. Configura en el `.env` de esa raíz el
   dominio gratuito reservado y el authtoken de ngrok:

   ```env
   NGROK_AUTHTOKEN=<authtoken-de-ngrok>
   NGROK_DOMAIN=<dominio-reservado-de-ngrok>
   VITE_ALLOWED_HOST=<dominio-reservado-de-ngrok-sin-https>
   ```

   Reemplaza los valores de ejemplo por los de tu cuenta. El dominio se escribe
   sin `https://` ni rutas en `NGROK_DOMAIN` y `VITE_ALLOWED_HOST`. No compartas
   el authtoken ni lo subas al repositorio. El proxy de Vite ya dirige `/api`,
   `/uploads` y `/webhooks/telegram` al backend dentro de Compose. Levanta todo
   desde la raíz del proyecto con:

   Si venías usando el Compose de `Backend`, detén ese stack primero desde la
   carpeta `Backend` (sin `-v`, para conservar la base de datos):

   ```powershell
   docker compose down
   ```

   Detén también el frontend local con `Ctrl+C` y el contenedor temporal de
   ngrok, si sigue activo:

   ```powershell
   docker stop ngrok-frontend
   ```

   Después, desde la raíz del proyecto, inicia todos los servicios juntos:

   ```powershell
   docker compose up -d --build
   ```

   El Compose raíz reutiliza los volúmenes `backend_postgres_data` y
   `backend_ollama_data`; no ejecutes `docker compose down -v`, porque borraría
   los datos persistidos.

   Aplica también las migraciones pendientes:

   ```powershell
   docker compose exec backend npx sequelize-cli db:migrate
   ```

   Comprueba que los servicios estén activos y que el healthcheck de la API
   responda con `"status":"ok"`:

   ```powershell
   docker compose ps
   curl.exe http://localhost:4000/api/health
   docker compose logs -f ngrok
   ```

   Si el backend no está activo, revisa `docker compose logs --tail 100 backend`.
   El mismo dominio atenderá el formulario en `/registro-telegram` y cada
   webhook en `/webhooks/telegram/<centroId>`. Configura
   `TELEGRAM_REGISTRATION_URL` como
   `https://<dominio-reservado-de-ngrok>/registro-telegram`. La contraseña se
   crea en el formulario HTTPS; no la envíes por el chat de Telegram.
3. Registra el webhook de cada bot en Telegram. Este paso es independiente para
   cada token: la URL termina con el ID del centro asociado. Desde PowerShell,
   en la carpeta `Backend`, ejecuta el siguiente comando para registrar todos
   los bots configurados:

   ```powershell
   $botsLine = Get-Content .env | Where-Object { $_ -match '^TELEGRAM_BOTS=' } | Select-Object -First 1
   $bots = ($botsLine -replace '^TELEGRAM_BOTS=', '') | ConvertFrom-Json
   $publicUrl = Read-Host "URL HTTPS de ngrok, sin barra final"
   foreach ($bot in $bots) {
     $body = @{
       url = "$($publicUrl.TrimEnd('/'))/webhooks/telegram/$($bot.centroId)"
       secret_token = $bot.webhookSecret
     } | ConvertTo-Json
     $result = Invoke-RestMethod -Method Post `
       -Uri "https://api.telegram.org/bot$($bot.botToken)/setWebhook" `
       -ContentType "application/json" -Body $body
     [PSCustomObject]@{ centroId = $bot.centroId; ok = $result.ok; description = $result.description }
   }
   ```

   Ingresa solo la URL HTTPS que muestra la línea `Forwarding`, sin barra final.
   Debe aparecer `ok: True` para cada bot. Si falla uno, confirma que ese bot
   esté incluido en `TELEGRAM_BOTS`, que el backend tenga la configuración
   actualizada y vuelve a ejecutar el comando. Los tokens y secretos se leen
   de `.env`; no imprimas ni compartas sus valores.
4. Abre el chat privado del bot y envía `/start`. Si la cuenta ya estaba
   vinculada, el bot conserva el vínculo y saluda al cliente; no vuelve a pedir
   que comparta el teléfono. Para una cuenta nueva o aún no vinculada, `/start`
   inicia el registro.

### Comprobar el webhook

Para consultar qué URL tiene registrada Telegram para un centro, cuántas
actualizaciones están pendientes y el último error conocido, ejecuta en
PowerShell desde `Backend`:

```powershell
$centroId = 1
$botsLine = Get-Content .env | Where-Object { $_ -match '^TELEGRAM_BOTS=' } | Select-Object -First 1
$bots = ($botsLine -replace '^TELEGRAM_BOTS=', '') | ConvertFrom-Json
$bot = $bots | Where-Object { $_.centroId -eq $centroId }
$info = Invoke-RestMethod "https://api.telegram.org/bot$($bot.botToken)/getWebhookInfo"
$info.result | Select-Object url, pending_update_count, last_error_date, last_error_message
```

Confirma que `url` coincida con la URL HTTPS actual de ngrok más
`/webhooks/telegram/$centroId`. Después de probar `/start`, `pending_update_count`
debería volver a cero. `last_error_date` y `last_error_message` pueden referirse
a un fallo anterior; comprueba si cambian después de enviar un mensaje.

También puedes probar que la ruta sea alcanzable, tanto localmente como a través
de ngrok:

```powershell
curl.exe -i -X POST "http://localhost:4000/webhooks/telegram/1" `
  -H "Content-Type: application/json" --data "{}"
curl.exe -i -X POST "https://TU-DOMINIO-NGROK/webhooks/telegram/1" `
  -H "Content-Type: application/json" --data "{}"
```

En ambas pruebas, una respuesta **403** con el mensaje de secreto inválido es
esperada: la petición de prueba no incluye el encabezado secreto, pero demuestra
que llega a Express. Si ngrok devuelve una página 404 con `ERR_NGROK_3200`, el
túnel está fuera de línea. `ERR_NGROK_3004` indica que el backend tardó
demasiado en responder; revisa sus logs y verifica si una consulta lenta al
modelo local de Ollama está demorando el webhook. Si la ruta local no responde,
revisa que el backend esté activo y escuchando en el puerto 4000.

Para ver los registros del backend mientras pruebas:

```powershell
docker compose logs -f --tail 100 backend
```

### Disponibilidad y mensajes repetidos

En desarrollo, el túnel de ngrok debe permanecer abierto junto con el backend y
la conexión a internet. Si se cierra, Telegram no puede llegar a la aplicación.
Algunos planes o configuraciones pueden asignar una URL distinta al reiniciar
ngrok; si cambia la URL de `Forwarding`, vuelve a registrar el webhook con el
comando anterior. No hace falta iniciar un proceso de Telegram aparte: el
backend recibe los mensajes por webhook.

Telegram puede conservar actualizaciones pendientes durante una interrupción y
entregarlas cuando el webhook vuelve a estar disponible o reintentar una
actualización si el backend tarda demasiado en responder. Por eso pueden llegar
respuestas atrasadas a varios mensajes enviados durante el corte. Espera a que
`pending_update_count` llegue a cero antes de volver a probar. El backend guarda
los IDs de actualización para evitar procesar dos veces la misma actualización;
mensajes enviados por separado siguen siendo solicitudes distintas.
Para que el bot funcione sin dejar ngrok abierto en tu computadora, publica el
backend en un servidor con una URL HTTPS estable y registra esa URL como webhook.

Los clientes que ya tienen una cuenta pueden vincularla compartiendo su propio
teléfono desde el botón que muestra el bot. El bot comprueba que el contacto
pertenezca al usuario de Telegram y que el teléfono coincida con una cuenta
CLIENTE del centro; no asocia cuentas solo por email. Si el teléfono no coincide
con una cuenta, el bot solicita nombre y email. Para finalizar el alta, envía un
enlace HTTPS de un solo uso, válido por 30 minutos, donde el cliente crea y
confirma su contraseña. El token se guarda como hash y se invalida al completar
el registro; la contraseña no se envía por Telegram. Si el email ya está
registrado, se debe compartir el teléfono asociado o contactar al centro.
El frontend debe estar publicado en `TELEGRAM_REGISTRATION_URL`, y su variable
`VITE_API_URL` debe apuntar a la API del backend.

En los formularios y endpoints de registro de clientes, el teléfono debe
incluir el prefijo internacional y el código de área, por ejemplo
`+54 11 2866 1809`. No se aceptan números locales sin prefijo. El bot obtiene
el teléfono al compartir el contacto de Telegram.

Las consultas simples de servicios, profesionales y disponibilidad se responden
directamente con datos de PostgreSQL, sin pedirle al modelo que invente nombres
o etiquetas. Una pregunta general por profesionales muestra todos los activos
y los servicios asociados, sin filtrar por selecciones antiguas del historial.
La disponibilidad para una fecha concreta se consulta con los horarios reales
del centro; pedir una semana muestra opciones de esa semana.
Las consultas de turnos muestran reservas futuras activas. Para cancelar o
reprogramar, el bot identifica el turno, valida la disponibilidad y pide
confirmación explícita. Si no puede interpretar una solicitud de turnos, pide
una aclaración en lugar de delegarla al modelo.
Después de recibir opciones, se puede responder solo con una hora ofrecida
(por ejemplo, `11:10`). El bot vuelve a comprobarla y pide confirmación explícita
antes de crear el turno. Si ya existe un turno idéntico en la cuenta, no crea
una segunda reserva.

Las conversaciones y actualizaciones procesadas se guardan en PostgreSQL; el ID
de actualización de Telegram evita procesar dos veces el mismo evento. El
historial se reinicia tras `TELEGRAM_SESSION_TTL_HOURS` horas sin actividad
(24 por defecto), y se conservan hasta `TELEGRAM_MAX_HISTORY_MESSAGES` mensajes
(20 por defecto). Los registros históricos de WhatsApp, si existen, no se
eliminan ni se migran automáticamente a Telegram.