import assert from 'node:assert/strict';
import test from 'node:test';
import { Centro, Profesional, Servicio } from '../src/db/models/index.js';
import DisponibilidadRepository from '../src/repositories/disponibilidad.repository.js';
import TurnoRepository from '../src/repositories/turno.repository.js';
import {
    resolverConsultaTurnosClienteChatbot,
    resolverGestionTurnosClienteChatbot,
    resolverSolicitudTurnoNoReconocida
} from '../src/tools/chatbot.tools.js';

const centroId = 2;
const usuario = { id: 12, rol: 'CLIENTE' };

const turnoFixture = (overrides = {}) => ({
    id: 41,
    estado: 'reservado',
    fecha_hora_inicio: new Date(Date.now() + 24 * 60 * 60 * 1000),
    fecha_hora_fin: new Date(Date.now() + 25 * 60 * 60 * 1000),
    servicio_id: 8,
    profesional_id: 3,
    servicio: { nombre: 'Masaje Feliz' },
    profesional: { nombre: 'Lucas', apellido: 'Pipe' },
    ...overrides
});

const fechaDelProximoLunes = () => {
    const valores = Object.fromEntries(
        new Intl.DateTimeFormat('en-CA', {
            timeZone: 'America/Argentina/Buenos_Aires',
            year: 'numeric',
            month: '2-digit',
            day: '2-digit'
        }).formatToParts(new Date())
            .filter((parte) => parte.type !== 'literal')
            .map(({ type, value }) => [type, value])
    );
    const hoy = new Date(Date.UTC(
        Number(valores.year),
        Number(valores.month) - 1,
        Number(valores.day)
    ));
    const diasHastaLunes = ((1 - hoy.getUTCDay() + 7) % 7) || 7;
    hoy.setUTCDate(hoy.getUTCDate() + diasHastaLunes);
    return `lunes ${hoy.getUTCDate()} de ${[
        'enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio',
        'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'
    ][hoy.getUTCMonth()]} de ${hoy.getUTCFullYear()}`;
};

