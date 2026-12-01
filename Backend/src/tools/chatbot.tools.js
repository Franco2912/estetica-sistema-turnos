import {
    Centro,
    Profesional,
    Servicio,
    Usuario,
    sequelize
} from '../db/models/index.js';
import TurnoRepository from '../repositories/turno.repository.js';
import ServicioRepository from '../repositories/servicio.repository.js';
import DisponibilidadRepository from '../repositories/disponibilidad.repository.js';
import ProfesionalRepository from '../repositories/profesional.repository.js';
import { obtenerHorariosDisponiblesParaTurno } from '../services/turno-disponibilidad.service.js';
import { enviarCorreoConCalendarioLocal } from '../services/calendario.service.js';
import {
    cancelarTurnoDeCliente,
    listarTurnosDeCliente,
    reprogramarTurnoDeCliente
} from '../services/turnos-cliente.service.js';

const integerParameter = (description) => ({
    type: 'integer',
    description
});

export const chatbotTools = [
    {
        type: 'function',
        function: {
            name: 'consultarDatosDelCentro',
            description: 'Consulta los datos públicos reales del centro actual.',
            parameters: { type: 'object', properties: {} }
        }
    },
    {
        type: 'function',
        function: {
            name: 'consultarServicios',
            description: 'Consulta los servicios activos reales del centro, con precio y duración.',
            parameters: { type: 'object', properties: {} }
        }
    },
    {
        type: 'function',
        function: {
            name: 'consultarProfesionales',
            description: 'Consulta profesionales activos y los servicios que realizan.',
            parameters: { type: 'object', properties: {} }
        }
    },
    {
        type: 'function',
        function: {
            name: 'consultarDisponibilidadSemanal',
            description: 'Consulta los días y franjas semanales configurados para un profesional.',
            parameters: {
                type: 'object',
                properties: {
                    profesional_id: integerParameter('ID real del profesional')
                },
                required: ['profesional_id']
            }
        }
    },
    {
        type: 'function',
        function: {
            name: 'consultarHorariosDisponibles',
            description: 'Consulta los horarios de inicio concretos que se pueden reservar para un servicio, profesional y fecha.',
            parameters: {
                type: 'object',
                properties: {
                    servicio_id: integerParameter('ID real del servicio'),
                    profesional_id: integerParameter('ID real del profesional'),
                    fecha: {
                        type: 'string',
                        description: 'Fecha local del centro en formato YYYY-MM-DD'
                    }
                },
                required: ['servicio_id', 'profesional_id', 'fecha']
            }
        }
    },
    {
        type: 'function',
        function: {
            name: 'consultarTurnosDelCliente',
            description: 'Consulta exclusivamente los turnos del cliente autenticado.',
            parameters: { type: 'object', properties: {} }
        }
    },
    {
        type: 'function',
        function: {
            name: 'cancelarTurnoDelCliente',
            description: 'Cancela un turno futuro reservado perteneciente al cliente autenticado. Requiere que el cliente confirme explícitamente la cancelación.',
            parameters: {
                type: 'object',
                properties: {
                    turno_id: integerParameter('ID de un turno propio mostrado al cliente')
                },
                required: ['turno_id']
            }
        }
    },
    {
        type: 'function',
        function: {
            name: 'reprogramarTurnoDelCliente',
            description: 'Reprograma un turno futuro propio para un horario disponible. Requiere confirmación explícita de la nueva fecha y hora.',
            parameters: {
                type: 'object',
                properties: {
                    turno_id: integerParameter('ID de un turno propio mostrado al cliente'),
                    fecha_hora_inicio: {
                        type: 'string',
                        description: 'Inicio ISO 8601 exacto, con zona horaria'
                    }
                },
                required: ['turno_id', 'fecha_hora_inicio']
            }
        }
    }
];

const respuestaError = (error) => ({ success: false, error });

const confirmacionDeGestionValida = (contexto, tipo, turnoId) => {
    const mensaje = contexto?.mensajeActual?.trim() ?? '';
    const confirmacion = /^(s[ií]|confirmo|dale|ok|okay|de acuerdo)(?:[\s,.!]|$)/i
        .test(mensaje);
    const mensajePrevio = contexto?.mensajePrevio;
    const verbo = tipo === 'cancelar' ? /confirmas.{0,50}(cancelar|anular)/i : /confirmas.{0,50}reprogramar/i;

    return confirmacion &&
        mensajePrevio?.role === 'assistant' &&
        verbo.test(mensajePrevio.content) &&
        new RegExp(`(?:turno\\s*#?${turnoId}\\b|#${turnoId}\\b)`, 'i')
            .test(mensajePrevio.content);
};

const formatearTurnoCliente = (turno) => ({
    id: turno.id,
    estado: turno.estado,
    fecha_hora_inicio: turno.fecha_hora_inicio,
    fecha_hora_fin: turno.fecha_hora_fin,
    servicio: turno.servicio?.nombre,
    profesional: [turno.profesional?.nombre, turno.profesional?.apellido]
        .filter(Boolean)
        .join(' '),
    precio_historico: turno.precio_historico
});

export const resolverConsultaTurnosClienteChatbot = async (
    mensaje,
    centroId,
    usuario
) => {
    const texto = normalizarTexto(mensaje);
    if (/\b(cancelar|cancela|anular|reprogramar|reprograma|modificar|modifica|cambiar|mover)\b/.test(texto)) {
        return null;
    }
    if (!/\b(mis turnos|mis reservas|que turnos? (?:tengo|hay|estan)|turnos? (?:activos|reservados|vigentes)|estado de (mi|mis) (turno|reserva)|mi turno|mi reserva)\b/.test(texto)) {
        return null;
    }

    if (usuario?.rol !== 'CLIENTE' || !usuario.id) {
        return 'Para consultar reservas debes iniciar sesión con una cuenta de cliente.';
    }

    const turnosActivos = (await listarTurnosDeCliente(centroId, usuario.id))
        .filter((turno) =>
            turno.estado === 'reservado' &&
            new Date(turno.fecha_hora_inicio) > new Date()
        )
        .sort((a, b) =>
            new Date(a.fecha_hora_inicio) - new Date(b.fecha_hora_inicio)
        );
    if (turnosActivos.length === 0) {
        return 'No tienes turnos activos futuros en este centro.';
    }

    const formatoFecha = (fecha) => new Intl.DateTimeFormat('es-AR', {
        dateStyle: 'full',
        timeStyle: 'short',
        timeZone: 'America/Argentina/Buenos_Aires'
    }).format(new Date(fecha));

    return turnosActivos.map((turno) =>
        `Turno #${turno.id}: ${turno.estado}; ${turno.servicio?.nombre ?? 'servicio'} con ${[turno.profesional?.nombre, turno.profesional?.apellido].filter(Boolean).join(' ')}; ${formatoFecha(turno.fecha_hora_inicio)} (hora de Buenos Aires).`
    ).join('\n');
};

const normalizarId = (id) => {
    const numero = Number(id);
    return Number.isSafeInteger(numero) && numero > 0 ? numero : null;
};

const normalizarTexto = (texto) =>
    texto.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

