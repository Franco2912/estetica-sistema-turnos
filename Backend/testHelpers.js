import { once } from 'node:events';
import jwt from 'jsonwebtoken';
import { Centro } from './src/db/models/centro.js';

export const TEST_SECRET = 'secret-de-prueba';

export const centroFixture = {
    id: 7,
    slug: 'centro-prueba',
    nombre: 'Centro de prueba',
    activo: true,
    tiempo_entre_turnos: 10,
    get(options = {}) {
        return options.plain ? { ...this } : this;
    }
};

export const clienteFixture = {
    id: 41,
    nombre: 'Cliente de prueba',
    email: 'cliente@example.com',
    rol: 'CLIENTE',
    centro_id: centroFixture.id,
    activo: true
};

export const servicioFixture = {
    id: 12,
    centro_id: centroFixture.id,
    nombre: 'Servicio de prueba',
    activo: true,
    duracion_minutos: 60,
    precio: 5000
};

export const profesionalFixture = {
    id: 23,
    centro_id: centroFixture.id,
    nombre: 'Profesional',
    apellido: 'Prueba',
    activo: true,
    servicios: [servicioFixture]
};

export async function iniciarServidorPrueba(app) {
    const server = app.listen(0, '127.0.0.1');
    await once(server, 'listening');
    return {
        server,
        baseUrl: `http://127.0.0.1:${server.address().port}`
    };
}

export async function cerrarServidorPrueba(server) {
    server.close();
    await once(server, 'close');
}

export function configurarEntornoPrueba() {
    const anteriores = {
        JWT_SECRET: process.env.JWT_SECRET,
        EMAIL_USER: process.env.EMAIL_USER,
        EMAIL_APP_PASSWORD: process.env.EMAIL_APP_PASSWORD
    };

    process.env.JWT_SECRET = TEST_SECRET;
    process.env.EMAIL_USER = 'test@example.com';
    process.env.EMAIL_APP_PASSWORD = 'password-de-prueba';

    return () => {
        for (const [nombre, valor] of Object.entries(anteriores)) {
            if (valor === undefined) {
                delete process.env[nombre];
            } else {
                process.env[nombre] = valor;
            }
        }
    };
}

export function crearToken({
    id = clienteFixture.id,
    rol = 'CLIENTE',
    centroId = centroFixture.id
} = {}) {
    return jwt.sign({
        id,
        nombre: 'Usuario de prueba',
        email: 'usuario@example.com',
        rol,
        centro_id: centroId
    }, process.env.JWT_SECRET || TEST_SECRET);
}

export function mockCentroContexto(t) {
    t.mock.method(Centro, 'findOne', async ({ where }) => {
        if (
            Number(where?.id) === centroFixture.id ||
            where?.slug === centroFixture.slug
        ) {
            return centroFixture;
        }
        return null;
    });
    t.mock.method(Centro, 'findByPk', async () => centroFixture);
}

export function instanciaPlano(datos) {
    return {
        ...datos,
        get: ({ plain } = {}) => plain ? { ...datos } : datos,
        toJSON: () => ({ ...datos }),
        async update(cambios) {
            Object.assign(datos, cambios);
            Object.assign(this, cambios);
            return this;
        },
        async reload() {
            return this;
        },
        async destroy() {
            return true;
        }
    };
}
