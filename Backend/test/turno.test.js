import assert from 'node:assert/strict';
import { test } from 'node:test';
import nodemailer from 'nodemailer';
import app from '../src/app.js';
import { sequelize } from '../src/db/data/database.js';
import { Centro } from '../src/db/models/centro.js';
import { Profesional } from '../src/db/models/profesional.js';
import { Servicio } from '../src/db/models/servicio.js';
import { Turno } from '../src/db/models/turno.js';
import { Usuario } from '../src/db/models/usuario.js';
import DisponibilidadRepository from '../src/repositories/disponibilidad.repository.js';
import TurnoRepository from '../src/repositories/turno.repository.js';
import {
    centroFixture,
    clienteFixture,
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

const fechaLunesFuturo = () => {
    const fecha = new Date();
    fecha.setUTCHours(12, 0, 0, 0);
    fecha.setUTCDate(fecha.getUTCDate() + (((1 - fecha.getUTCDay() + 7) % 7) || 7));
    return fecha.toISOString().slice(0, 10);
};

const inicioLocal = (fecha, hora) =>
    new Date(`${fecha}T${hora}:00-03:00`).toISOString();

const crearTurno = (fecha, hora) => {
    const inicio = new Date(inicioLocal(fecha, hora));
    return instanciaPlano({
        id: 56,
        centro_id: centroFixture.id,
        cliente_id: clienteFixture.id,
        servicio_id: servicioFixture.id,
        profesional_id: profesionalFixture.id,
        fecha_hora_inicio: inicio,
        fecha_hora_fin: new Date(inicio.getTime() + 60 * 60 * 1000),
        estado: 'reservado',
        recordatorio_enviado: true
    });
};

const configurarCorreoFalso = (t, correos = []) => {
    t.mock.method(nodemailer, 'createTransport', () => ({
        sendMail: async (correo) => {
            correos.push(correo);
            return { messageId: 'test-message-id' };
        }
    }));
};

const configurarDisponibilidad = (t) => {
    t.mock.method(
        DisponibilidadRepository,
        'obtenerPorProfesionalYDia',
        async () => [{ hora_inicio: '09:00:00', hora_fin: '17:00:00' }]
    );
    t.mock.method(TurnoRepository, 'obtenerTurnosPorProfesionalYFecha', async () => []);
};

const configurarTransaccion = (t) => {
    t.mock.method(sequelize, 'transaction', async (callback) =>
        callback({ LOCK: { UPDATE: 'UPDATE' } })
    );
};

test.before(async () => {
    restaurarEntorno = configurarEntornoPrueba();
    ({ server, baseUrl } = await iniciarServidorPrueba(app));
});

test.after(async () => {
    await cerrarServidorPrueba(server);
    restaurarEntorno();
});

// CT-TURNO-01: lista los turnos del centro para el rol administrativo.
test('CT-TURNO-01 GET /api/turnos', async (t) => {
    mockCentroContexto(t);
    t.mock.method(TurnoRepository, 'obtenerTodosPorCentro', async () => [{ id: 56 }]);

    const response = await fetch(`${baseUrl}/api/turnos`, {
        headers: { authorization: `Bearer ${crearToken({ rol: 'ADMIN_CENTRO' })}` }
    });

    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), [{ id: 56 }]);
});

// CT-TURNO-02: valida que la consulta de horarios incluya servicio, profesional y fecha.
test('CT-TURNO-02 GET /api/turnos/disponibles rechaza parámetros faltantes', async (t) => {
    mockCentroContexto(t);

    const response = await fetch(`${baseUrl}/api/turnos/disponibles`, {
        headers: { authorization: `Bearer ${crearToken()}` }
    });
    const body = await response.json();

    assert.equal(response.status, 400);
    assert.match(body.mensaje, /obligatorios/);
});

// CT-TURNO-03: devuelve los turnos pertenecientes al cliente autenticado.
test('CT-TURNO-03 GET /api/turnos/mis-turnos', async (t) => {
    mockCentroContexto(t);
    t.mock.method(TurnoRepository, 'obtenerTodosPorCliente', async () => [{ id: 56 }]);

    const response = await fetch(`${baseUrl}/api/turnos/mis-turnos`, {
        headers: { authorization: `Bearer ${crearToken()}` }
    });

    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), [{ id: 56 }]);
});

