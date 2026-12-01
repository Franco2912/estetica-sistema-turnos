import assert from 'node:assert/strict';
import test from 'node:test';
import { generarHorariosDisponibles } from '../src/services/turno-disponibilidad.service.js';

const fecha = (hora) => `2026-01-05T${hora}:00.000Z`;

// CT-HOR-01: permite reservar un turno que ocupa exactamente toda la franja.
test('genera un turno cuando el horario disponible tiene duración exacta', () => {
    const horarios = generarHorariosDisponibles(
        fecha('09:00'),
        fecha('10:00'),
        60,
        10,
        []
    );

    assert.deepEqual(horarios, [{
        inicio: fecha('09:00'),
        fin: fecha('10:00')
    }]);
});

// CT-HOR-02: genera horarios separados por el intervalo configurado.
test('respeta la duración y la separación entre turnos', () => {
    const horarios = generarHorariosDisponibles(
        fecha('09:00'),
        fecha('12:00'),
        60,
        10,
        []
    );

    assert.deepEqual(horarios, [
        { inicio: fecha('09:00'), fin: fecha('10:00') },
        { inicio: fecha('10:10'), fin: fecha('11:10') }
    ]);
});

// CT-HOR-03: excluye el intervalo de separación antes y después de una reserva.
test('deja la separación requerida alrededor de un turno reservado', () => {
    const horarios = generarHorariosDisponibles(
        fecha('09:00'),
        fecha('13:00'),
        60,
        10,
        [{ fecha_hora_inicio: fecha('10:00'), fecha_hora_fin: fecha('11:00') }]
    );

    assert.deepEqual(horarios, [
        { inicio: fecha('11:10'), fin: fecha('12:10') }
    ]);
});

// CT-HOR-04: ordena reservas desordenadas para calcular correctamente los huecos.
test('ordena las reservas antes de calcular los horarios libres', () => {
    const horarios = generarHorariosDisponibles(
        fecha('09:00'),
        fecha('14:00'),
        60,
        10,
        [
            { fecha_hora_inicio: fecha('10:00'), fecha_hora_fin: fecha('10:30') },
            { fecha_hora_inicio: fecha('09:00'), fecha_hora_fin: fecha('09:30') }
        ]
    );

    assert.deepEqual(horarios, [
        { inicio: fecha('10:40'), fin: fecha('11:40') },
        { inicio: fecha('11:50'), fin: fecha('12:50') },
        { inicio: fecha('13:00'), fin: fecha('14:00') }
    ]);
});

// CT-HOR-05: no ofrece turnos si la franja no alcanza la duración requerida.
test('no devuelve horarios cuando el bloque es menor que la duración del servicio', () => {
    const horarios = generarHorariosDisponibles(
        fecha('09:00'),
        fecha('09:59'),
        60,
        10,
        []
    );

    assert.deepEqual(horarios, []);
});
