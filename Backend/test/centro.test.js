import assert from 'node:assert/strict';
import { unlink } from 'node:fs/promises';
import path from 'node:path';
import { test } from 'node:test';
import app from '../src/app.js';
import centroRepository from '../src/repositories/centro.repository.js';
import servicioRepository from '../src/repositories/servicio.repository.js';
import profesionalRepository from '../src/repositories/profesional.repository.js';
import {
    centroFixture,
    cerrarServidorPrueba,
    configurarEntornoPrueba,
    crearToken,
    iniciarServidorPrueba,
    mockCentroContexto,
    profesionalFixture,
    servicioFixture
} from '../testHelpers.js';

let server;
let baseUrl;
let restaurarEntorno;

test.before(async () => {
    restaurarEntorno = configurarEntornoPrueba();
    ({ server, baseUrl } = await iniciarServidorPrueba(app));
});

test.after(async () => {
    await cerrarServidorPrueba(server);
    restaurarEntorno();
});

// CT-CENTRO-01: busca centros activos por nombre y devuelve solo el resumen público.
test('CT-CENTRO-01 GET /api/centros/publico/buscar', async (t) => {
    t.mock.method(centroRepository, 'obtenerTodos', async () => [
        { nombre: 'Centro de prueba', slug: 'centro-prueba', activo: true },
        { nombre: 'Centro cerrado', slug: 'cerrado', activo: false }
    ]);

    const response = await fetch(
        `${baseUrl}/api/centros/publico/buscar?nombre=PRUEBA`
    );
    const body = await response.json();

    assert.equal(response.status, 200);
    assert.deepEqual(body.data, [{ nombre: 'Centro de prueba', slug: 'centro-prueba' }]);
});

test('CT-CENTRO-18 GET /api/centros/publico/buscar ignora tildes', async (t) => {
    t.mock.method(centroRepository, 'obtenerTodos', async () => [
        { nombre: 'Centro de estética', slug: 'centro-estetica', activo: true }
    ]);

    const response = await fetch(
        `${baseUrl}/api/centros/publico/buscar?nombre=ESTETICA`
    );
    const body = await response.json();

    assert.equal(response.status, 200);
    assert.deepEqual(body.data, [
        { nombre: 'Centro de estética', slug: 'centro-estetica' }
    ]);
});

// CT-CENTRO-02: obtiene los datos públicos de un centro identificado por slug.
test('CT-CENTRO-02 GET /api/centros/publico/:slug', async (t) => {
    t.mock.method(centroRepository, 'obtenerPorSlug', async () => centroFixture);

    const response = await fetch(`${baseUrl}/api/centros/publico/${centroFixture.slug}`);
    const body = await response.json();

    assert.equal(response.status, 200);
    assert.equal(body.data.slug, centroFixture.slug);
});

// CT-CENTRO-03: lista los servicios públicos del centro activo.
test('CT-CENTRO-03 GET /api/centros/publico/:slug/servicios', async (t) => {
    t.mock.method(centroRepository, 'obtenerPorSlug', async () => centroFixture);
    t.mock.method(servicioRepository, 'obtenerTodosPorCentro', async () => [servicioFixture]);

    const response = await fetch(
        `${baseUrl}/api/centros/publico/${centroFixture.slug}/servicios`
    );
    const body = await response.json();

    assert.equal(response.status, 200);
    assert.equal(body.data[0].id, servicioFixture.id);
});

// CT-CENTRO-04: devuelve profesionales activos asociados al servicio indicado.
test('CT-CENTRO-04 GET /api/centros/publico/:slug/profesionales', async (t) => {
    t.mock.method(centroRepository, 'obtenerPorSlug', async () => centroFixture);
    t.mock.method(servicioRepository, 'obtenerProfesionalesPorServicio', async () => ({
        profesionales: [profesionalFixture]
    }));

    const response = await fetch(
        `${baseUrl}/api/centros/publico/${centroFixture.slug}/profesionales?servicio_id=${servicioFixture.id}`
    );
    const body = await response.json();

    assert.equal(response.status, 200);
    assert.equal(body.data[0].id, profesionalFixture.id);
});

// CT-CENTRO-05: rechaza consultar horarios públicos sin parámetros obligatorios.
test('CT-CENTRO-05 GET /api/centros/publico/:slug/horarios-disponibles', async () => {
    const response = await fetch(
        `${baseUrl}/api/centros/publico/${centroFixture.slug}/horarios-disponibles`
    );

    assert.equal(response.status, 400);
});

// CT-CENTRO-06: lista centros para un superadministrador autenticado.
test('CT-CENTRO-06 GET /api/centros', async (t) => {
    t.mock.method(centroRepository, 'obtenerTodos', async () => [centroFixture]);

    const response = await fetch(`${baseUrl}/api/centros`, {
        headers: { authorization: `Bearer ${crearToken({ rol: 'SUPERADMIN', centroId: null })}` }
    });

    assert.equal(response.status, 200);
    assert.equal((await response.json())[0].id, centroFixture.id);
});