// CT-TURNO-04: reprograma un turno propio a un horario disponible y reinicia el recordatorio.
test('CT-TURNO-04 PATCH /api/turnos/:id/reprogramar', async (t) => {
    mockCentroContexto(t);
    configurarDisponibilidad(t);
    configurarTransaccion(t);
    configurarCorreoFalso(t);

    const fecha = fechaLunesFuturo();
    const turno = crearTurno(fecha, '09:00');
    t.mock.method(Turno, 'findOne', async () => turno);
    t.mock.method(TurnoRepository, 'buscarPorIdYCliente', async () => turno);
    t.mock.method(Servicio, 'findOne', async () => servicioFixture);
    t.mock.method(Profesional, 'findOne', async () => profesionalFixture);
    t.mock.method(Usuario, 'findOne', async () => clienteFixture);

    const nuevoInicio = inicioLocal(fecha, '10:10');
    const response = await fetch(
        `${baseUrl}/api/turnos/${turno.id}/reprogramar`,
        {
            method: 'PATCH',
            headers: {
                authorization: `Bearer ${crearToken()}`,
                'content-type': 'application/json'
            },
            body: JSON.stringify({ fecha_hora_inicio: nuevoInicio })
        }
    );
    const body = await response.json();

    assert.equal(response.status, 200);
    assert.equal(new Date(body.turno.fecha_hora_inicio).toISOString(), nuevoInicio);
    assert.equal(body.turno.recordatorio_enviado, false);
});

test('el administrador edita cliente, servicio, profesional y horario de un turno futuro', async (t) => {
    mockCentroContexto(t);
    configurarTransaccion(t);
    const correos = [];
    configurarCorreoFalso(t, correos);
    const fecha = fechaLunesFuturo();
    const turno = crearTurno(fecha, '09:00');
    turno.precio_historico = 5000;
    const servicio = { ...servicioFixture, id: 13, duracion_minutos: 30, precio: 7000 };
    const profesional = { ...profesionalFixture, id: 24 };
    const cliente = { ...clienteFixture, id: 42, email: 'otro@example.com' };
    t.mock.method(Turno, 'findOne', async () => turno);
    t.mock.method(Usuario, 'findOne', async ({ where }) =>
        Number(where.id) === cliente.id ? cliente : clienteFixture);
    t.mock.method(Servicio, 'findOne', async ({ where }) =>
        Number(where.id) === servicio.id ? servicio : servicioFixture);
    t.mock.method(Profesional, 'findOne', async ({ where }) =>
        Number(where.id) === profesional.id ? profesional : profesionalFixture);
    t.mock.method(DisponibilidadRepository, 'obtenerPorProfesionalYDia', async () =>
        [{ hora_inicio: '09:00:00', hora_fin: '17:00:00' }]);
    let excluido;
    t.mock.method(TurnoRepository, 'obtenerTurnosPorProfesionalYFecha', async (...args) => {
        excluido = args[5];
        return [];
    });

    const nuevoInicio = inicioLocal(fecha, '09:40');
    const response = await fetch(`${baseUrl}/api/turnos/${turno.id}`, {
        method: 'PUT',
        headers: { authorization: `Bearer ${crearToken({ rol: 'ADMIN_CENTRO' })}`, 'content-type': 'application/json' },
        body: JSON.stringify({
            cliente_id: cliente.id, servicio_id: servicio.id,
            profesional_id: profesional.id, fecha_hora_inicio: nuevoInicio
        })
    });
    const body = await response.json();
    assert.equal(response.status, 200);
    assert.equal(excluido, turno.id);
    assert.equal(body.turno.cliente_id, cliente.id);
    assert.equal(body.turno.servicio_id, servicio.id);
    assert.equal(body.turno.profesional_id, profesional.id);
    assert.equal(new Date(body.turno.fecha_hora_inicio).toISOString(), nuevoInicio);
    assert.equal(new Date(body.turno.fecha_hora_fin).getTime() - new Date(nuevoInicio).getTime(), 30 * 60000);
    assert.equal(body.turno.precio_historico, 7000);
    assert.equal(body.turno.recordatorio_enviado, false);
    assert.equal(body.notificacionAnterior.success, true);
    assert.equal(body.notificacionEmail.success, true);
    assert.equal(correos.length, 2);
    assert.equal(correos[0].to, clienteFixture.email);
    assert.match(correos[0].subject, /Cancelación/);
    assert.equal(correos[1].to, cliente.email);
    assert.match(correos[1].subject, /modificado/i);
    assert.match(correos[1].html, /modificó tu turno/);
    assert.match(correos[1].html, /Servicio de prueba/);
    assert.match(correos[1].html, /Profesional Prueba/);
    const fechaFormateada = new Intl.DateTimeFormat('es-AR', {
        dateStyle: 'long', timeStyle: 'short',
        timeZone: 'America/Argentina/Buenos_Aires'
    }).format(new Date(nuevoInicio));
    assert.ok(correos[1].html.includes(fechaFormateada));
    assert.match(correos[1].attachments[0].content, /BEGIN:VCALENDAR/);
});