const obtenerFechaConsulta = (mensaje) => {
    const texto = normalizarTexto(mensaje);
    const meses = {
        enero: 1,
        febrero: 2,
        marzo: 3,
        abril: 4,
        mayo: 5,
        junio: 6,
        julio: 7,
        agosto: 8,
        septiembre: 9,
        setiembre: 9,
        octubre: 10,
        noviembre: 11,
        diciembre: 12
    };
    const iso = texto.match(/\b(\d{4})-(\d{2})-(\d{2})\b/);
    const numerica = texto.match(/\b(\d{1,2})[/-](\d{1,2})(?:[/-](\d{4}))?\b/);
    const conMes = texto.match(
        /\b(\d{1,2})\s+de\s+(enero|febrero|marzo|abril|mayo|junio|julio|agosto|septiembre|setiembre|octubre|noviembre|diciembre)(?:\s+de\s+(\d{4}))?\b/
    );
    const weekday = texto.match(
        /\b(lunes|martes|miercoles|jueves|viernes|sabado|domingo)\b/
    )?.[1];
    const weekdays = [
        'domingo', 'lunes', 'martes', 'miercoles',
        'jueves', 'viernes', 'sabado'
    ];

    let year;
    let month;
    let day;
    let yearExplicit;
    if (iso) {
        [, year, month, day] = iso;
        yearExplicit = true;
    } else if (numerica) {
        [, day, month, year] = numerica;
        yearExplicit = Boolean(year);
        month = Number(month);
    } else if (conMes) {
        [, day, month] = conMes;
        year = conMes[3];
        yearExplicit = Boolean(year);
        month = meses[month];
    } else {
        if (weekday) {
            const hoy = new Date(`${fechaLocalArgentina()}T12:00:00Z`);
            const indiceHoy = hoy.getUTCDay();
            const indiceObjetivo = weekdays.indexOf(weekday);
            const proximaSemana = /\b(proxima semana|semana que viene|siguiente semana)\b/
                .test(texto);
            const diasHastaLunes =
                ((1 - indiceHoy + 7) % 7) || 7;
            const diasHastaFecha = proximaSemana
                ? diasHastaLunes + (indiceObjetivo === 0 ? 6 : indiceObjetivo - 1)
                : ((indiceObjetivo - indiceHoy + 7) % 7) || 7;
            return { fecha: fechaLocalArgentina(diasHastaFecha) };
        }
        return null;
    }

    day = Number(day);
    month = Number(month);
    year = year ? Number(year) : Number(new Intl.DateTimeFormat('en', {
        timeZone: 'America/Argentina/Buenos_Aires',
        year: 'numeric'
    }).format(new Date()));

    const candidate = new Date(Date.UTC(year, month - 1, day));
    if (
        month < 1 ||
        month > 12 ||
        day < 1 ||
        candidate.getUTCMonth() !== month - 1 ||
        candidate.getUTCDate() !== day
    ) {
        return null;
    }

    if (weekday && weekdays[candidate.getUTCDay()] !== weekday) {
        return { invalid: 'El día de la semana no coincide con la fecha indicada.' };
    }

    if (!yearExplicit) {
        const hoy = new Intl.DateTimeFormat('en-CA', {
            timeZone: 'America/Argentina/Buenos_Aires',
            year: 'numeric',
            month: '2-digit',
            day: '2-digit'
        }).format(new Date());
        if (candidate.toISOString().slice(0, 10) < hoy) {
            candidate.setUTCFullYear(candidate.getUTCFullYear() + 1);
        }
    }

    return { fecha: candidate.toISOString().slice(0, 10) };
};

const coincideComoNombre = (mensaje, nombre) => {
    const texto = ` ${normalizarTexto(mensaje).replace(/[^\p{L}\p{N}]+/gu, ' ')} `;
    const normalizado = normalizarTexto(nombre).replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
    return texto.includes(` ${normalizado} `);
};

export const resolverConsultaCatalogoChatbot = async ({
    mensaje,
    historial = [],
    centroId
}) => {
    const texto = normalizarTexto(mensaje);
    const consultaServicios =
        /\bservicios?\b/.test(texto) &&
        /\b(que|cuales|hay|disponibles?|ofrece|ofrecen|lista|listar|mostrar|ver|catalogo)\b/.test(texto);
    const consultaProfesionales =
        /\b(profesionales?|personal|esteticistas?)\b/.test(texto) &&
        /\b(disponibles?|informar|listar|lista|mostrar|ver|quienes|quien|realizan?|atienden?|tienen?|hay|ofrecen?)\b/.test(texto) &&
        !/\b(horarios?|horas?|agenda|disponibilidad)\b/.test(texto);

    if (!consultaServicios && !consultaProfesionales) {
        return null;
    }

    const [servicios, profesionales] = await Promise.all([
        ServicioRepository.obtenerTodosPorCentro(centroId),
        consultaProfesionales
            ? ProfesionalRepository.obtenerTodosPorCentro(centroId)
            : Promise.resolve([])
    ]);
    const serviciosActivos = servicios
        .filter((servicio) => servicio.activo)
        .sort((a, b) => a.id - b.id);

    if (consultaServicios) {
        if (serviciosActivos.length === 0) {
            return 'Este centro no tiene servicios activos para mostrar en este momento.';
        }

        const formatoPrecio = new Intl.NumberFormat('es-AR', {
            style: 'currency',
            currency: 'ARS'
        });
        return `Servicios disponibles:\n${serviciosActivos.map((servicio) =>
            `- ${servicio.nombre} (ID ${servicio.id}): ${formatoPrecio.format(Number(servicio.precio))}, ${servicio.duracion_minutos} minutos.`
        ).join('\n')}`;
    }

    const profesionalesActivos = profesionales
        .filter((profesional) => profesional.activo)
        .sort((a, b) => a.id - b.id);
    const textosContexto = [
        mensaje,
        ...historial.filter((item) => item.role === 'user').slice(-12).reverse()
            .map((item) => item.content)
            .filter((content) => typeof content === 'string')
    ];
    const servicioEnMensaje = serviciosActivos.find((item) =>
        coincideComoNombre(mensaje, item.nombre)
    );
    const consultaGeneralProfesionales =
        consultaProfesionales &&
        /\b(que|cuales|quienes|quien|todos|todas)\b/.test(texto) &&
        !servicioEnMensaje;
    const servicio = servicioEnMensaje ?? (consultaGeneralProfesionales
        ? null
        : textosContexto.slice(1)
        .map((content) => serviciosActivos.find((item) =>
            coincideComoNombre(content, item.nombre)
        ))
        .find(Boolean));
    const profesionalesDelServicio = servicio
        ? profesionalesActivos.filter((profesional) =>
            (profesional.servicios ?? []).some((item) =>
                Number(item.id) === Number(servicio.id) && item.activo !== false
            )
        )
        : profesionalesActivos;

    if (profesionalesDelServicio.length === 0) {
        return servicio
            ? `No hay profesionales activos asociados al servicio ${servicio.nombre}.`
            : 'Este centro no tiene profesionales activos para mostrar en este momento.';
    }

    const dias = {
        LUNES: 'lunes',
        MARTES: 'martes',
        MIERCOLES: 'miércoles',
        JUEVES: 'jueves',
        VIERNES: 'viernes',
        SABADO: 'sábado',
        DOMINGO: 'domingo'
    };
    const disponibilidades = await Promise.all(
        profesionalesDelServicio.map((profesional) =>
            DisponibilidadRepository.obtenerPorProfesional(centroId, profesional.id)
        )
    );
    const lista = profesionalesDelServicio.map((profesional, index) => {
        const nombre = [profesional.nombre, profesional.apellido].filter(Boolean).join(' ');
        const especialidad = profesional.especialidad
            ? `; especialidad: ${profesional.especialidad}`
            : '';
        const horarios = disponibilidades[index].map((item) =>
            `${dias[item.dia_semana] ?? item.dia_semana} de ${String(item.hora_inicio).slice(0, 5)} a ${String(item.hora_fin).slice(0, 5)}`
        );
        const disponibilidad = horarios.length > 0
            ? ` Horario habitual: ${horarios.join('; ')}.`
            : ' No tiene horarios semanales cargados.';
        const serviciosDelProfesional = servicio
            ? ''
            : `; servicios: ${(profesional.servicios ?? [])
                .filter((item) => item.activo !== false)
                .map((item) => item.nombre)
                .join(', ') || 'sin servicios activos asociados'}`;
        return `- ${nombre} (ID ${profesional.id})${especialidad}${serviciosDelProfesional}.${disponibilidad}`;
    });

    const encabezado = servicio
        ? `Profesionales activos para ${servicio.nombre}`
        : 'Profesionales activos';
    return `${encabezado}:\n${lista.join('\n')}\nLos horarios habituales no garantizan disponibilidad para una fecha concreta; puedo consultar horarios reservables si indicas el día.`;
};

