import assert from 'node:assert/strict';
import { test } from 'node:test';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import app from '../src/app.js';
import { Usuario } from '../src/db/models/usuario.js';
import UsuarioRepository from '../src/repositories/usuario.repository.js';
import {
    centroFixture,
    clienteFixture,
    cerrarServidorPrueba,
    configurarEntornoPrueba,
    crearToken,
    iniciarServidorPrueba,
    mockCentroContexto,
    TEST_SECRET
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

// CT-AUTH-01: registra un cliente, guarda su hash de contraseña y no lo devuelve.
test('CT-AUTH-01 POST /api/auth/centros/:slug/registro', async (t) => {
    mockCentroContexto(t);
    t.mock.method(UsuarioRepository, 'buscarPorEmailYCentro', async () => null);

    let datosCreados;
    t.mock.method(UsuarioRepository, 'crear', async (datos) => {
        datosCreados = datos;
        return {
            toJSON: () => ({
                id: clienteFixture.id,
                ...datos
            })
        };
    });

    const response = await fetch(
        `${baseUrl}/api/auth/centros/${centroFixture.slug}/registro`,
        {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({
                nombre: clienteFixture.nombre,
                email: clienteFixture.email,
                password: 'ClaveSegura123',
                telefono: '+54 11 1234 5678'
            })
        }
    );
    const body = await response.json();

    assert.equal(response.status, 201);
    assert.equal(body.usuario.rol, 'CLIENTE');
    assert.equal('password_hash' in body.usuario, false);
    assert.equal(
        await bcrypt.compare('ClaveSegura123', datosCreados.password_hash),
        true
    );
});

test('el registro público exige teléfono internacional con código de área', async () => {
    const response = await fetch(
        `${baseUrl}/api/auth/centros/${centroFixture.slug}/registro`,
        {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({
                nombre: clienteFixture.nombre,
                email: clienteFixture.email,
                password: 'ClaveSegura123',
                telefono: '112345678'
            })
        }
    );

    assert.equal(response.status, 400);
});

// CT-AUTH-02: inicia sesión en el centro y devuelve un JWT verificable.
test('CT-AUTH-02 POST /api/auth/centros/:slug/login', async (t) => {
    mockCentroContexto(t);
    const password = 'ClaveSegura123';
    t.mock.method(UsuarioRepository, 'buscarPorEmailYCentro', async () => ({
        ...clienteFixture,
        password_hash: await bcrypt.hash(password, 4),
        centro: { activo: true, nombre: centroFixture.nombre }
    }));

    const response = await fetch(
        `${baseUrl}/api/auth/centros/${centroFixture.slug}/login`,
        {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ email: clienteFixture.email, password })
        }
    );
    const body = await response.json();

    assert.equal(response.status, 200);
    assert.equal(body.usuario.id, clienteFixture.id);
    assert.equal(jwt.verify(body.token, TEST_SECRET).centro_id, centroFixture.id);
});

// CT-AUTH-03: autentica al superadministrador con credenciales correctas.
test('CT-AUTH-03 POST /api/auth/admin/login', async (t) => {
    const password = 'ClaveSegura123';
    t.mock.method(UsuarioRepository, 'buscarSuperAdminPorEmail', async () => ({
        id: 1,
        nombre: 'Super Admin',
        email: 'admin@example.com',
        rol: 'SUPERADMIN',
        centro_id: null,
        activo: true,
        password_hash: await bcrypt.hash(password, 4)
    }));

    const response = await fetch(`${baseUrl}/api/auth/admin/login`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ email: 'admin@example.com', password })
    });
    const body = await response.json();

    assert.equal(response.status, 200);
    assert.equal(jwt.verify(body.token, TEST_SECRET).rol, 'SUPERADMIN');
});

// CT-AUTH-04: exige autenticación y rol SUPERADMIN para registrar usuarios administrativos.
test('CT-AUTH-04 POST /api/auth/registro', async (t) => {
    mockCentroContexto(t);
    t.mock.method(Usuario, 'findOne', async () => null);
    t.mock.method(UsuarioRepository, 'crear', async (datos) => ({
        toJSON: () => ({ id: 52, ...datos })
    }));

    const response = await fetch(`${baseUrl}/api/auth/registro`, {
        method: 'POST',
        headers: {
            authorization: `Bearer ${crearToken({ id: 1, rol: 'SUPERADMIN', centroId: null })}`,
            'x-centro-id': String(centroFixture.id),
            'content-type': 'application/json'
        },
        body: JSON.stringify({
            nombre: 'Admin del centro',
            email: 'admin.centro@example.com',
            password: 'ClaveSegura123',
            rol: 'ADMIN_CENTRO'
        })
    });
    const body = await response.json();

    assert.equal(response.status, 201);
    assert.equal(body.usuario.rol, 'ADMIN_CENTRO');
    assert.equal(body.usuario.centro_id, centroFixture.id);
});

// CT-AUTH-05: devuelve el perfil del usuario autenticado sin requerir contraseña.
test('CT-AUTH-05 GET /api/auth/perfil', async (t) => {
    t.mock.method(UsuarioRepository, 'buscarPorId', async () => ({
        id: clienteFixture.id,
        nombre: clienteFixture.nombre,
        email: clienteFixture.email,
        rol: clienteFixture.rol,
        centro_id: clienteFixture.centro_id
    }));

    const response = await fetch(`${baseUrl}/api/auth/perfil`, {
        headers: { authorization: `Bearer ${crearToken()}` }
    });
    const body = await response.json();

    assert.equal(response.status, 200);
    assert.equal(body.id, clienteFixture.id);
    assert.equal('password_hash' in body, false);
});

test('PATCH /api/auth/perfil actualiza solo los datos del cliente autenticado', async (t) => {
    mockCentroContexto(t);
    const usuario = {
        ...clienteFixture,
        telefono: '+54 11 1234 5678',
        async update(datos) {
            Object.assign(this, datos);
            return this;
        },
        toJSON() {
            return {
                id: this.id,
                nombre: this.nombre,
                email: this.email,
                telefono: this.telefono,
                rol: this.rol,
                centro_id: this.centro_id
            };
        }
    };
    t.mock.method(UsuarioRepository, 'buscarPorId', async () => usuario);
    t.mock.method(Usuario, 'findOne', async () => null);

    const response = await fetch(`${baseUrl}/api/auth/perfil`, {
        method: 'PATCH',
        headers: {
            authorization: `Bearer ${crearToken()}`,
            'content-type': 'application/json'
        },
        body: JSON.stringify({
            nombre: 'Cliente actualizado',
            email: 'cliente.actualizado@example.com',
            telefono: '+54 11 8765 4321'
        })
    });
    const body = await response.json();

    assert.equal(response.status, 200);
    assert.equal(body.data.nombre, 'Cliente actualizado');
    assert.equal(body.data.email, 'cliente.actualizado@example.com');
    assert.equal(body.data.telefono, '+54 11 8765 4321');
    assert.equal('password_hash' in body.data, false);
});
