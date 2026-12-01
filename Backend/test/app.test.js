import assert from 'node:assert/strict';
import { once } from 'node:events';
import test from 'node:test';
import app from '../src/app.js';

let server;
let baseUrl;

test.before(async () => {
    server = app.listen(0, '127.0.0.1');
    await once(server, 'listening');
    baseUrl = `http://127.0.0.1:${server.address().port}`;
});

test.after(async () => {
    server.close();
    await once(server, 'close');
});

// CT-APP-01: confirma que el healthcheck devuelve 200 y el estado esperado.
test('GET /api/health responde con el estado de la API', async () => {
    const response = await fetch(`${baseUrl}/api/health`);

    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), {
        status: 'ok',
        mensaje: 'API Multitenant corriendo correctamente'
    });
});

// CT-APP-02: confirma que el middleware rechaza cuerpos JSON sintácticamente inválidos.
test('un cuerpo JSON mal formado responde 400', async () => {
    const response = await fetch(`${baseUrl}/api/turnos`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: '{"'
    });

    assert.equal(response.status, 400);
    assert.deepEqual(await response.json(), {
        success: false,
        message: 'El cuerpo de la solicitud no es JSON válido. Envíe el objeto JSON sin serializarlo dos veces.'
    });
});