// CT-CENTRO-07: crea un centro con slug válido.
test('CT-CENTRO-07 POST /api/centros', async (t) => {
    mockCentroContexto(t);
    t.mock.method(centroRepository, 'crear', async (datos) => datos);

    const response = await fetch(`${baseUrl}/api/centros`, {
        method: 'POST',
        headers: {
            authorization: `Bearer ${crearToken({ rol: 'SUPERADMIN', centroId: null })}`,
            'content-type': 'application/json'
        },
        body: JSON.stringify({ nombre: 'Nuevo centro', slug: 'nuevo-centro' })
    });

    assert.equal(response.status, 201);
    assert.equal((await response.json()).slug, 'nuevo-centro');
});

// CT-CENTRO-08: entrega al administrador la información de su propio centro.
test('CT-CENTRO-08 GET /api/centros/mi-centro', async (t) => {
    mockCentroContexto(t);
    t.mock.method(centroRepository, 'obtenerPorId', async () => centroFixture);

    const response = await fetch(`${baseUrl}/api/centros/mi-centro`, {
        headers: { authorization: `Bearer ${crearToken({ rol: 'ADMIN_CENTRO' })}` }
    });

    assert.equal(response.status, 200);
    assert.equal((await response.json()).data.id, centroFixture.id);
});

// CT-CENTRO-09: obtiene un centro existente por su ID.
test('CT-CENTRO-09 GET /api/centros/:id', async (t) => {
    mockCentroContexto(t);
    t.mock.method(centroRepository, 'obtenerPorId', async () => centroFixture);

    const response = await fetch(`${baseUrl}/api/centros/${centroFixture.id}`, {
        headers: { authorization: `Bearer ${crearToken({ rol: 'SUPERADMIN', centroId: null })}` }
    });

    assert.equal(response.status, 200);
    assert.equal((await response.json()).id, centroFixture.id);
});

// CT-CENTRO-10: actualiza los campos permitidos de un centro existente.
test('CT-CENTRO-10 PUT /api/centros/:id', async (t) => {
    mockCentroContexto(t);
    t.mock.method(centroRepository, 'obtenerPorId', async () => centroFixture);
    t.mock.method(centroRepository, 'actualizar', async (_centro, datos) => ({
        ...centroFixture,
        ...datos
    }));

    const response = await fetch(`${baseUrl}/api/centros/${centroFixture.id}`, {
        method: 'PUT',
        headers: {
            authorization: `Bearer ${crearToken({ rol: 'SUPERADMIN', centroId: null })}`,
            'content-type': 'application/json'
        },
        body: JSON.stringify({ nombre: 'Centro actualizado' })
    });

    assert.equal(response.status, 200);
    assert.equal((await response.json()).nombre, 'Centro actualizado');
});

// CT-CENTRO-11: desactiva un centro activo.
test('CT-CENTRO-11 PATCH /api/centros/:id/desactivar', async (t) => {
    mockCentroContexto(t);
    t.mock.method(centroRepository, 'desactivar', async () => ({ ...centroFixture, activo: false }));

    const response = await fetch(
        `${baseUrl}/api/centros/${centroFixture.id}/desactivar`,
        {
            method: 'PATCH',
            headers: { authorization: `Bearer ${crearToken({ rol: 'SUPERADMIN', centroId: null })}` }
        }
    );

    assert.equal(response.status, 200);
    assert.match((await response.json()).mensaje, /desactivado/);
});

// CT-CENTRO-12: activa un centro previamente desactivado.
test('CT-CENTRO-12 PATCH /api/centros/:id/activar', async (t) => {
    mockCentroContexto(t);
    t.mock.method(centroRepository, 'activar', async () => ({ ...centroFixture, activo: true }));

    const response = await fetch(
        `${baseUrl}/api/centros/${centroFixture.id}/activar`,
        {
            method: 'PATCH',
            headers: { authorization: `Bearer ${crearToken({ rol: 'SUPERADMIN', centroId: null })}` }
        }
    );

    assert.equal(response.status, 200);
    assert.match((await response.json()).mensaje, /activado/);
});

// CT-CENTRO-13: actualiza la configuración del centro autenticado sin subir un archivo.
test('CT-CENTRO-13 PATCH /api/centros/mi-centro/configuracion', async (t) => {
    mockCentroContexto(t);
    t.mock.method(centroRepository, 'obtenerPorId', async () => centroFixture);
    t.mock.method(centroRepository, 'actualizar', async (_centro, datos) => ({
        ...centroFixture,
        ...datos
    }));

    const response = await fetch(`${baseUrl}/api/centros/mi-centro/configuracion`, {
        method: 'PATCH',
        headers: {
            authorization: `Bearer ${crearToken({ rol: 'ADMIN_CENTRO' })}`,
            'content-type': 'application/json'
        },
        body: JSON.stringify({ tiempo_entre_turnos: 15 })
    });

    assert.equal(response.status, 200);
    assert.equal((await response.json()).data.tiempo_entre_turnos, 15);
});

