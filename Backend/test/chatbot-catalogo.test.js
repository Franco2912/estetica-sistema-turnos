import assert from 'node:assert/strict';
import test from 'node:test';
import { Centro, Profesional, Servicio, Usuario } from '../src/db/models/index.js';
import DisponibilidadRepository from '../src/repositories/disponibilidad.repository.js';
import ProfesionalRepository from '../src/repositories/profesional.repository.js';
import ServicioRepository from '../src/repositories/servicio.repository.js';
import TurnoRepository from '../src/repositories/turno.repository.js';
import {
    resolverConsultaCatalogoChatbot,
    resolverConsultaDisponibilidad,
    resolverSolicitudReservaChatbot
} from '../src/tools/chatbot.tools.js';

const servicioFixture = {
    id: 8,
    nombre: 'Depilación Íntima',
    activo: true,
    precio: 95000,
    duracion_minutos: 60
};

const servicioMasajeFixture = {
    id: 1,
    nombre: 'Masaje Feliz',
    activo: true,
    precio: 55000,
    duracion_minutos: 60
};

const profesionalFixture = {
    id: 3,
    nombre: 'Carla',
    apellido: 'Giménez',
    especialidad: 'Estética integral',
    activo: true,
    servicios: [{ id: servicioFixture.id, nombre: servicioFixture.nombre, activo: true }]
};

const configureCatalog = (t, {
    servicios = [servicioFixture],
    profesionales = [profesionalFixture]
} = {}) => {
    t.mock.method(ServicioRepository, 'obtenerTodosPorCentro', async () => servicios);
    t.mock.method(ProfesionalRepository, 'obtenerTodosPorCentro', async () => profesionales);
};

const configureAvailability = (t, {
    horaInicio = '09:00:00',
    horaFin = '11:00:00',
    tiempoEntreTurnos = 0
} = {}) => {
    configureCatalog(t);
    t.mock.method(Servicio, 'findOne', async () => ({
        id: servicioFixture.id,
        duracion_minutos: 60
    }));
    t.mock.method(Profesional, 'findOne', async () => ({
        id: profesionalFixture.id
    }));
    t.mock.method(Centro, 'findByPk', async () => ({
        tiempo_entre_turnos: tiempoEntreTurnos
    }));
    t.mock.method(DisponibilidadRepository, 'obtenerPorProfesionalYDia', async () => [{
        hora_inicio: horaInicio,
        hora_fin: horaFin
    }]);
    t.mock.method(TurnoRepository, 'obtenerTurnosPorProfesionalYFecha', async () => []);
};

test('responde servicios desde el catálogo real sin usar el modelo', async (t) => {
    configureCatalog(t);

    const respuesta = await resolverConsultaCatalogoChatbot({
        mensaje: '¿Qué servicios hay disponibles?',
        centroId: 2
    });

    assert.match(respuesta, /Depilación Íntima/);
    assert.match(respuesta, /ID 8/);
    assert.match(respuesta, /60 minutos/);
});

test('muestra el nombre real de profesionales asociados al servicio elegido', async (t) => {
    configureCatalog(t);
    t.mock.method(DisponibilidadRepository, 'obtenerPorProfesional', async () => [{
        dia_semana: 'LUNES',
        hora_inicio: '10:00:00',
        hora_fin: '17:00:00'
    }]);

    const respuesta = await resolverConsultaCatalogoChatbot({
        mensaje: 'Informar sobre profesionales disponibles',
        historial: [{
            role: 'user',
            content: 'Quiero Depilación Íntima'
        }],
        centroId: 2
    });

    assert.match(respuesta, /Carla Giménez/);
    assert.match(respuesta, /lunes de 10:00 a 17:00/);
    assert.doesNotMatch(respuesta, /Profesional 1/);
});

test('responde “qué profesionales tienen” con todos los servicios reales, sin inferir uno', async (t) => {
    const servicios = [servicioMasajeFixture, servicioFixture];
    configureCatalog(t, {
        servicios,
        profesionales: [
            {
                ...profesionalFixture,
                servicios: servicios.map(({ id, nombre }) => ({ id, nombre, activo: true }))
            },
            {
                id: 2,
                nombre: 'Lucas',
                apellido: 'Pipe',
                activo: true,
                servicios: servicios.map(({ id, nombre }) => ({ id, nombre, activo: true }))
            }
        ]
    });
    t.mock.method(DisponibilidadRepository, 'obtenerPorProfesional', async () => []);

    const respuesta = await resolverConsultaCatalogoChatbot({
        mensaje: '¿Qué profesionales tienen?',
        historial: [
            {
                role: 'user',
                content: 'Quiero reservar Depilación Íntima con Lucas Pipe'
            },
            {
                role: 'assistant',
                content: 'Servicios disponibles: Masaje Feliz y Depilación Íntima.'
            }
        ],
        centroId: 2
    });

    assert.match(respuesta, /^Profesionales activos:/);
    assert.doesNotMatch(respuesta, /Profesionales activos para Masaje Feliz/);
    assert.match(respuesta, /Lucas Pipe \(ID 2\); servicios: Masaje Feliz, Depilación Íntima/);
    assert.doesNotMatch(respuesta, /¿Con cuál profesional te gustaría reservar/);
});