test('la edición rechaza turnos iniciados y horarios ocupados sin modificarlos', async (t) => {
    mockCentroContexto(t);
    configurarTransaccion(t);
    const fecha = fechaLunesFuturo();
    const turno = crearTurno(fecha, '09:00');
    t.mock.method(Turno, 'findOne', async () => turno);
    t.mock.method(Usuario, 'findOne', async () => clienteFixture);
    t.mock.method(Servicio, 'findOne', async () => servicioFixture);
    t.mock.method(Profesional, 'findOne', async () => profesionalFixture);
    t.mock.method(DisponibilidadRepository, 'obtenerPorProfesionalYDia', async () =>
        [{ hora_inicio: '09:00:00', hora_fin: '17:00:00' }]);
    t.mock.method(TurnoRepository, 'obtenerTurnosPorProfesionalYFecha', async () => [
        { fecha_hora_inicio: inicioLocal(fecha, '10:10'), fecha_hora_fin: inicioLocal(fecha, '11:10') }
    ]);
    const payload = {
        cliente_id: clienteFixture.id, servicio_id: servicioFixture.id,
        profesional_id: profesionalFixture.id, fecha_hora_inicio: inicioLocal(fecha, '10:10')
    };
    const editar = () => fetch(`${baseUrl}/api/turnos/${turno.id}`, {
        method: 'PUT',
        headers: { authorization: `Bearer ${crearToken({ rol: 'ADMIN_CENTRO' })}`, 'content-type': 'application/json' },
        body: JSON.stringify(payload)
    });
    assert.equal((await editar()).status, 409);
    assert.equal(new Date(turno.fecha_hora_inicio).toISOString(), inicioLocal(fecha, '09:00'));
    turno.fecha_hora_inicio = new Date(Date.now() - 60000);
    assert.equal((await editar()).status, 409);
});

test('editar un turno sin cambiar servicio conserva el precio histórico y permite su horario actual', async (t) => {
    mockCentroContexto(t);
    configurarTransaccion(t);
    const correos = [];
    configurarCorreoFalso(t, correos);
    configurarDisponibilidad(t);
    const fecha = fechaLunesFuturo();
    const turno = crearTurno(fecha, '09:00');
    turno.precio_historico = 3200;
    t.mock.method(Turno, 'findOne', async () => turno);
    t.mock.method(Usuario, 'findOne', async () => clienteFixture);
    t.mock.method(Servicio, 'findOne', async () => servicioFixture);
    t.mock.method(Profesional, 'findOne', async () => profesionalFixture);
    const response = await fetch(`${baseUrl}/api/turnos/${turno.id}`, {
        method: 'PUT',
        headers: { authorization: `Bearer ${crearToken({ rol: 'ADMIN_CENTRO' })}`, 'content-type': 'application/json' },
        body: JSON.stringify({
            cliente_id: clienteFixture.id, servicio_id: servicioFixture.id,
            profesional_id: profesionalFixture.id, fecha_hora_inicio: inicioLocal(fecha, '09:00')
        })
    });
    const body = await response.json();
    assert.equal(response.status, 200);
    assert.equal(body.turno.precio_historico, 3200);
    assert.equal(body.notificacionAnterior, null);
    assert.equal(correos.length, 1);
    assert.equal(correos[0].to, clienteFixture.email);
    assert.match(correos[0].subject, /modificado/i);
});