const obtenerHoraLocal = (texto) => {
    const coincidencia = normalizarTexto(texto).match(
        /\b(?:a\s+las?\s*)?([01]?\d|2[0-3])[:.]([0-5]\d)\s*(a\.?\s*m\.?|p\.?\s*m\.?)?\b/
    );
    if (!coincidencia) {
        return null;
    }

    let hora = Number(coincidencia[1]);
    const minuto = Number(coincidencia[2]);
    if (coincidencia[3]) {
        if (hora < 1 || hora > 12) {
            return null;
        }
        hora = (hora % 12) + (coincidencia[3].startsWith('p') ? 12 : 0);
    }
    return `${String(hora).padStart(2, '0')}:${String(minuto).padStart(2, '0')}`;
};

const seleccionarHorarioOfrecido = (mensaje, historial) => {
    const ultimoMensaje = historial.at(-1);
    const horaSinTextoAdicional = /^(?:a\s+las?\s*)?(?:[01]?\d|2[0-3])[:.][0-5]\d(?:\s*(?:a\.?\s*m\.?|p\.?\s*m\.?))?$/i
        .test(mensaje.trim());
    if (
        ultimoMensaje?.role !== 'assistant' ||
        !/\b(disponibilidad real|horarios disponibles)\b/i.test(ultimoMensaje.content) ||
        (!horaSinTextoAdicional &&
            !/\b(quiero|quisiera|elijo|me interesa|prefiero|tomo|reservar|reserva|agendar)\b/i
                .test(mensaje))
    ) {
        return false;
    }

    const horaElegida = obtenerHoraLocal(mensaje);
    if (!horaElegida) {
        return false;
    }

    const horasOfrecidas = [...ultimoMensaje.content.matchAll(
        /\b([01]?\d|2[0-3]):([0-5]\d)\b/g
    )].map(([, hora, minuto]) =>
        `${String(Number(hora)).padStart(2, '0')}:${minuto}`
    );
    return horasOfrecidas.includes(horaElegida);
};

const obtenerContextoDeOferta = (historial) => {
    let indiceOferta = -1;
    for (let indice = historial.length - 1; indice >= 0; indice--) {
        const item = historial[indice];
        if (
            item.role === 'assistant' &&
            /\b(disponibilidad real|horarios disponibles)\b/i.test(item.content)
        ) {
            indiceOferta = indice;
            break;
        }
    }

    if (indiceOferta < 0) {
        return [];
    }

    const consulta = [...historial.slice(0, indiceOferta)]
        .reverse()
        .find((item) => item.role === 'user')?.content;
    const seleccion = historial
        .slice(indiceOferta + 1)
        .filter((item) => item.role === 'user')
        .at(-1)?.content;

    return [seleccion, consulta].filter(Boolean);
};

const esSolicitudConfirmacionReserva = (mensaje) => {
    const texto = normalizarTexto(mensaje);
    return /\bconfirmas\b.{0,80}\b(reserve|reservar|agende|agendar)\b/i.test(texto) ||
        /\bestas confirmado con esta reserva\b/i.test(texto);
};

const crearFechaHoraLocal = (fecha, hora) =>
    new Date(`${fecha}T${hora}:00-03:00`);

const formatoFechaHoraLocal = (fecha) =>
    new Intl.DateTimeFormat('es-AR', {
        dateStyle: 'full',
        timeStyle: 'short',
        timeZone: 'America/Argentina/Buenos_Aires'
    }).format(new Date(fecha));

const fechaLocalArgentina = (diasDesdeHoy = 0) => {
    const partes = new Intl.DateTimeFormat('en-CA', {
        timeZone: 'America/Argentina/Buenos_Aires',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit'
    }).formatToParts(new Date());
    const valores = Object.fromEntries(
        partes.filter((parte) => parte.type !== 'literal')
            .map(({ type, value }) => [type, value])
    );
    const fechaBase = new Date(Date.UTC(
        Number(valores.year),
        Number(valores.month) - 1,
        Number(valores.day) + diasDesdeHoy
    ));
    return fechaBase.toISOString().slice(0, 10);
};

const fechasDeLaProximaSemana = () => {
    const hoy = new Date(`${fechaLocalArgentina()}T12:00:00Z`);
    const diasHastaLunes = ((1 - hoy.getUTCDay() + 7) % 7) || 7;
    return Array.from({ length: 7 }, (_, indice) =>
        fechaLocalArgentina(diasHastaLunes + indice)
    );
};

const buscarProximosHorariosDelTurno = async (turno, centroId) => {
    const opciones = [];
    for (let offset = 0; offset < 14 && opciones.length < 8; offset++) {
        const fecha = fechaLocalArgentina(offset);
        const resultado = await ejecutarHerramienta(
            'consultarHorariosDisponibles',
            {
                servicio_id: turno.servicio_id,
                profesional_id: turno.profesional_id,
                fecha
            },
            centroId
        );

        if (!resultado.success) {
            return { error: resultado.error };
        }

        opciones.push(...resultado.data.horarios
            .slice(0, 8 - opciones.length)
            .map((horario) => ({
                fecha,
                inicio: horario.inicio
            })));
    }

    return { opciones };
};