test('pide el servicio antes de resolver una fecha si el usuario aún no lo eligió', async (t) => {
    configureCatalog(t);

    const respuesta = await resolverConsultaDisponibilidad(
        'Próximo lunes',
        2,
        [{
            role: 'assistant',
            content: 'Puedo consultar horarios reservables si indicas el día.'
        }]
    );

    assert.match(respuesta, /¿Para qué servicio/);
});

test('resuelve profesional ordinal y disponibilidad para la próxima semana', async (t) => {
    configureAvailability(t);

    const respuesta = await resolverConsultaDisponibilidad(
        'Busca horarios disponibles para el primer profesional para la próxima semana',
        2,
        [{
            role: 'user',
            content: 'Quiero Depilación Íntima'
        }]
    );

    assert.match(respuesta, /Carla Giménez/);
    assert.match(respuesta, /próxima semana/);
    assert.match(respuesta, /10:00/);
    assert.doesNotMatch(respuesta, /lunes 10:00.*no tiene horarios/i);
});

test('resuelve el próximo lunes indicado como respuesta a una pregunta de disponibilidad', async (t) => {
    configureAvailability(t);

    const respuesta = await resolverConsultaDisponibilidad(
        'Para el lunes a las 10:00 con el profesional 1',
        2,
        [
            { role: 'user', content: 'Quiero Depilación Íntima' },
            { role: 'assistant', content: 'No hay horarios disponibles hoy. Indícame una fecha diferente.' }
        ]
    );

    assert.match(respuesta, /hay disponibilidad/i);
    assert.match(respuesta, /Carla Giménez/);
    assert.match(respuesta, /10:00/);
});

const fechaDelProximoDia = (diaObjetivo, nombreDia) => {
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
    const diasHastaFecha = ((diaObjetivo - hoy.getUTCDay() + 7) % 7) || 7;
    hoy.setUTCDate(hoy.getUTCDate() + diasHastaFecha);
    const meses = [
        'enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio',
        'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'
    ];
    return `${nombreDia} ${hoy.getUTCDate()} de ${meses[hoy.getUTCMonth()]} de ${hoy.getUTCFullYear()}`;
};

test('reserva con servicio y fecha del contexto y solicita confirmación explícita', async (t) => {
    configureAvailability(t);
    const fecha = fechaDelProximoDia(1, 'lunes');
    const historial = [
        { role: 'user', content: `Quiero ${servicioFixture.nombre}` },
        { role: 'user', content: fecha },
        {
            role: 'assistant',
            content: `Consulté la disponibilidad real de Carla Giménez para ${servicioFixture.nombre} el ${fecha}. Horarios disponibles: 09:00, 10:00.`
        }
    ];

    const respuesta = await resolverSolicitudReservaChatbot({
        mensaje: `Reservar ${servicioFixture.nombre} para las 9:00`,
        historial,
        centroId: 2,
        usuario: { id: 12, rol: 'CLIENTE' }
    });

    assert.match(respuesta, /hay disponibilidad/i);
    assert.match(respuesta, /Carla Giménez/);
    assert.match(respuesta, /¿Confirmas que reserve/);
});

test('interpreta una hora sola como selección de la última oferta de Telegram', async (t) => {
    configureAvailability(t, {
        horaInicio: '10:00:00',
        horaFin: '13:00:00',
        tiempoEntreTurnos: 10
    });
    const fecha = fechaDelProximoDia(2, 'martes');
    const historial = [
        { role: 'user', content: `Quiero ${servicioFixture.nombre}` },
        { role: 'user', content: `Profesionales para ${servicioFixture.nombre} disponibles` },
        { role: 'user', content: 'Consultar horarios disponibles para el próximo martes' },
        { role: 'assistant', content: 'Puedes elegir a Carla Giménez.' },
        { role: 'user', content: 'Carla Giménez' },
        {
            role: 'assistant',
            content: `Consulté la disponibilidad real de Carla Giménez para ${servicioFixture.nombre} durante ${fecha}. Opciones disponibles (hora de Buenos Aires): 10:00; 11:10; 12:20.`
        }
    ];

    const respuesta = await resolverSolicitudReservaChatbot({
        mensaje: '11:10',
        historial,
        centroId: 2,
        usuario: { id: 12, rol: 'CLIENTE' }
    });

    assert.match(respuesta, /hay disponibilidad/i);
    assert.match(respuesta, /Carla Giménez/);
    assert.match(respuesta, /11:10/);
    assert.match(respuesta, /¿Confirmas que reserve/);
});

