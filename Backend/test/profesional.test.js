import assert from 'node:assert/strict';
import { test } from 'node:test';
import app from '../src/app.js';
import { Profesional } from '../src/db/models/profesional.js';
import ProfesionalRepository from '../src/repositories/profesional.repository.js';
import {
    cerrarServidorPrueba,
    configurarEntornoPrueba,
    crearToken,
    iniciarServidorPrueba,
    instanciaPlano,
    mockCentroContexto,
    profesionalFixture
} from '../testHelpers.js';

let server;
let baseUrl;
let restaurarEntorno;

const instanciaProfesional = () => instanciaPlano(profesionalFixture);

test.before(async () => {
    restaurarEntorno = configurarEntornoPrueba();
    ({ server, baseUrl } = await iniciarServidorPrueba(app));
});

test.after(async () => {
    await cerrarServidorPrueba(server);
    restaurarEntorno();
});

// CT-PROF-01: lista los profesionales del centro según el rol autenticado.
test('CT-PROF-01 GET /api/profesionales', async (t) => {
    mockCentroContexto(t);
    t.mock.method(ProfesionalRepository, 'obtenerTodosPorCentro', async () => [profesionalFixture]);

    const response = await fetch(`${baseUrl}/api/profesionales`, {
        headers: { authorization: `Bearer ${crearToken({ rol: 'ADMIN_CENTRO' })}` }
    });

    assert.equal(response.status, 200);
    assert.equal((await response.json()).data[0].id, profesionalFixture.id);
});

// CT-PROF-02: obtiene un profesional por ID dentro del centro autorizado.
test('CT-PROF-02 GET /api/profesionales/:id', async (t) => {
    mockCentroContexto(t);
    t.mock.method(Profesional, 'findOne', async () => instanciaProfesional());
    t.mock.method(ProfesionalRepository, 'obtenerPorId', async () => profesionalFixture);

    const response = await fetch(
        `${baseUrl}/api/profesionales/${profesionalFixture.id}`,
        { headers: { authorization: `Bearer ${crearToken({ rol: 'ADMIN_CENTRO' })}` } }
    );

    assert.equal(response.status, 200);
    assert.equal((await response.json()).data.id, profesionalFixture.id);
});

// CT-PROF-03: crea un profesional válido asociado al centro del token.
test('CT-PROF-03 POST /api/profesionales', async (t) => {
    mockCentroContexto(t);
    t.mock.method(Profesional, 'findOne', async () => null);
    t.mock.method(ProfesionalRepository, 'crear', async (datos) => ({
        ...datos,
        id: profesionalFixture.id
    }));
    t.mock.method(ProfesionalRepository, 'obtenerPorId', async () => profesionalFixture);

    const response = await fetch(`${baseUrl}/api/profesionales`, {
        method: 'POST',
        headers: {
            authorization: `Bearer ${crearToken({ rol: 'ADMIN_CENTRO' })}`,
            'content-type': 'application/json'
        },
        body: JSON.stringify({
            nombre: 'Profesional',
            apellido: 'Prueba',
            email: 'profesional@example.com',
            especialidad: 'Estética'
        })
    });

    assert.equal(response.status, 201);
    assert.equal((await response.json()).data.id, profesionalFixture.id);
});

// CT-PROF-04: actualiza los datos de un profesional del centro.
test('CT-PROF-04 PUT /api/profesionales/:id', async (t) => {
    mockCentroContexto(t);
    const profesional = instanciaProfesional();
    const actualizado = { ...profesionalFixture, especialidad: 'Masajes' };
    t.mock.method(Profesional, 'findOne', async () => profesional);
    t.mock.method(ProfesionalRepository, 'actualizar', async () => actualizado);
    t.mock.method(ProfesionalRepository, 'obtenerPorId', async () => actualizado);

    const response = await fetch(
        `${baseUrl}/api/profesionales/${profesionalFixture.id}`,
        {
            method: 'PUT',
            headers: {
                authorization: `Bearer ${crearToken({ rol: 'ADMIN_CENTRO' })}`,
                'content-type': 'application/json'
            },
            body: JSON.stringify({ especialidad: 'Masajes' })
        }
    );

    assert.equal(response.status, 200);
    assert.equal((await response.json()).data.especialidad, 'Masajes');
});

// CT-PROF-05: desactiva un profesional existente.
test('CT-PROF-05 PATCH /api/profesionales/:id/desactivar', async (t) => {
    mockCentroContexto(t);
    t.mock.method(Profesional, 'findOne', async () => instanciaProfesional());
    t.mock.method(ProfesionalRepository, 'desactivar', async () => ({
        ...profesionalFixture,
        activo: false
    }));

    const response = await fetch(
        `${baseUrl}/api/profesionales/${profesionalFixture.id}/desactivar`,
        {
            method: 'PATCH',
            headers: { authorization: `Bearer ${crearToken({ rol: 'ADMIN_CENTRO' })}` }
        }
    );

    assert.equal(response.status, 200);
    assert.equal((await response.json()).data.activo, false);
});

// CT-PROF-06: vuelve a activar un profesional existente.
test('CT-PROF-06 PATCH /api/profesionales/:id/activar', async (t) => {
    mockCentroContexto(t);
    t.mock.method(Profesional, 'findOne', async () => instanciaProfesional());
    t.mock.method(ProfesionalRepository, 'activar', async () => ({
        ...profesionalFixture,
        activo: true
    }));

    const response = await fetch(
        `${baseUrl}/api/profesionales/${profesionalFixture.id}/activar`,
        {
            method: 'PATCH',
            headers: { authorization: `Bearer ${crearToken({ rol: 'ADMIN_CENTRO' })}` }
        }
    );

    assert.equal(response.status, 200);
    assert.equal((await response.json()).data.activo, true);
});