test('CT-CENTRO-14 PATCH /api/centros/mi-centro/configuracion guarda el encuadre del banner', async (t) => {
    mockCentroContexto(t);
    t.mock.method(centroRepository, 'obtenerPorId', async () => centroFixture);
    t.mock.method(centroRepository, 'actualizar', async (_centro, datos) => ({
        ...centroFixture,
        ...datos
    }));

    const response = await fetch(`${baseUrl}/api/centros/mi-centro/configuracion`, {
        method: 'PATCH',
        headers: {
            authorization: `Bearer ${crearToken({ rol: 'ADMIN_CENTRO' })}`,
            'content-type': 'application/json'
        },
        body: JSON.stringify({ banner_position_x: 20, banner_position_y: 80 })
    });

    assert.equal(response.status, 200);
    const body = await response.json();
    assert.equal(body.data.banner_position_x, 20);
    assert.equal(body.data.banner_position_y, 80);
});

test('CT-CENTRO-15 PATCH /api/centros/mi-centro/configuracion rechaza encuadres fuera de 0–100', async (t) => {
    mockCentroContexto(t);

    for (const posicion of [
        { banner_position_x: -1 },
        { banner_position_y: 101 }
    ]) {
        const response = await fetch(`${baseUrl}/api/centros/mi-centro/configuracion`, {
            method: 'PATCH',
            headers: {
                authorization: `Bearer ${crearToken({ rol: 'ADMIN_CENTRO' })}`,
                'content-type': 'application/json'
            },
            body: JSON.stringify(posicion)
        });

        assert.equal(response.status, 400);
    }
});

test('CT-CENTRO-16 PATCH /api/centros/mi-centro/configuracion guarda el icono del centro', async (t) => {
    mockCentroContexto(t);
    t.mock.method(centroRepository, 'obtenerPorId', async () => centroFixture);
    t.mock.method(centroRepository, 'actualizar', async (_centro, datos) => ({
        ...centroFixture,
        ...datos
    }));

    let archivoGuardado;
    try {
        const formulario = new FormData();
        const contenido = Buffer.alloc(5 * 1024 * 1024);
        contenido.set([0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A]);
        formulario.append(
            'icono',
            new Blob([contenido], {
                type: 'image/png'
            }),
            'icono.png'
        );

        const response = await fetch(`${baseUrl}/api/centros/mi-centro/configuracion`, {
            method: 'PATCH',
            headers: { authorization: `Bearer ${crearToken({ rol: 'ADMIN_CENTRO' })}` },
            body: formulario
        });
        const body = await response.json();

        assert.equal(response.status, 200);
        assert.match(body.data.icono_url, /^\/uploads\/centros\/.+\.png$/);
        archivoGuardado = path.resolve('uploads', 'centros', path.basename(body.data.icono_url));
        const imagenServida = await fetch(`${baseUrl}${body.data.icono_url}`);
        assert.equal(imagenServida.status, 200);
    } finally {
        if (archivoGuardado) await unlink(archivoGuardado);
    }
});

test('CT-CENTRO-17 PATCH /api/centros/mi-centro/configuracion limita el icono a 5 MB', async (t) => {
    mockCentroContexto(t);

    const formulario = new FormData();
    formulario.append(
        'icono',
        new Blob([Buffer.alloc(5 * 1024 * 1024 + 1)], { type: 'image/png' }),
        'icono-grande.png'
    );

    const response = await fetch(`${baseUrl}/api/centros/mi-centro/configuracion`, {
        method: 'PATCH',
        headers: { authorization: `Bearer ${crearToken({ rol: 'ADMIN_CENTRO' })}` },
        body: formulario
    });
    const body = await response.json();

    assert.equal(response.status, 413);
    assert.match(body.message, /5 MB/);
});

test('PATCH /api/centros/mi-centro/configuracion restablece el banner y el icono predeterminados', async (t) => {
    mockCentroContexto(t);
    const centroConImagenes = {
        ...centroFixture,
        banner_url: 'https://example.com/banner.jpg',
        icono_url: 'https://example.com/icono.png'
    };
    t.mock.method(centroRepository, 'obtenerPorId', async () => centroConImagenes);
    t.mock.method(centroRepository, 'actualizar', async (_centro, datos) => ({
        ...centroConImagenes,
        ...datos
    }));

    const formulario = new FormData();
    formulario.append('eliminar_banner', 'true');
    formulario.append('eliminar_icono', 'true');
    formulario.append('titulo_pagina', 'Centro de prueba');
    formulario.append('descripcion_pagina', '');
    formulario.append('banner_position_x', '20');
    formulario.append('banner_position_y', '80');

    const response = await fetch(`${baseUrl}/api/centros/mi-centro/configuracion`, {
        method: 'PATCH',
        headers: { authorization: `Bearer ${crearToken({ rol: 'ADMIN_CENTRO' })}` },
        body: formulario
    });
    const body = await response.json();

    assert.equal(response.status, 200);
    assert.equal(body.data.banner_url, null);
    assert.equal(body.data.icono_url, null);
    assert.equal(body.data.banner_position_x, 50);
    assert.equal(body.data.banner_position_y, 50);
});
