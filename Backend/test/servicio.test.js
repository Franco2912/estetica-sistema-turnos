import assert from 'node:assert/strict';
import { test } from 'node:test';
import app from '../src/app.js';
import { Servicio } from '../src/db/models/servicio.js';
import servicioRepository from '../src/repositories/servicio.repository.js';
import {
    cerrarServidorPrueba,
    configurarEntornoPrueba,
    crearToken,
    iniciarServidorPrueba,
    instanciaPlano,
    mockCentroContexto,
    profesionalFixture,
    servicioFixture
} from '../testHelpers.js';

let server;
let baseUrl;
let restaurarEntorno;

const instanciaServicio = () => instanciaPlano(servicioFixture);

test.before(async () => {
    restaurarEntorno = configurarEntornoPrueba();
    ({ server, baseUrl } = await iniciarServidorPrueba(app));
});

test.after(async () => {
    await cerrarServidorPrueba(server);
    restaurarEntorno();
});

// CT-SERV-01: lista servicios del centro para el rol administrativo.
test('CT-SERV-01 GET /api/servicios', async (t) => {
    mockCentroContexto(t);
    t.mock.method(servicioRepository, 'obtenerTodosPorCentro', async () => [servicioFixture]);

    const response = await fetch(`${baseUrl}/api/servicios`, {
        headers: { authorization: `Bearer ${crearToken({ rol: 'ADMIN_CENTRO' })}` }
    });

    assert.equal(response.status, 200);
    assert.equal((await response.json())[0].id, servicioFixture.id);
});

// CT-SERV-02: crea un servicio con precio y duración válidos.
test('CT-SERV-02 POST /api/servicios', async (t) => {
    mockCentroContexto(t);
    t.mock.method(servicioRepository, 'crear', async (datos) => datos);

    const response = await fetch(`${baseUrl}/api/servicios`, {
        method: 'POST',
        headers: {
            authorization: `Bearer ${crearToken({ rol: 'ADMIN_CENTRO' })}`,
            'content-type': 'application/json'
        },
        body: JSON.stringify({
            nombre: 'Servicio nuevo',
            descripcion: 'Descripción',
            icono: 'massage',
            precio: 12000,
            duracion_minutos: 60
        })
    });
    const body = await response.json();

    assert.equal(response.status, 201);
    assert.equal(body.servicio.centro_id, 7);
    assert.equal(body.servicio.icono, 'massage');
    assert.equal(body.servicio.duracion_minutos, 60);
});

test('CT-SERV-08 POST /api/servicios rechaza iconos que no están preestablecidos', async (t) => {
    mockCentroContexto(t);

    const response = await fetch(`${baseUrl}/api/servicios`, {
        method: 'POST',
        headers: {
            authorization: `Bearer ${crearToken({ rol: 'ADMIN_CENTRO' })}`,
            'content-type': 'application/json'
        },
        body: JSON.stringify({
            nombre: 'Servicio nuevo',
            precio: 12000,
            duracion_minutos: 60,
            icono: 'imagen-externa'
        })
    });

    assert.equal(response.status, 400);
});

// CT-SERV-03: lista profesionales asociados a un servicio activo.
test('CT-SERV-03 GET /api/servicios/:id/profesionales', async (t) => {
    mockCentroContexto(t);
    t.mock.method(servicioRepository, 'obtenerProfesionalesPorServicio', async () => ({
        id: servicioFixture.id,
        nombre: servicioFixture.nombre,
        profesionales: [profesionalFixture]
    }));

    const response = await fetch(
        `${baseUrl}/api/servicios/${servicioFixture.id}/profesionales`,
        { headers: { authorization: `Bearer ${crearToken({ rol: 'ADMIN_CENTRO' })}` } }
    );
    const body = await response.json();

    assert.equal(response.status, 200);
    assert.equal(body.profesionales[0].id, profesionalFixture.id);
});

// CT-SERV-04: devuelve los datos de un servicio existente.
test('CT-SERV-04 GET /api/servicios/:id', async (t) => {
    mockCentroContexto(t);
    t.mock.method(Servicio, 'findOne', async () => instanciaServicio());

    const response = await fetch(`${baseUrl}/api/servicios/${servicioFixture.id}`, {
        headers: { authorization: `Bearer ${crearToken({ rol: 'ADMIN_CENTRO' })}` }
    });

    assert.equal(response.status, 200);
    assert.equal((await response.json()).id, servicioFixture.id);
});

// CT-SERV-05: actualiza los datos de un servicio existente.
test('CT-SERV-05 PUT /api/servicios/:id', async (t) => {
    mockCentroContexto(t);
    t.mock.method(Servicio, 'findOne', async () => instanciaServicio());
    t.mock.method(servicioRepository, 'actualizar', async (_instancia, datos) => ({
        ...servicioFixture,
        ...datos
    }));

    const response = await fetch(`${baseUrl}/api/servicios/${servicioFixture.id}`, {
        method: 'PUT',
        headers: {
            authorization: `Bearer ${crearToken({ rol: 'ADMIN_CENTRO' })}`,
            'content-type': 'application/json'
        },
        body: JSON.stringify({ precio: 15000 })
    });

    assert.equal(response.status, 200);
    assert.equal((await response.json()).servicio.precio, 15000);
});

// CT-SERV-06: desactiva un servicio existente.
test('CT-SERV-06 PATCH /api/servicios/:id/desactivar', async (t) => {
    mockCentroContexto(t);
    t.mock.method(Servicio, 'findOne', async () => instanciaServicio());
    t.mock.method(servicioRepository, 'desactivar', async () => ({
        ...servicioFixture,
        activo: false
    }));

    const response = await fetch(
        `${baseUrl}/api/servicios/${servicioFixture.id}/desactivar`,
        {
            method: 'PATCH',
            headers: { authorization: `Bearer ${crearToken({ rol: 'ADMIN_CENTRO' })}` }
        }
    );

    assert.equal(response.status, 200);
    assert.equal((await response.json()).servicio.activo, false);
});

// CT-SERV-07: reactiva un servicio que estaba desactivado.
test('CT-SERV-07 PATCH /api/servicios/:id/activar', async (t) => {
    mockCentroContexto(t);
    t.mock.method(Servicio, 'findOne', async () => instanciaServicio());
    t.mock.method(servicioRepository, 'activar', async () => ({
        ...servicioFixture,
        activo: true
    }));

    const response = await fetch(
        `${baseUrl}/api/servicios/${servicioFixture.id}/activar`,
        {
            method: 'PATCH',
            headers: { authorization: `Bearer ${crearToken({ rol: 'ADMIN_CENTRO' })}` }
        }
    );

    assert.equal(response.status, 200);
    assert.equal((await response.json()).servicio.activo, true);
});