test('“qué turno tengo” y “mis turnos” listan reservas futuras con hora de Buenos Aires', async (t) => {
    const turnoActivo = turnoFixture();
    const turnoCancelado = turnoFixture({ id: 42, estado: 'cancelado' });
    const turnoPasado = turnoFixture({
        id: 43,
        fecha_hora_inicio: new Date(Date.now() - 60 * 60 * 1000)
    });
    t.mock.method(TurnoRepository, 'obtenerTodosPorCliente', async () => [
        turnoCancelado,
        turnoPasado,
        turnoActivo
    ]);

    const respuestaSingular = await resolverConsultaTurnosClienteChatbot(
        '¿Qué turno tengo?',
        centroId,
        usuario
    );
    const respuestaPlural = await resolverConsultaTurnosClienteChatbot(
        'Mis turnos',
        centroId,
        usuario
    );
    const horaEsperada = new Intl.DateTimeFormat('es-AR', {
        dateStyle: 'full',
        timeStyle: 'short',
        timeZone: 'America/Argentina/Buenos_Aires'
    }).format(turnoActivo.fecha_hora_inicio);

    for (const respuesta of [respuestaSingular, respuestaPlural]) {
        assert.match(respuesta, /Turno #41: reservado/);
        assert.match(respuesta, /Masaje Feliz con Lucas Pipe/);
        assert.ok(respuesta.includes(horaEsperada));
        assert.doesNotMatch(respuesta, /Turno #42|Turno #43/);
    }
});

test('“modificar este turno” y “cancelar turno #id” piden confirmaciones deterministas', async (t) => {
    t.mock.method(TurnoRepository, 'obtenerTodosPorCliente', async () => [
        turnoFixture()
    ]);

    const modificar = await resolverGestionTurnosClienteChatbot({
        mensaje: 'Quiero modificar este turno',
        historial: [],
        centroId,
        usuario
    });
    const cancelar = await resolverGestionTurnosClienteChatbot({
        mensaje: 'Quiero cancelar turno #41',
        historial: [],
        centroId,
        usuario
    });

    assert.match(modificar, /Indica la nueva fecha y hora.*turno #41/);
    assert.match(cancelar, /¿Confirmas cancelar el turno #41/);
});

test('selecciona el turno solicitado por número aunque haya varias reservas activas', async (t) => {
    t.mock.method(TurnoRepository, 'obtenerTodosPorCliente', async () => [
        turnoFixture({ id: 28 }),
        turnoFixture({ id: 29, servicio: { nombre: 'Depilación Íntima' } })
    ]);

    const respuesta = await resolverGestionTurnosClienteChatbot({
        mensaje: 'Quiero modificar el turno 29',
        historial: [],
        centroId,
        usuario
    });

    assert.match(respuesta, /Turno #29: Depilación Íntima/);
    assert.match(respuesta, /reprogramar el turno #29/);
});

test('reprogramar una fecha indicada consulta disponibilidad y solicita confirmación exacta', async (t) => {
    t.mock.method(TurnoRepository, 'obtenerTodosPorCliente', async () => [
        turnoFixture()
    ]);
    t.mock.method(Servicio, 'findOne', async () => ({
        id: 8,
        duracion_minutos: 60
    }));
    t.mock.method(Profesional, 'findOne', async () => ({ id: 3 }));
    t.mock.method(Centro, 'findByPk', async () => ({ tiempo_entre_turnos: 0 }));
    t.mock.method(DisponibilidadRepository, 'obtenerPorProfesionalYDia', async () => [{
        hora_inicio: '10:00:00',
        hora_fin: '12:00:00'
    }]);
    t.mock.method(TurnoRepository, 'obtenerTurnosPorProfesionalYFecha', async () => []);

    const fecha = fechaDelProximoLunes();
    const respuesta = await resolverGestionTurnosClienteChatbot({
        mensaje: `${fecha} a las 10:00`,
        historial: [{
            role: 'assistant',
            content: 'Indica la nueva fecha y hora para reprogramar el turno #41.'
        }],
        centroId,
        usuario
    });

    assert.match(respuesta, /Hay disponibilidad para el turno #41/);
    assert.match(respuesta, /¿Confirmas reprogramar el turno #41 al \d{4}-\d{2}-\d{2} 10:00/);
});

test('rechaza una fecha cuyo día de semana no coincide antes de reprogramar', async (t) => {
    t.mock.method(TurnoRepository, 'obtenerTodosPorCliente', async () => [
        turnoFixture()
    ]);

    const respuesta = await resolverGestionTurnosClienteChatbot({
        mensaje: 'martes 5 de diciembre de 2026 a las 14:40',
        historial: [{
            role: 'assistant',
            content: 'Indica la nueva fecha y hora para reprogramar el turno #41.'
        }],
        centroId,
        usuario
    });

    assert.match(respuesta, /El día de la semana no coincide con la fecha indicada/);
    assert.match(respuesta, /fecha y hora correctas/);
});

test('no ejecuta una confirmación antigua de IA si no identifica el turno', async () => {
    const respuesta = await resolverGestionTurnosClienteChatbot({
        mensaje: 'Sí, confirmo',
        historial: [{
            role: 'assistant',
            content: '¿Confirmas reprogramar tu turno a martes a las 14:40?'
        }],
        centroId,
        usuario
    });

    assert.match(respuesta, /no realicé cambios/i);
    assert.match(respuesta, /número del turno/);
});

test('las solicitudes de turnos que no se pudieron interpretar no pasan a la IA', () => {
    const respuesta = resolverSolicitudTurnoNoReconocida(
        'martes a las 14:40',
        [{
            role: 'assistant',
            content: 'Indica la nueva fecha y hora para reprogramar el turno #41.'
        }]
    );

    assert.match(respuesta, /No entendí con seguridad/);
    assert.match(respuesta, /no realicé ningún cambio/);
    assert.equal(resolverSolicitudTurnoNoReconocida('Hola', []), null);
    assert.equal(
        resolverSolicitudTurnoNoReconocida('Gracias', [{
            role: 'assistant',
            content: 'Turno reservado correctamente para el próximo martes.'
        }]),
        null
    );
});