const obtenerTurnoSeleccionado = (turnos, texto) => {
    const id = normalizarTexto(texto).match(/\bturno\s*#?(\d+)\b/)?.[1];
    if (id) {
        return turnos.find((turno) => Number(turno.id) === Number(id)) ?? null;
    }

    const futuros = turnos.filter(
        (turno) =>
            turno.estado === 'reservado' &&
            new Date(turno.fecha_hora_inicio) > new Date()
    );
    return futuros.length === 1 ? futuros[0] : null;
};

export const resolverGestionTurnosClienteChatbot = async ({
    mensaje,
    historial,
    centroId,
    usuario
}) => {
    const texto = normalizarTexto(mensaje).trim();
    const anterior = historial.at(-1);
    const confirmacion = /^(si|confirmo|dale|ok|okay|de acuerdo)(?:[\s,.!]|$)/i
        .test(texto);
    const confirmarCancelacion = confirmacion &&
        anterior?.role === 'assistant' &&
        /confirmas cancelar el turno #(\d+)/i.exec(anterior.content);
    const confirmarReprogramacion = confirmacion &&
        anterior?.role === 'assistant' &&
        /confirmas reprogramar el turno #(\d+) al (\d{4}-\d{2}-\d{2}) ([0-2]\d:[0-5]\d)/i
            .exec(anterior.content);
    const confirmacionGestionSinDatos = confirmacion &&
        anterior?.role === 'assistant' &&
        /\b(turno|reserva)\b/i.test(anterior.content) &&
        /\b(cancelar|anular|reprogramar|modificar|cambiar|mover)\b/i
            .test(anterior.content) &&
        !confirmarCancelacion &&
        !confirmarReprogramacion;

    const pideCancelar = /\b(cancelar|cancela|anular|anula)\b/.test(texto);
    const pideReprogramar = /\b(reprogramar|reprograma|modificar|modifica|cambiar|mover)\b/.test(texto);
    const esperaFechaNueva = anterior?.role === 'assistant' &&
        /(?:indica la nueva fecha y hora para reprogramar|pr[oó]ximas opciones disponibles|opciones disponibles para reprogramar)(?:.{0,180}?)turno #(\d+)|turno #(\d+)(?:.{0,220}?)(?:pr[oó]ximas opciones disponibles|opciones disponibles para reprogramar)/i
            .exec(anterior.content);
    const turnoPendienteId = esperaFechaNueva?.[1] ?? esperaFechaNueva?.[2];

    if (
        !confirmarCancelacion &&
        !confirmarReprogramacion &&
        !confirmacionGestionSinDatos &&
        !pideCancelar &&
        !pideReprogramar &&
        !esperaFechaNueva
    ) {
        return null;
    }

    if (usuario?.rol !== 'CLIENTE' || !usuario.id) {
        return 'Para cancelar o reprogramar un turno debes iniciar sesión con una cuenta de cliente.';
    }

    if (confirmacionGestionSinDatos) {
        return 'No pude validar de forma segura la confirmación anterior y no realicé cambios. Indicame nuevamente el número del turno y la acción que quieres realizar.';
    }

    const turnos = await listarTurnosDeCliente(centroId, usuario.id);

    if (confirmarCancelacion) {
        const turno = turnos.find(
            (item) => Number(item.id) === Number(confirmarCancelacion[1])
        );
        if (!turno) {
            return 'No encontré ese turno en tu cuenta; no se realizó ningún cambio.';
        }
        const resultado = await cancelarTurnoDeCliente(
            centroId,
            usuario.id,
            turno.id
        );
        return resultado.success
            ? `El turno #${turno.id} fue cancelado correctamente.`
            : `No pude cancelar el turno #${turno.id}: ${resultado.error}`;
    }

    if (confirmarReprogramacion) {
        const [, id, fecha, hora] = confirmarReprogramacion;
        const turno = turnos.find((item) => Number(item.id) === Number(id));
        if (!turno) {
            return 'No encontré ese turno en tu cuenta; no se realizó ningún cambio.';
        }
        const nuevoInicio = crearFechaHoraLocal(fecha, hora);
        const resultado = await reprogramarTurnoDeCliente(
            centroId,
            usuario.id,
            turno.id,
            nuevoInicio.toISOString()
        );
        return resultado.success
            ? `El turno #${turno.id} fue reprogramado correctamente para ${formatoFechaHoraLocal(resultado.turno.fecha_hora_inicio)}.`
            : `No pude reprogramar el turno #${turno.id}: ${resultado.error}`;
    }

    let turno;
    let fecha;
    let hora;
    if (turnoPendienteId && !pideReprogramar) {
        turno = turnos.find(
            (item) => Number(item.id) === Number(turnoPendienteId)
        );
        const fechaExtraida = obtenerFechaConsulta(mensaje);
        if (fechaExtraida?.invalid) {
            return `${fechaExtraida.invalid} Indícame la fecha y hora correctas.`;
        }
        fecha = fechaExtraida?.fecha;
        hora = obtenerHoraLocal(mensaje);
        const consultaOpciones = /\b(disponibilidad|disponible|horarios|horario|opciones)\b/
            .test(texto);
        if ((!fecha || !hora) && !consultaOpciones) {
            return 'Indícame la nueva fecha y hora exactas para el turno.';
        }
    } else {
        turno = obtenerTurnoSeleccionado(turnos, mensaje);
        if (!turno) {
            const elegibles = turnos.filter(
                (item) =>
                    item.estado === 'reservado' &&
                    new Date(item.fecha_hora_inicio) > new Date()
            );
            if (elegibles.length === 0) {
                return 'No tienes turnos futuros reservados que se puedan modificar.';
            }
            return `Tienes más de un turno futuro. Indícame cuál quieres modificar por su número de turno: ${elegibles.map((item) => `#${item.id} (${formatoFechaHoraLocal(item.fecha_hora_inicio)})`).join(', ')}.`;
        }
    }

    if (
        !turno ||
        turno.estado !== 'reservado' ||
        new Date(turno.fecha_hora_inicio) <= new Date()
    ) {
        return 'Ese turno no se puede modificar: solo se pueden cambiar turnos reservados que aún no comenzaron.';
    }

    if (
        turnoPendienteId &&
        !fecha &&
        /\b(disponibilidad|disponible|horarios|horario|opciones)\b/.test(texto)
    ) {
        const resultado = await buscarProximosHorariosDelTurno(turno, centroId);
        if (resultado.error) {
            return `No pude consultar horarios para el turno #${turno.id}: ${resultado.error}`;
        }
        if (resultado.opciones.length === 0) {
            return 'No encontré horarios disponibles para ese servicio y profesional durante los próximos 14 días. Puedes pedirme consultar otra fecha más adelante.';
        }

        const lista = resultado.opciones.map(({ fecha, inicio }) => {
            const fechaFormato = new Intl.DateTimeFormat('es-AR', {
                weekday: 'long',
                day: 'numeric',
                month: 'long',
                timeZone: 'America/Argentina/Buenos_Aires'
            }).format(new Date(`${fecha}T12:00:00-03:00`));
            const horaFormato = new Intl.DateTimeFormat('es-AR', {
                hour: '2-digit',
                minute: '2-digit',
                hour12: false,
                timeZone: 'America/Argentina/Buenos_Aires'
            }).format(new Date(inicio));
            return `- ${fechaFormato}, ${horaFormato}`;
        });

        return `Para el turno #${turno.id} (${turno.servicio?.nombre ?? 'servicio'} con ${[turno.profesional?.nombre, turno.profesional?.apellido].filter(Boolean).join(' ')}), estas son las próximas opciones disponibles (hora de Buenos Aires):\n${lista.join('\n')}\nDime cuál fecha y hora eliges.`;
    }

    if (pideCancelar) {
        return `Turno #${turno.id}: ${turno.servicio?.nombre ?? 'servicio'} con ${[turno.profesional?.nombre, turno.profesional?.apellido].filter(Boolean).join(' ')}, ${formatoFechaHoraLocal(turno.fecha_hora_inicio)}. ¿Confirmas cancelar el turno #${turno.id}?`;
    }

    if (!fecha || !hora) {
        return `Turno #${turno.id}: ${turno.servicio?.nombre ?? 'servicio'} con ${[turno.profesional?.nombre, turno.profesional?.apellido].filter(Boolean).join(' ')}, ${formatoFechaHoraLocal(turno.fecha_hora_inicio)}. Indica la nueva fecha y hora para reprogramar el turno #${turno.id}.`;
    }

    const nuevoInicio = crearFechaHoraLocal(fecha, hora);
    if (Number.isNaN(nuevoInicio.getTime()) || nuevoInicio <= new Date()) {
        return 'La fecha y hora nuevas deben ser futuras y válidas.';
    }

    const disponibilidad = await ejecutarHerramienta(
        'consultarHorariosDisponibles',
        {
            servicio_id: turno.servicio_id,
            profesional_id: turno.profesional_id,
            fecha
        },
        centroId
    );
    if (!disponibilidad.success) {
        return `No pude consultar la disponibilidad para el turno #${turno.id}: ${disponibilidad.error}`;
    }

    const horarioDisponible = disponibilidad.data.horarios.some(
        (opcion) =>
            new Date(opcion.inicio).getTime() === nuevoInicio.getTime()
    );
    if (!horarioDisponible) {
        const alternativas = disponibilidad.data.horarios.map(
            (opcion) => new Intl.DateTimeFormat('es-AR', {
                hour: '2-digit',
                minute: '2-digit',
                hour12: false,
                timeZone: 'America/Argentina/Buenos_Aires'
            }).format(new Date(opcion.inicio))
        );
        return alternativas.length
            ? `Ese horario no está disponible para el turno #${turno.id}. Opciones para esa fecha: ${alternativas.join(', ')} (hora de Buenos Aires). Elige una fecha y hora disponible.`
            : `No hay horarios disponibles para el turno #${turno.id} en esa fecha. Indícame otra fecha.`;
    }

    return `Hay disponibilidad para el turno #${turno.id} el ${fecha} a las ${hora} (hora de Buenos Aires). ¿Confirmas reprogramar el turno #${turno.id} al ${fecha} ${hora}?`;
};

export const resolverSolicitudTurnoNoReconocida = (mensaje, historial = []) => {
    const texto = normalizarTexto(mensaje);
    const mencionaTurno = /\b(turnos?|reservas?|reservar|agendar|cancelar|anular|reprogramar|modificar|mover)\b/
        .test(texto);
    const ultimoMensaje = historial.at(-1);
    const textoAnterior = ultimoMensaje?.role === 'assistant'
        ? normalizarTexto(ultimoMensaje.content)
        : '';
    const contextoTurno = ultimoMensaje?.role === 'assistant' &&
        (
            /\b(confirmas?|confirma)\b.{0,100}\b(cancelar|anular|reprogramar|modificar|turno|reserva)\b/
                .test(textoAnterior) ||
            /\b(proporcion\w*|indica|elige|dime)\b.{0,100}\b(fecha|hora|turno|reserva|opcion)\b/
                .test(textoAnterior) ||
            /\b(disponibilidad real|horarios disponibles|opciones disponibles|nueva fecha y hora)\b/
                .test(textoAnterior)
        );

    if (!mencionaTurno && !contextoTurno) {
        return null;
    }

    return 'No entendí con seguridad la solicitud sobre turnos y no realicé ningún cambio. Puedes pedir “mis turnos activos”, “modificar turno #ID para DD/MM/AAAA a las HH:MM” o “cancelar turno #ID”.';
};

export const resolverConsultaDisponibilidad = async (
    mensaje,
    centroId,
    historial = []
) => {
    const texto = normalizarTexto(mensaje);
    const buscaHorario = /\b(disponibilidad|disponible|horarios|horario|agenda)\b/
        .test(texto);
    const esperaFechaDeDisponibilidad = historial.slice(-4).some((item) =>
        item.role === 'assistant' &&
        /\b(horarios disponibles|horarios reservables|no hay horarios|fecha diferente|consultar disponibilidad|indicas el dia)\b/i
            .test(item.content)
    );
    if (!buscaHorario && !esperaFechaDeDisponibilidad) {
        return null;
    }

    const fechaConsulta = obtenerFechaConsulta(mensaje);
    if (fechaConsulta?.invalid) {
        return `No pude consultar la disponibilidad: ${fechaConsulta.invalid} Indícame la fecha correcta.`;
    }
    const semanaSiguiente = /\b(proxima semana|semana que viene|siguiente semana)\b/
        .test(texto);
    const hayDiaSemana = /\b(lunes|martes|miercoles|jueves|viernes|sabado|domingo)\b/
        .test(texto);
    const fechas = fechaConsulta?.fecha
        ? [fechaConsulta.fecha]
        : semanaSiguiente && !hayDiaSemana
            ? fechasDeLaProximaSemana()
            : null;
    if (!fechas) {
        return null;
    }

    const [servicios, profesionales] = await Promise.all([
        ServicioRepository.obtenerTodosPorCentro(centroId),
        ProfesionalRepository.obtenerTodosPorCentro(centroId)
    ]);
    const serviciosActivos = servicios
        .filter((servicio) => servicio.activo)
        .sort((a, b) => a.id - b.id);
    const profesionalesActivos = profesionales
        .filter((profesional) => profesional.activo)
        .sort((a, b) => a.id - b.id);
    const textosContexto = [
        mensaje,
        ...historial.filter((item) => item.role === 'user').slice(-12).reverse()
            .map((item) => item.content)
            .filter((content) => typeof content === 'string')
    ];
    const servicio = textosContexto
        .map((content) => serviciosActivos.find((item) =>
            coincideComoNombre(content, item.nombre)
        ))
        .find(Boolean);

    if (!servicio) {
        return '¿Para qué servicio quieres consultar horarios? Elige uno de los servicios disponibles para que pueda revisar su agenda.';
    }

    const profesionalesDelServicio = profesionalesActivos.filter((item) =>
        (item.servicios ?? []).some((servicioItem) =>
            Number(servicioItem.id) === Number(servicio.id) &&
            servicioItem.activo !== false
        )
    );
    const ordinal = texto.match(
        /\bprofesional\s*(\d+)\b|\b(primer|primera|primero|segundo|segunda|tercer|tercera|tercero)\s+profesional\b/
    );
    const ordinales = {
        primer: 0,
        primera: 0,
        primero: 0,
        segundo: 1,
        segunda: 1,
        tercer: 2,
        tercera: 2,
        tercero: 2
    };
    const indiceProfesional = ordinal
        ? ordinal[1]
            ? Number(ordinal[1]) - 1
            : ordinales[ordinal[2]]
        : null;
    const profesionalPorNombre = textosContexto
        .map((content) => profesionalesDelServicio.find((item) =>
            coincideComoNombre(content, `${item.nombre} ${item.apellido}`) ||
            coincideComoNombre(content, item.nombre)
        ))
        .find(Boolean);
    const profesional = indiceProfesional !== null
        ? profesionalesDelServicio[indiceProfesional] ?? null
        : profesionalPorNombre ??
            (profesionalesDelServicio.length === 1
                ? profesionalesDelServicio[0]
                : null);

    if (!profesional) {
        const nombres = profesionalesDelServicio.map((item) =>
            `${item.nombre} ${item.apellido} (ID ${item.id})`
        );
        return nombres.length > 0
            ? `Para ${servicio.nombre} puedes elegir entre: ${nombres.join(', ')}. ¿Con cuál quieres consultar?`
            : `No hay profesionales activos asociados a ${servicio.nombre}.`;
    }

    const resultados = await Promise.all(fechas.map((fecha) =>
        ejecutarHerramienta(
            'consultarHorariosDisponibles',
            {
                servicio_id: servicio.id,
                profesional_id: profesional.id,
                fecha
            },
            centroId
        )
    ));
    const profesionalNombre = `${profesional.nombre} ${profesional.apellido}`;
    const resultadoError = resultados.find((resultado) => !resultado.success);
    if (resultadoError) {
        return `No pude consultar los horarios para ${profesionalNombre} y ${servicio.nombre}: ${resultadoError.error}`;
    }

    const horarios = resultados.flatMap((resultado, indice) =>
        resultado.data.horarios.map((horario) => ({
            ...horario,
            fecha: fechas[indice]
        }))
    );
    const formatoFecha = (fecha) => new Intl.DateTimeFormat('es-AR', {
        weekday: 'long',
        day: 'numeric',
        month: 'long',
        timeZone: 'America/Argentina/Buenos_Aires'
    }).format(new Date(`${fecha}T12:00:00-03:00`));
    const formatoHora = (inicio) => new Intl.DateTimeFormat('es-AR', {
        hour: '2-digit',
        minute: '2-digit',
        hour12: false,
        timeZone: 'America/Argentina/Buenos_Aires'
    }).format(new Date(inicio));
    const horaSolicitada = obtenerHoraLocal(mensaje);
    const periodo = fechas.length > 1
        ? 'la próxima semana'
        : formatoFecha(fechas[0]);

    if (horaSolicitada) {
        const horarioSolicitado = horarios.find((horario) =>
            formatoHora(horario.inicio) === horaSolicitada
        );
        if (horarioSolicitado) {
            return `Sí, hay disponibilidad para ${servicio.nombre} con ${profesionalNombre} el ${formatoFecha(horarioSolicitado.fecha)} a las ${horaSolicitada} (hora de Buenos Aires). Si quieres reservar, confirma ese horario.`;
        }
        const alternativas = horarios.slice(0, 8).map((horario) =>
            `${formatoFecha(horario.fecha)}, ${formatoHora(horario.inicio)}`
        );
        return `No hay disponibilidad para ${servicio.nombre} con ${profesionalNombre} a las ${horaSolicitada} durante ${periodo}.${alternativas.length ? ` Opciones disponibles (hora de Buenos Aires): ${alternativas.join('; ')}.` : ''}`;
    }

    if (horarios.length === 0) {
        return `Consulté la agenda de ${profesionalNombre} para ${servicio.nombre} durante ${periodo}, pero no hay horarios disponibles para reservar.`;
    }

    const opciones = horarios.slice(0, 8).map((horario) =>
        `${formatoFecha(horario.fecha)}, ${formatoHora(horario.inicio)}`
    );
    return `Consulté la disponibilidad real de ${profesionalNombre} para ${servicio.nombre} durante ${periodo}. Opciones disponibles (hora de Buenos Aires): ${opciones.join('; ')}. Dime cuál eliges; antes de crear el turno te pediré confirmación.`;
};

const obtenerDetalleReserva = async (mensaje, centroId, historial = []) => {
    const fechaActual = obtenerFechaConsulta(mensaje);
    if (fechaActual?.invalid) {
        return { error: fechaActual.invalid };
    }
    const respuestaAnterior = historial.at(-1);
    const usarContexto = respuestaAnterior?.role === 'assistant' &&
        (/\b(disponibilidad real|horarios disponibles)\b/i
            .test(respuestaAnterior.content) ||
            esSolicitudConfirmacionReserva(respuestaAnterior.content));
    const textosContexto = [
        mensaje,
        ...(usarContexto
            ? historial.filter((item) => item.role === 'user')
                .slice(-12)
                .reverse()
                .map((item) => item.content)
                .filter((content) => typeof content === 'string')
            : [])
    ];
    const fechaConsulta = fechaActual?.fecha
        ? fechaActual
        : textosContexto.slice(1)
            .map((content) => obtenerFechaConsulta(content))
            .find((fecha) => fecha?.fecha || fecha?.invalid);
    if (!fechaConsulta) {
        return { error: 'Indícame la fecha exacta del turno.' };
    }
    if (fechaConsulta.invalid) {
        return { error: fechaConsulta.invalid };
    }

    const horaMencionada = normalizarTexto(mensaje).match(
        /\b(?:a\s+las?\s*)?([01]?\d|2[0-3])[:.]([0-5]\d)\s*(a\.?\s*m\.?|p\.?\s*m\.?)?\b/
    );
    if (!horaMencionada) {
        return { error: 'Indícame la hora exacta que quieres reservar.' };
    }

    let hora = Number(horaMencionada[1]);
    const minuto = Number(horaMencionada[2]);
    if (horaMencionada[3]) {
        const esPm = horaMencionada[3].startsWith('p');
        if (hora < 1 || hora > 12) {
            return { error: 'La hora indicada no es válida.' };
        }
        hora = (hora % 12) + (esPm ? 12 : 0);
    }

    const fechaHoraLocal =
        `${fechaConsulta.fecha}T${String(hora).padStart(2, '0')}:` +
        `${String(minuto).padStart(2, '0')}:00-03:00`;
    const inicio = new Date(fechaHoraLocal);
    if (Number.isNaN(inicio.getTime()) || inicio <= new Date()) {
        return { error: 'La fecha y hora solicitadas ya pasaron o no son válidas.' };
    }

    const [servicios, profesionales] = await Promise.all([
        ServicioRepository.obtenerTodosPorCentro(centroId),
        ProfesionalRepository.obtenerTodosPorCentro(centroId)
    ]);
    const serviciosActivos = servicios.filter((item) => item.activo);
    const servicio = textosContexto
        .map((content) => serviciosActivos.find((item) =>
            coincideComoNombre(content, item.nombre)
        ))
        .find(Boolean);
    const profesionalesActivos = profesionales.filter(
        (item) => item.activo
    );
    const profesionalesDelServicio = servicio
        ? profesionalesActivos.filter((item) =>
            (item.servicios ?? []).some((servicioItem) =>
                Number(servicioItem.id) === Number(servicio.id) &&
                servicioItem.activo !== false
            )
        )
        : [];
    const ordinal = normalizarTexto(textosContexto.join(' ')).match(
        /\bprofesional\s*(\d+)\b|\b(primer|primera|primero|segundo|segunda|tercer|tercera|tercero)\s+profesional\b/
    );
    const ordinales = {
        primer: 0,
        primera: 0,
        primero: 0,
        segundo: 1,
        segunda: 1,
        tercer: 2,
        tercera: 2,
        tercero: 2
    };
    const indiceProfesional = ordinal
        ? ordinal[1]
            ? Number(ordinal[1]) - 1
            : ordinales[ordinal[2]]
        : null;
    const profesionalPorNombre = textosContexto
        .map((content) => profesionalesDelServicio.find((item) =>
            coincideComoNombre(content, `${item.nombre} ${item.apellido}`) ||
            coincideComoNombre(content, item.nombre)
        ))
        .find(Boolean);
    const profesional = indiceProfesional !== null
        ? profesionalesDelServicio[indiceProfesional] ?? null
        : profesionalPorNombre ??
            (profesionalesDelServicio.length === 1
                ? profesionalesDelServicio[0]
                : null);

    if (!servicio || !profesional) {
        const faltan = [
            !servicio && 'nombre del servicio',
            !profesional && 'nombre del profesional'
        ].filter(Boolean);
        return {
            error: `No pude identificar ${faltan.join(' y ')} en los datos activos de este centro.`
        };
    }

    return {
        servicio,
        profesional,
        fecha: fechaConsulta.fecha,
        inicio
    };
};

const formatearHoraLocal = (fecha, opciones = {}) =>
    new Intl.DateTimeFormat('es-AR', {
        hour: '2-digit',
        minute: '2-digit',
        hour12: false,
        timeZone: 'America/Argentina/Buenos_Aires',
        ...opciones
    }).format(new Date(fecha));

export const resolverSolicitudReservaChatbot = async ({
    mensaje,
    historial,
    centroId,
    usuario
}) => {
    const texto = normalizarTexto(mensaje);
    if (/^(no|no quiero|mejor no)\b/.test(texto.trim())) {
        return null;
    }
    const confirmacion = /^(si|confirmo|dale|ok|okay|de acuerdo)(?:[\s,.!]|$)/i
        .test(texto.trim());
    const solicitudDirecta =
        /\b(reservar|reserva|agendar|sacar un turno|pedir un turno)\b/.test(texto) ||
        /\bconfirmar\s+(?:mi\s+|el\s+)?(?:turno|reserva)\b/.test(texto);
    const seleccionHorario = seleccionarHorarioOfrecido(mensaje, historial);

    if (!confirmacion && !solicitudDirecta && !seleccionHorario) {
        return null;
    }

    if (usuario?.rol !== 'CLIENTE' || !usuario.id) {
        return 'La reserva de turnos desde el chat está disponible únicamente para clientes con sesión iniciada.';
    }

    let mensajeReserva = mensaje;
    if (confirmacion) {
        const ultimoMensaje = historial.at(-1);
        if (
            ultimoMensaje?.role !== 'assistant' ||
            !esSolicitudConfirmacionReserva(ultimoMensaje.content)
        ) {
            return 'No encuentro una solicitud de confirmación pendiente. Indícame nuevamente el turno que quieres reservar.';
        }

        const solicitudUsuario = [...historial]
            .reverse()
            .find((item) => item.role === 'user');
        if (!solicitudUsuario) {
            return 'No encuentro los datos del turno que quieres confirmar. Indícame nuevamente el servicio, profesional, fecha y hora.';
        }
        mensajeReserva = solicitudUsuario.content;
    } else if (seleccionHorario) {
        mensajeReserva = [
            mensaje,
            ...obtenerContextoDeOferta(historial)
        ].join(' ');
    }

    const detalle = await obtenerDetalleReserva(mensajeReserva, centroId, historial);
    if (detalle.error) {
        return `${detalle.error} Para reservar necesito servicio, profesional, fecha y hora.`;
    }

    const { servicio, profesional, fecha, inicio } = detalle;
    const fechaBonita = new Intl.DateTimeFormat('es-AR', {
        dateStyle: 'full',
        timeZone: 'America/Argentina/Buenos_Aires'
    }).format(new Date(`${fecha}T12:00:00-03:00`));

    if (!confirmacion) {
        const disponibilidad = await ejecutarHerramienta(
            'consultarHorariosDisponibles',
            {
                servicio_id: servicio.id,
                profesional_id: profesional.id,
                fecha
            },
            centroId
        );
        if (!disponibilidad.success) {
            return `No pude comprobar la agenda: ${disponibilidad.error}`;
        }

        const horarioValido = disponibilidad.data.horarios.some(
            (horario) =>
                new Date(horario.inicio).getTime() === inicio.getTime()
        );
        if (!horarioValido) {
            const horarios = disponibilidad.data.horarios.map(
                (horario) => formatearHoraLocal(horario.inicio)
            );
            return horarios.length > 0
                ? `Ese inicio no está disponible. Los horarios que puedo confirmar para ${profesional.nombre} ${profesional.apellido}, ${servicio.nombre}, el ${fechaBonita} son: ${horarios.join(', ')} (hora de Buenos Aires). Dime cuál eliges.`
                : `No hay horarios disponibles para ${profesional.nombre} ${profesional.apellido}, ${servicio.nombre}, el ${fechaBonita}.`;
        }

        return `Hay disponibilidad para ${servicio.nombre} con ${profesional.nombre} ${profesional.apellido} el ${fechaBonita} a las ${formatearHoraLocal(inicio)} (hora de Buenos Aires). ¿Confirmas que reserve ese turno?`;
    }

    const turnosDelCliente = await listarTurnosDeCliente(centroId, usuario.id);
    const turnoExistente = turnosDelCliente.find((turno) =>
        turno.estado === 'reservado' &&
        Number(turno.servicio_id) === Number(servicio.id) &&
        Number(turno.profesional_id) === Number(profesional.id) &&
        new Date(turno.fecha_hora_inicio).getTime() === inicio.getTime()
    );
    if (turnoExistente) {
        return `Ese turno ya figura reservado para ${servicio.nombre} con ${profesional.nombre} ${profesional.apellido}, el ${fechaBonita} a las ${formatearHoraLocal(inicio)}. No realicé una segunda reserva.`;
    }

    const resultado = await ejecutarHerramienta(
        'reservarTurno',
        {
            servicio_id: servicio.id,
            profesional_id: profesional.id,
            fecha_hora_inicio: inicio.toISOString()
        },
        centroId,
        usuario
    );

    if (!resultado.success) {
        const horarios = resultado.horarios_disponibles ?? [];
        const horariosTexto = horarios.length > 0
            ? ` Horarios actuales (Buenos Aires): ${horarios
                .map((horario) => formatearHoraLocal(horario.inicio))
                .join(', ')}.`
            : '';
        return `No pude reservar: ${resultado.error}${horariosTexto}`;
    }

    const avisoCorreo = resultado.notificacionEmail?.success === false
        ? ' El turno quedó reservado, pero no se pudo enviar el correo de confirmación.'
        : '';
    return `Turno reservado correctamente: ${servicio.nombre} con ${profesional.nombre} ${profesional.apellido}, el ${fechaBonita} a las ${formatearHoraLocal(inicio)} (hora de Buenos Aires).${avisoCorreo}`;
};

const reservarTurno = async (args, centroId, usuario) => {
    if (usuario?.rol !== 'CLIENTE' || !usuario.id) {
        return respuestaError('Solo un cliente autenticado puede reservar turnos desde el chatbot.');
    }

    const servicioId = normalizarId(args.servicio_id);
    const profesionalId = normalizarId(args.profesional_id);

    if (!servicioId || !profesionalId) {
        return respuestaError('El servicio y el profesional deben tener IDs válidos.');
    }

    const fechaRegex = /^(\d{4}-\d{2}-\d{2})T\d{2}:\d{2}(?::\d{2}(?:\.\d{1,3})?)?(?:Z|[+-](?:0\d|1\d|2[0-3]):[0-5]\d)$/;
    const partesFecha = typeof args.fecha_hora_inicio === 'string'
        ? fechaRegex.exec(args.fecha_hora_inicio)
        : null;
    if (!partesFecha) {
        return respuestaError('Indica una fecha y hora ISO 8601 exactas con zona horaria.');
    }

    const inicio = new Date(args.fecha_hora_inicio);
    const fechaUTC = new Date(`${partesFecha[1]}T12:00:00Z`);
    if (
        Number.isNaN(inicio.getTime()) ||
        fechaUTC.toISOString().slice(0, 10) !== partesFecha[1] ||
        inicio <= new Date()
    ) {
        return respuestaError('La fecha solicitada no es válida o ya pasó.');
    }

    const cliente = await Usuario.findOne({
        where: {
            id: usuario.id,
            centro_id: centroId,
            rol: 'CLIENTE',
            activo: true
        },
        attributes: ['id', 'nombre', 'email']
    });

    if (!cliente) {
        return respuestaError('La cuenta de cliente no está activa en este centro.');
    }

    const fecha = new Intl.DateTimeFormat('en-CA', {
        timeZone: 'America/Argentina/Buenos_Aires',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit'
    }).format(inicio);
    const disponibilidad = await obtenerHorariosDisponiblesParaTurno({
        centroId,
        servicioId,
        profesionalId,
        fecha
    });

    if (disponibilidad.status !== 200) {
        return respuestaError(disponibilidad.error);
    }

    const horario = disponibilidad.data.horarios.find(
        (opcion) => new Date(opcion.inicio).getTime() === inicio.getTime()
    );

    if (!horario) {
        return {
            success: false,
            error: 'Ese horario no está disponible. Debes elegir uno de los horarios devueltos.',
            horarios_disponibles: disponibilidad.data.horarios
        };
    }

    const resultadoReserva = await sequelize.transaction(async (transaction) => {
        const profesionalBloqueado = await Profesional.findOne({
            where: {
                id: profesionalId,
                centro_id: centroId,
                activo: true
            },
            attributes: ['id', 'nombre', 'apellido'],
            transaction,
            lock: transaction.LOCK.UPDATE
        });

        if (!profesionalBloqueado) {
            return { error: 'El profesional ya no está disponible.' };
        }

        const servicioActual = await Servicio.findOne({
            where: {
                id: servicioId,
                centro_id: centroId,
                activo: true
            },
            transaction
        });

        if (!servicioActual) {
            return { error: 'El servicio ya no está disponible.' };
        }

        const horariosActualizados = await obtenerHorariosDisponiblesParaTurno({
            centroId,
            servicioId,
            profesionalId,
            fecha,
            transaction
        });

        const horarioActualizado = horariosActualizados.status === 200
            ? horariosActualizados.data.horarios.find(
                (opcion) => new Date(opcion.inicio).getTime() === inicio.getTime()
            )
            : null;

        if (!horarioActualizado) {
            return {
                error: 'El horario dejó de estar disponible. Consulta nuevamente los horarios.'
            };
        }

        const fechaFin = new Date(horarioActualizado.fin);
        const turnoSuperpuesto = await TurnoRepository.buscarTurnoSuperpuesto(
            centroId,
            profesionalId,
            inicio,
            fechaFin,
            disponibilidad.data.tiempo_entre_turnos,
            transaction
        );

        if (turnoSuperpuesto) {
            return {
                error: 'El horario acaba de ser reservado. Consulta nuevamente los horarios.'
            };
        }

        const nuevoTurno = await TurnoRepository.crear({
            centro_id: centroId,
            cliente_id: cliente.id,
            servicio_id: servicioActual.id,
            profesional_id: profesionalBloqueado.id,
            fecha_hora_inicio: inicio,
            fecha_hora_fin: fechaFin,
            precio_historico: servicioActual.precio,
            estado: 'reservado'
        }, transaction);

        return {
            turno: nuevoTurno,
            servicio: servicioActual,
            profesional: profesionalBloqueado
        };
    });

    if (resultadoReserva.error) {
        return respuestaError(resultadoReserva.error);
    }

    const notificacionEmail = await enviarCorreoConCalendarioLocal(
        resultadoReserva.turno,
        resultadoReserva.servicio,
        resultadoReserva.profesional,
        cliente.email
    );

    return {
        success: true,
        message: 'Turno reservado con éxito.',
        data: resultadoReserva.turno,
        notificacionEmail
    };
};

export async function ejecutarHerramienta(
    nombreFuncion,
    args = {},
    centroId,
    usuario,
    contexto = {}
) {
    try {
        switch (nombreFuncion) {
            case 'consultarDatosDelCentro': {
                const centro = await Centro.findOne({
                    where: { id: centroId, activo: true },
                    attributes: ['nombre', 'slug', 'direccion', 'telefono', 'email', 'banner_url']
                });
                return centro
                    ? { success: true, data: centro.get({ plain: true }) }
                    : respuestaError('No se encontraron datos públicos del centro.');
            }

            case 'consultarServicios': {
                const servicios = await ServicioRepository.obtenerTodosPorCentro(centroId);
                return {
                    success: true,
                    data: servicios
                        .filter((servicio) => servicio.activo)
                        .map(({ id, nombre, descripcion, precio, duracion_minutos }) => ({
                            id,
                            nombre,
                            descripcion,
                            precio,
                            duracion_minutos
                        }))
                };
            }

            case 'consultarProfesionales': {
                const profesionales = await ProfesionalRepository.obtenerTodosPorCentro(centroId);
                return {
                    success: true,
                    data: profesionales
                        .filter((profesional) => profesional.activo)
                        .map((profesional) => ({
                            id: profesional.id,
                            nombre: profesional.nombre,
                            apellido: profesional.apellido,
                            especialidad: profesional.especialidad,
                            servicios: (profesional.servicios ?? [])
                                .filter((servicio) => servicio.activo)
                                .map(({ id, nombre }) => ({ id, nombre }))
                        }))
                };
            }

            case 'consultarDisponibilidadSemanal': {
                const profesionalId = normalizarId(args.profesional_id);
                if (!profesionalId) {
                    return respuestaError('El ID del profesional no es válido.');
                }

                const profesional = await Profesional.findOne({
                    where: {
                        id: profesionalId,
                        centro_id: centroId,
                        activo: true
                    },
                    attributes: ['id', 'nombre', 'apellido']
                });
                if (!profesional) {
                    return respuestaError('Profesional no encontrado o inactivo en este centro.');
                }

                const disponibilidad = await DisponibilidadRepository.obtenerPorProfesional(
                    centroId,
                    profesionalId
                );
                return {
                    success: true,
                    data: disponibilidad.map(({ dia_semana, hora_inicio, hora_fin }) => ({
                        dia_semana,
                        hora_inicio,
                        hora_fin
                    }))
                };
            }

            case 'consultarHorariosDisponibles': {
                const resultado = await obtenerHorariosDisponiblesParaTurno({
                    centroId,
                    servicioId: args.servicio_id,
                    profesionalId: args.profesional_id,
                    fecha: args.fecha
                });
                return resultado.status === 200
                    ? { success: true, data: resultado.data }
                    : respuestaError(resultado.error);
            }

            case 'consultarTurnosDelCliente': {
                if (usuario?.rol !== 'CLIENTE' || !usuario.id) {
                    return respuestaError('Esta consulta está disponible solo para el cliente autenticado.');
                }
                const turnos = await listarTurnosDeCliente(
                    centroId,
                    usuario.id
                );
                return {
                    success: true,
                    data: turnos.map(formatearTurnoCliente)
                };
            }

            case 'cancelarTurnoDelCliente': {
                if (usuario?.rol !== 'CLIENTE' || !usuario.id) {
                    return respuestaError('Solo un cliente autenticado puede cancelar sus turnos.');
                }
                const turnoId = normalizarId(args.turno_id);
                if (!turnoId) {
                    return respuestaError('El ID del turno no es válido.');
                }
                if (!confirmacionDeGestionValida(contexto, 'cancelar', turnoId)) {
                    return respuestaError('Antes de cancelar, muestra el turno y solicita confirmación explícita al cliente.');
                }
                const resultado = await cancelarTurnoDeCliente(
                    centroId,
                    usuario.id,
                    turnoId
                );
                return resultado.success
                    ? {
                        success: true,
                        message: 'Turno cancelado con éxito.',
                        data: formatearTurnoCliente(resultado.turno),
                        notificacionEmail: resultado.notificacionEmail
                    }
                    : respuestaError(resultado.error);
            }

            case 'reprogramarTurnoDelCliente': {
                if (usuario?.rol !== 'CLIENTE' || !usuario.id) {
                    return respuestaError('Solo un cliente autenticado puede reprogramar sus turnos.');
                }
                const turnoId = normalizarId(args.turno_id);
                if (!turnoId) {
                    return respuestaError('El ID del turno no es válido.');
                }
                if (!confirmacionDeGestionValida(contexto, 'reprogramar', turnoId)) {
                    return respuestaError('Antes de reprogramar, muestra el turno y la nueva fecha y solicita confirmación explícita al cliente.');
                }
                const resultado = await reprogramarTurnoDeCliente(
                    centroId,
                    usuario.id,
                    turnoId,
                    args.fecha_hora_inicio
                );
                return resultado.success
                    ? {
                        success: true,
                        message: 'Turno reprogramado con éxito.',
                        data: formatearTurnoCliente(resultado.turno),
                        notificacionEmail: resultado.notificacionEmail
                    }
                    : {
                        ...respuestaError(resultado.error),
                        horarios_disponibles: resultado.horariosDisponibles
                    };
            }

            case 'reservarTurno':
                return await reservarTurno(args, centroId, usuario);

            default:
                return respuestaError(`Herramienta ${nombreFuncion} no reconocida.`);
        }
    } catch (error) {
        console.error(`[Chatbot] Falló la herramienta ${nombreFuncion}:`, error);
        return respuestaError('No se pudo completar la consulta. Inténtalo nuevamente.');
    }
}
