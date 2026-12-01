import assert from 'node:assert/strict';
import { test } from 'node:test';
import bcrypt from 'bcryptjs';
import app from '../src/app.js';
import { Usuario } from '../src/db/models/usuario.js';
import UsuarioRepository from '../src/repositories/usuario.repository.js';
import {
    cerrarServidorPrueba,
    clienteFixture,
    configurarEntornoPrueba,
    crearToken,
    iniciarServidorPrueba,
    instanciaPlano,
    mockCentroContexto
} from '../testHelpers.js';

let server;
let baseUrl;
let restaurarEntorno;

const instanciaUsuario = (datos = clienteFixture) => instanciaPlano({
    ...datos,
    password_hash: 'hash-privado-de-prueba'
});

test.before(async () => {
    restaurarEntorno = configurarEntornoPrueba();
    ({ server, baseUrl } = await iniciarServidorPrueba(app));
});

test.after(async () => {
    await cerrarServidorPrueba(server);
    restaurarEntorno();
});

// CT-USR-01: lista usuarios del centro solo para perfiles administrativos.
test('CT-USR-01 GET /api/usuarios', async (t) => {
    mockCentroContexto(t);
    t.mock.method(UsuarioRepository, 'obtenerTodosPorCentro', async () => [clienteFixture]);

    const response = await fetch(`${baseUrl}/api/usuarios`, {
        headers: { authorization: `Bearer ${crearToken({ rol: 'ADMIN_CENTRO' })}` }
    });

    assert.equal(response.status, 200);
    assert.equal((await response.json()).data[0].id, clienteFixture.id);
});

// CT-USR-02: consulta un usuario por ID y elimina el hash de contraseña de la respuesta.
test('CT-USR-02 GET /api/usuarios/:id', async (t) => {
    mockCentroContexto(t);
    t.mock.method(Usuario, 'findOne', async () => instanciaUsuario());

    const response = await fetch(`${baseUrl}/api/usuarios/${clienteFixture.id}`, {
        headers: { authorization: `Bearer ${crearToken({ rol: 'ADMIN_CENTRO' })}` }
    });
    const body = await response.json();

    assert.equal(response.status, 200);
    assert.equal(body.data.id, clienteFixture.id);
    assert.equal('password_hash' in body.data, false);
});

// CT-USR-03: busca por email dentro del centro y devuelve datos sin credenciales.
test('CT-USR-03 GET /api/usuarios/email/:email', async (t) => {
    mockCentroContexto(t);
    t.mock.method(Usuario, 'findOne', async () => instanciaUsuario());
    t.mock.method(UsuarioRepository, 'buscarPorEmail', async () => instanciaUsuario());

    const response = await fetch(
        `${baseUrl}/api/usuarios/email/${encodeURIComponent(clienteFixture.email)}`,
        { headers: { authorization: `Bearer ${crearToken({ rol: 'ADMIN_CENTRO' })}` } }
    );
    const body = await response.json();

    assert.equal(response.status, 200);
    assert.equal(body.data.email, clienteFixture.email);
    assert.equal('password_hash' in body.data, false);
});

// CT-USR-04: crea un cliente con contraseña hasheada y sin permitir asignar un rol.
test('CT-USR-04 POST /api/usuarios', async (t) => {
    mockCentroContexto(t);
    t.mock.method(Usuario, 'findOne', async () => null);

    let datosCreados;
    t.mock.method(UsuarioRepository, 'crear', async (datos) => {
        datosCreados = datos;
        return { toJSON: () => ({ id: 89, ...datos }) };
    });

    const response = await fetch(`${baseUrl}/api/usuarios`, {
        method: 'POST',
        headers: {
            authorization: `Bearer ${crearToken({ rol: 'ADMIN_CENTRO' })}`,
            'content-type': 'application/json'
        },
        body: JSON.stringify({
            nombre: 'Cliente nuevo',
            email: 'cliente.nuevo@example.com',
            password: 'Clave123',
            telefono: '+54 11 2233 4455'
        })
    });
    const body = await response.json();

    assert.equal(response.status, 201);
    assert.equal(body.data.rol, 'CLIENTE');
    assert.equal('password_hash' in body.data, false);
    assert.equal(await bcrypt.compare('Clave123', datosCreados.password_hash), true);
});

// CT-USR-05: actualiza los datos de un cliente sin exponer su hash.
test('CT-USR-05 PUT /api/usuarios/:id', async (t) => {
    mockCentroContexto(t);
    t.mock.method(Usuario, 'findOne', async () => instanciaUsuario());
    t.mock.method(UsuarioRepository, 'actualizar', async (_id, _centroId, cambios) => ({
        toJSON: () => ({ ...clienteFixture, ...cambios, password_hash: 'privado' })
    }));

    const response = await fetch(`${baseUrl}/api/usuarios/${clienteFixture.id}`, {
        method: 'PUT',
        headers: {
            authorization: `Bearer ${crearToken({ rol: 'ADMIN_CENTRO' })}`,
            'content-type': 'application/json'
        },
        body: JSON.stringify({ nombre: 'Cliente actualizado' })
    });
    const body = await response.json();

    assert.equal(response.status, 200);
    assert.equal(body.data.nombre, 'Cliente actualizado');
    assert.equal('password_hash' in body.data, false);
});

// CT-USR-06: elimina una cuenta de cliente y devuelve una confirmación.
test('CT-USR-06 DELETE /api/usuarios/:id', async (t) => {
    mockCentroContexto(t);
    t.mock.method(Usuario, 'findOne', async () => instanciaUsuario());
    t.mock.method(UsuarioRepository, 'eliminar', async () => true);

    const response = await fetch(`${baseUrl}/api/usuarios/${clienteFixture.id}`, {
        method: 'DELETE',
        headers: { authorization: `Bearer ${crearToken({ rol: 'ADMIN_CENTRO' })}` }
    });
    const body = await response.json();

    assert.equal(response.status, 200);
    assert.equal(body.message, 'Usuario eliminado correctamente');
});