test('si falla el correo de edición el turno se guarda y la respuesta informa el fallo', async (t) => {
    mockCentroContexto(t);
    configurarTransaccion(t);
    configurarDisponibilidad(t);
    t.mock.method(nodemailer, 'createTransport', () => ({
        sendMail: async () => { throw new Error('SMTP no disponible'); }
    }));
    const fecha = fechaLunesFuturo();
    const turno = crearTurno(fecha, '09:00');
    t.mock.method(Turno, 'findOne', async () => turno);
    t.mock.method(Usuario, 'findOne', async () => clienteFixture);
    t.mock.method(Servicio, 'findOne', async () => servicioFixture);
    t.mock.method(Profesional, 'findOne', async () => profesionalFixture);
    const inicio = inicioLocal(fecha, '10:10');
    const response = await fetch(`${baseUrl}/api/turnos/${turno.id}`, {
        method: 'PUT',
        headers: { authorization: `Bearer ${crearToken({ rol: 'ADMIN_CENTRO' })}`, 'content-type': 'application/json' },
        body: JSON.stringify({
            cliente_id: clienteFixture.id, servicio_id: servicioFixture.id,
            profesional_id: profesionalFixture.id, fecha_hora_inicio: inicio
        })
    });
    const body = await response.json();
    assert.equal(response.status, 200);
    assert.equal(new Date(turno.fecha_hora_inicio).toISOString(), inicio);
    assert.equal(body.notificacionEmail.success, false);
    assert.match(body.notificacionEmail.error, /modificación/);
});

test('solo administradores pueden editar y excluir un turno de la disponibilidad', async (t) => {
    mockCentroContexto(t);
    const fecha = fechaLunesFuturo();
    const turno = crearTurno(fecha, '09:00');
    t.mock.method(Turno, 'findOne', async () => turno);
    const headers = { authorization: `Bearer ${crearToken()}`, 'content-type': 'application/json' };
    const response = await fetch(`${baseUrl}/api/turnos/${turno.id}`, {
        method: 'PUT', headers,
        body: JSON.stringify({
            cliente_id: clienteFixture.id, servicio_id: servicioFixture.id,
            profesional_id: profesionalFixture.id, fecha_hora_inicio: inicioLocal(fecha, '10:10')
        })
    });
    assert.equal(response.status, 403);
    const disponibles = await fetch(
        `${baseUrl}/api/turnos/disponibles?servicio_id=12&profesional_id=23&fecha=${fecha}&turno_id=${turno.id}`,
        { headers }
    );
    assert.equal(disponibles.status, 403);
});

test('disponibilidad para edición excluye únicamente el turno del centro', async (t) => {
    mockCentroContexto(t);
    const fecha = fechaLunesFuturo();
    const turno = crearTurno(fecha, '09:00');
    t.mock.method(TurnoRepository, 'buscarPorId', async (id, centroId) => {
        assert.equal(Number(centroId), centroFixture.id);
        return Number(id) === turno.id ? turno : null;
    });
    t.mock.method(Servicio, 'findOne', async () => servicioFixture);
    t.mock.method(Profesional, 'findOne', async () => profesionalFixture);
    t.mock.method(DisponibilidadRepository, 'obtenerPorProfesionalYDia', async () =>
        [{ hora_inicio: '09:00:00', hora_fin: '17:00:00' }]);
    t.mock.method(TurnoRepository, 'obtenerTurnosPorProfesionalYFecha', async (...args) => {
        assert.equal(args[5], turno.id);
        return [];
    });
    const headers = { authorization: `Bearer ${crearToken({ rol: 'ADMIN_CENTRO' })}` };
    const base = `${baseUrl}/api/turnos/disponibles?servicio_id=12&profesional_id=23&fecha=${fecha}`;
    const response = await fetch(`${base}&turno_id=${turno.id}`, { headers });
    assert.equal(response.status, 200);
    assert.ok((await response.json()).horarios.some((h) => h.inicio === inicioLocal(fecha, '09:00')));
    assert.equal((await fetch(`${base}&turno_id=999`, { headers })).status, 404);
});