test('“quiero confirmar turno” vuelve a validar y pide confirmación antes de reservar', async (t) => {
    configureAvailability(t, {
        horaInicio: '10:00:00',
        horaFin: '13:00:00',
        tiempoEntreTurnos: 10
    });
    const fecha = fechaDelProximoDia(2, 'martes');

    const respuesta = await resolverSolicitudReservaChatbot({
        mensaje: `Quiero confirmar turno para ${servicioFixture.nombre} con Carla Giménez para ${fecha} a las 11:10`,
        historial: [],
        centroId: 2,
        usuario: { id: 12, rol: 'CLIENTE' }
    });

    assert.match(respuesta, /hay disponibilidad/i);
    assert.match(respuesta, /¿Confirmas que reserve/);
});

test('al confirmar una reserva recupera la fecha elegida y llega a validar la cuenta', async (t) => {
    configureAvailability(t);
    t.mock.method(Usuario, 'findOne', async () => null);
    t.mock.method(TurnoRepository, 'obtenerTodosPorCliente', async () => []);
    const fecha = fechaDelProximoDia(1, 'lunes');
    const historial = [
        { role: 'user', content: `Quiero ${servicioFixture.nombre}` },
        { role: 'user', content: fecha },
        {
            role: 'assistant',
            content: `Consulté la disponibilidad real de Carla Giménez para ${servicioFixture.nombre} el ${fecha}. Horarios disponibles: 09:00, 10:00.`
        },
        {
            role: 'user',
            content: `Reservar ${servicioFixture.nombre} para las 9:00`
        },
        {
            role: 'assistant',
            content: `Hay disponibilidad para ${servicioFixture.nombre} con Carla Giménez el ${fecha} a las 09:00. ¿Confirmas que reserve ese turno?`
        }
    ];

    const respuesta = await resolverSolicitudReservaChatbot({
        mensaje: 'Sí, confirmo esta reserva',
        historial,
        centroId: 2,
        usuario: { id: 12, rol: 'CLIENTE' }
    });

    assert.match(respuesta, /La cuenta de cliente no está activa/);
    assert.doesNotMatch(respuesta, /Indícame la fecha exacta/);
});

test('recupera confirmaciones previas de IA y evita duplicar un turno ya reservado', async (t) => {
    configureAvailability(t);
    const fecha = fechaDelProximoDia(2, 'martes');
    const partesFecha = fecha.match(/martes (\d+) de ([a-záéíóú]+) de (\d{4})/i);
    const meses = {
        enero: '01',
        febrero: '02',
        marzo: '03',
        abril: '04',
        mayo: '05',
        junio: '06',
        julio: '07',
        agosto: '08',
        septiembre: '09',
        octubre: '10',
        noviembre: '11',
        diciembre: '12'
    };
    const fechaIso = `${partesFecha[3]}-${meses[partesFecha[2]]}-${String(partesFecha[1]).padStart(2, '0')}`;
    t.mock.method(TurnoRepository, 'obtenerTodosPorCliente', async () => [{
        estado: 'reservado',
        servicio_id: servicioFixture.id,
        profesional_id: profesionalFixture.id,
        fecha_hora_inicio: new Date(`${fechaIso}T11:10:00-03:00`)
    }]);

    const respuesta = await resolverSolicitudReservaChatbot({
        mensaje: 'Si, confirmo esta reserva',
        historial: [
            {
                role: 'user',
                content: `Quiero confirmar turno para ${servicioFixture.nombre} con Carla Giménez para ${fecha} a las 11:10`
            },
            {
                role: 'assistant',
                content: `El turno para ${servicioFixture.nombre} está programado. ¿Estás confirmado con esta reserva?`
            }
        ],
        centroId: 2,
        usuario: { id: 12, rol: 'CLIENTE' }
    });

    assert.match(respuesta, /ya figura reservado/);
    assert.match(respuesta, /No realicé una segunda reserva/);
});
