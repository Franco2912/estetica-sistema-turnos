import assert from 'node:assert/strict';
import { test } from 'node:test';
import app from '../src/app.js';
import { Disponibilidad } from '../src/db/models/disponibilidad.js';
import { Profesional } from '../src/db/models/profesional.js';
import DisponibilidadRepository from '../src/repositories/disponibilidad.repository.js';
import ProfesionalRepository from '../src/repositories/profesional.repository.js';
import {
    cerrarServidorPrueba,
    configurarEntornoPrueba,
    crearToken,
    iniciarServidorPrueba,
    instanciaPlano,
    mockCentroContexto,
    profesionalFixture,
    centroFixture
} from '../testHelpers.js';

let server;
let baseUrl;
let restaurarEntorno;

const disponibilidadFixture = () => instanciaPlano({
    id: 33,
    centro_id: centroFixture.id,
    profesional_id: profesionalFixture.id,
    dia_semana: 'LUNES',
    hora_inicio: '09:00:00',
    hora_fin: '17:00:00'
});

test.before(async () => {
    restaurarEntorno = configurarEntornoPrueba();
    ({ server, baseUrl } = await iniciarServidorPrueba(app));
});

test.after(async () => {
    await cerrarServidorPrueba(server);
    restaurarEntorno();
});

// CT-DISP-01: lista todas las franjas horarias del centro autenticado.
test('CT-DISP-01 GET /api/disponibilidades', async (t) => {
    mockCentroContexto(t);
    t.mock.method(DisponibilidadRepository, 'obtenerTodasPorCentro', async () => [disponibilidadFixture()]);

    const response = await fetch(`${baseUrl}/api/disponibilidades`, {
        headers: { authorization: `Bearer ${crearToken({ rol: 'ADMIN_CENTRO' })}` }
    });

    assert.equal(response.status, 200);
    assert.equal((await response.json())[0].dia_semana, 'LUNES');
});

// CT-DISP-02: filtra las franjas por un profesional existente en el mismo centro.
test('CT-DISP-02 GET /api/disponibilidades/profesional/:profesionalId', async (t) => {
    mockCentroContexto(t);
    t.mock.method(Profesional, 'findOne', async () => profesionalFixture);
    t.mock.method(ProfesionalRepository, 'obtenerPorId', async () => profesionalFixture);
    t.mock.method(DisponibilidadRepository, 'obtenerPorProfesional', async () => [disponibilidadFixture()]);

    const response = await fetch(
        `${baseUrl}/api/disponibilidades/profesional/${profesionalFixture.id}`,
        { headers: { authorization: `Bearer ${crearToken({ rol: 'ADMIN_CENTRO' })}` } }
    );
    const body = await response.json();

    assert.equal(response.status, 200);
    assert.equal(body.data[0].profesional_id, profesionalFixture.id);
});

// CT-DISP-03: devuelve una franja existente por ID.
test('CT-DISP-03 GET /api/disponibilidades/:id', async (t) => {
    mockCentroContexto(t);
    const disponibilidad = disponibilidadFixture();
    t.mock.method(Disponibilidad, 'findOne', async () => disponibilidad);

    const response = await fetch(`${baseUrl}/api/disponibilidades/${disponibilidad.id}`, {
        headers: { authorization: `Bearer ${crearToken({ rol: 'ADMIN_CENTRO' })}` }
    });

    assert.equal(response.status, 200);
    assert.equal((await response.json()).id, disponibilidad.id);
});

// CT-DISP-04: crea una franja con día y horas válidos dentro del centro.
test('CT-DISP-04 POST /api/disponibilidades', async (t) => {
    mockCentroContexto(t);
    t.mock.method(DisponibilidadRepository, 'crear', async (datos) => datos);

    const response = await fetch(`${baseUrl}/api/disponibilidades`, {
        method: 'POST',
        headers: {
            authorization: `Bearer ${crearToken({ rol: 'ADMIN_CENTRO' })}`,
            'content-type': 'application/json'
        },
        body: JSON.stringify({
            profesional_id: profesionalFixture.id,
            dia_semana: 'LUNES',
            hora_inicio: '09:00',
            hora_fin: '17:00'
        })
    });
    const body = await response.json();

    assert.equal(response.status, 201);
    assert.equal(body.disponibilidad.centro_id, centroFixture.id);
});

// CT-DISP-05: actualiza la hora de cierre de una franja existente.
test('CT-DISP-05 PUT /api/disponibilidades/:id', async (t) => {
    mockCentroContexto(t);
    const disponibilidad = disponibilidadFixture();
    t.mock.method(Disponibilidad, 'findOne', async () => disponibilidad);
    t.mock.method(DisponibilidadRepository, 'actualizar', async () => ({
        id: disponibilidad.id,
        hora_fin: '18:00'
    }));

    const response = await fetch(`${baseUrl}/api/disponibilidades/${disponibilidad.id}`, {
        method: 'PUT',
        headers: {
            authorization: `Bearer ${crearToken({ rol: 'ADMIN_CENTRO' })}`,
            'content-type': 'application/json'
        },
        body: JSON.stringify({ hora_fin: '18:00' })
    });

    assert.equal(response.status, 200);
    assert.equal((await response.json()).disponibilidad.hora_fin, '18:00');
});

// CT-DISP-06: elimina una franja horaria existente y devuelve 204 sin cuerpo.
test('CT-DISP-06 DELETE /api/disponibilidades/:id', async (t) => {
    mockCentroContexto(t);
    const disponibilidad = disponibilidadFixture();
    t.mock.method(Disponibilidad, 'findOne', async () => disponibilidad);
    t.mock.method(DisponibilidadRepository, 'eliminar', async () => true);

    const response = await fetch(`${baseUrl}/api/disponibilidades/${disponibilidad.id}`, {
        method: 'DELETE',
        headers: { authorization: `Bearer ${crearToken({ rol: 'ADMIN_CENTRO' })}` }
    });

    assert.equal(response.status, 204);
    assert.equal(await response.text(), '');
});