// CT-TURNO-05: obtiene un turno del propio cliente sin exponer turnos ajenos.
test('CT-TURNO-05 GET /api/turnos/:id', async (t) => {
    mockCentroContexto(t);
    const turno = crearTurno(fechaLunesFuturo(), '09:00');
    t.mock.method(Turno, 'findOne', async () => turno);

    const response = await fetch(`${baseUrl}/api/turnos/${turno.id}`, {
        headers: { authorization: `Bearer ${crearToken()}` }
    });
    const body = await response.json();

    assert.equal(response.status, 200);
    assert.equal(body.id, turno.id);
    assert.equal(body.cliente_id, clienteFixture.id);
});

// CT-TURNO-06: permite a un administrador listar turnos de un cliente del centro.
test('CT-TURNO-06 GET /api/turnos/cliente/:clienteId', async (t) => {
    mockCentroContexto(t);
    t.mock.method(Usuario, 'findOne', async () => clienteFixture);
    t.mock.method(TurnoRepository, 'obtenerTodosPorCliente', async () => [{ id: 56 }]);

    const response = await fetch(
        `${baseUrl}/api/turnos/cliente/${clienteFixture.id}`,
        { headers: { authorization: `Bearer ${crearToken({ rol: 'ADMIN_CENTRO' })}` } }
    );

    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), [{ id: 56 }]);
});

// CT-TURNO-07: reserva un horario disponible y calcula el fin según la duración del servicio.
test('CT-TURNO-07 POST /api/turnos', async (t) => {
    mockCentroContexto(t);
    configurarDisponibilidad(t);
    configurarTransaccion(t);
    configurarCorreoFalso(t);
    t.mock.method(Usuario, 'findOne', async () => clienteFixture);
    t.mock.method(Servicio, 'findOne', async () => servicioFixture);
    t.mock.method(Profesional, 'findOne', async () => profesionalFixture);
    t.mock.method(TurnoRepository, 'buscarTurnoSuperpuesto', async () => null);

    const fecha = fechaLunesFuturo();
    const turno = crearTurno(fecha, '10:10');
    t.mock.method(TurnoRepository, 'crear', async () => turno);

    const response = await fetch(`${baseUrl}/api/turnos`, {
        method: 'POST',
        headers: {
            authorization: `Bearer ${crearToken()}`,
            'content-type': 'application/json'
        },
        body: JSON.stringify({
            servicio_id: servicioFixture.id,
            profesional_id: profesionalFixture.id,
            fecha_hora_inicio: inicioLocal(fecha, '10:10')
        })
    });
    const body = await response.json();

    assert.equal(response.status, 201);
    assert.equal(body.turno.estado, 'reservado');
    assert.equal(body.turno.cliente_id, clienteFixture.id);
});

// CT-TURNO-08: cancela una reserva propia que todavía no comenzó.
test('CT-TURNO-08 DELETE /api/turnos/:id', async (t) => {
    mockCentroContexto(t);
    configurarTransaccion(t);
    configurarCorreoFalso(t);

    const turno = crearTurno(fechaLunesFuturo(), '09:00');
    t.mock.method(Turno, 'findOne', async () => turno);
    t.mock.method(TurnoRepository, 'buscarPorIdYCliente', async () => turno);
    t.mock.method(Usuario, 'findOne', async () => clienteFixture);
    t.mock.method(Servicio, 'findOne', async () => servicioFixture);
    t.mock.method(Profesional, 'findOne', async () => profesionalFixture);

    const response = await fetch(`${baseUrl}/api/turnos/${turno.id}`, {
        method: 'DELETE',
        headers: { authorization: `Bearer ${crearToken()}` }
    });
    const body = await response.json();

    assert.equal(response.status, 200);
    assert.equal(body.turno.estado, 'cancelado');
    assert.equal(body.notificacionEmail.success, true);
});
