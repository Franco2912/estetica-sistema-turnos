# Agendia — Frontend

Aplicación web de Agendia para clientes, administradores de centros y superadministradores. Está desarrollada con React y TypeScript y consume la API REST del backend para consultar y actualizar información.

## Funcionalidades

- Tema claro y oscuro desde el encabezado, con preferencia guardada en el navegador.
- Logos adaptados al tema e íconos para los servicios compatibles; los demás usan un ícono genérico.

### Clientes

- Buscar centros por nombre en `/buscar/centros` y acceder a su página pública mediante un slug.
- Consultar los datos del centro y su catálogo de servicios.
- Elegir un servicio, un profesional habilitado y un horario disponible.
- Registrarse o iniciar sesión en el centro y crear una reserva.
- Consultar los turnos propios y ver su estado, fecha, profesional, duración y precio.
- Cancelar turnos propios reservados que todavía no comenzaron.

### Administrador de centro

- Buscar centros desde `/` para acceder a su administración.
- Consultar un resumen de la operación y la agenda del centro.
- Crear y mantener servicios, incluidos precio, duración y estado activo.
- Crear y mantener profesionales, asignarles servicios y configurar sus disponibilidades semanales.
- Consultar y gestionar clientes y turnos del centro.
- Configurar la presentación pública del centro, incluido su título, descripción e imagen de banner.

La interfaz no permite editar directamente un turno desde la agenda administrativa; el panel indica como alternativa cancelar el turno existente y crear otro.

### Superadministrador

- Consultar indicadores de centros registrados, activos e inactivos.
- Crear, editar, activar y desactivar centros.
- Consultar administradores por centro y crear administradores.

### Registro de Telegram

- Incluye la página web de finalización de registro vinculada al flujo de Telegram.
- El webhook, el chatbot y sus dependencias se implementan/configuran principalmente en el backend. Consultá la [documentación del backend](../Backend/docs/README.md); su disponibilidad depende de la configuración de los servicios externos.
- El enlace a `@asistente_estetica_bot` aparece en la página inicial y las páginas públicas de los centros; abre Telegram en una pestaña nueva. Actualmente, el bot del backend solo atiende al centro configurado mediante `TELEGRAM_CENTRO_ID`.

## Estado e integración

Los flujos de reserva, autenticación, agenda y administración realizan solicitudes HTTP a la API. Por defecto, la aplicación usa `/api` como base de la API. En desarrollo, Vite reenvía `/api`, `/uploads` y `/webhooks/telegram` al backend, cuyo destino predeterminado es `http://localhost:4000`.

El frontend no procesa pagos en línea. El funcionamiento de las operaciones requiere que el backend y PostgreSQL estén disponibles y configurados. Que el código contenga integración con la API no significa que exista un despliegue productivo ni que todos los flujos se hayan validado end-to-end.

## Tecnologías

- React 19 y TypeScript
- React Router 7
- Vite 8
- Tailwind CSS 4 y CSS propio

## Requisitos

- Node.js 22 o superior
- pnpm 10 o superior
- Backend disponible en `http://localhost:4000` para probar los flujos integrados localmente

## Instalación y ejecución local

1. Verificá que Node.js 22 o superior esté instalado:

   ```sh
   node --version
   ```

2. Desde la raíz de este frontend, instalá las dependencias:

   ```sh
   pnpm install
   ```

3. Levantá primero el backend. Si se ejecuta en la configuración predeterminada, la API debe estar disponible en `http://localhost:4000`. También deben estar disponibles sus servicios necesarios, como PostgreSQL.

4. Creá un archivo `.env.local` en la raíz del frontend si la API no está en la dirección predeterminada:

   ```env
   VITE_API_URL=http://localhost:4000/api
   ```

   Para un backend publicado, reemplazá el valor por su URL completa:

   ```env
   VITE_API_URL=https://api.tudominio.com/api
   ```

   Alternativamente, durante el desarrollo se puede conservar `/api` y modificar únicamente el destino del proxy:

   ```env
   VITE_PROXY_TARGET=http://localhost:4000
   ```

   No incluyas credenciales ni secretos en variables `VITE_*`, porque quedan expuestas al navegador.

5. Iniciá el frontend:

   ```sh
   pnpm dev
   ```

6. Abrí la dirección indicada por Vite en la terminal, normalmente `http://localhost:5173`.

Si el frontend carga pero las solicitudes muestran errores de red, verificá que el backend esté iniciado y que `VITE_API_URL` o `VITE_PROXY_TARGET` apunten al origen correcto. En desarrollo, Vite reenvía `/api`, `/uploads` y `/webhooks/telegram` al backend.

Para compilar la versión de producción:

```sh
pnpm build
pnpm preview
```

## Ejecución integrada con Docker Compose

Desde la raíz del repositorio:

```sh
docker compose up --build
```

El servicio `frontend` queda disponible en `http://localhost:5173` y usa `/api` como base de la API. Compose configura el proxy hacia el contenedor `backend`; la API se publica en `http://localhost:4000`. El servicio de Telegram/ngrok es opcional y utiliza el perfil `tunnel`; requiere configuración externa.

## Comandos disponibles

| Comando | Descripción |
| --- | --- |
| `pnpm dev` | Inicia Vite en modo desarrollo. |
| `pnpm build` | Genera la compilación de producción en `dist/`. |
| `pnpm preview` | Sirve localmente la compilación de producción. |
| `pnpm format` | Formatea el proyecto con oxfmt. |

El `package.json` del frontend no define actualmente un comando de pruebas automatizadas propio. Las pruebas `npm test` documentadas en Backend corresponden a la API; no equivalen a pruebas end-to-end del frontend.

## Estructura principal

```text
src/
├── modules/
│   ├── agendia/       # Búsqueda y página principal
│   ├── client/        # Reserva y consulta de turnos
│   ├── owner/         # Panel del administrador de centro
│   ├── superadmin/    # Administración global
│   └── telegram/      # Finalización del registro de Telegram
├── routes/            # Rutas de la aplicación
├── services/          # Cliente HTTP y servicios de API
├── components/        # Componentes compartidos
├── App.tsx            # Enrutamiento principal
└── index.css          # Estilos globales
public/logos/          # Logos transparentes para cada tema
public/service-icons/  # Íconos de servicios para cada tema
```
