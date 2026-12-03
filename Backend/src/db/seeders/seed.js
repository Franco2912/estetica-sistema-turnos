import bcrypt from 'bcrypt';
import { sequelize, Centro, Disponibilidad, Profesional, Servicio, Usuario } from '../models/index.js';
import { inicializarAsociaciones } from '../models/asociaciones.js';

const CENTROS = [
    {
        nombre: 'Salón Estética Bella Vista',
        slug: 'salon-estetica-bella-vista',
        direccion: 'Av. Rivadavia 1234, Buenos Aires',
        telefono: '+5491122334455',
        email: 'contacto@bellavista.com',
        banner_url: null,
        admin: {
            nombre: 'Admin Bella Vista',
            email: 'admin@bellavista.com'
        },
        servicios: [
            { nombre: 'Limpieza facial', descripcion: 'Limpieza profunda e hidratación facial.', precio: 18000, duracion_minutos: 60 },
            { nombre: 'Peeling suave', descripcion: 'Renovación facial con peeling superficial.', precio: 22000, duracion_minutos: 45 },
            { nombre: 'Hidratación facial', descripcion: 'Tratamiento hidratante para rostro y cuello.', precio: 16000, duracion_minutos: 45 },
            { nombre: 'Manicura semipermanente', descripcion: 'Manicura con esmaltado semipermanente.', precio: 14000, duracion_minutos: 60 },
            { nombre: 'Masaje relajante', descripcion: 'Masaje corporal relajante.', precio: 20000, duracion_minutos: 60 }
        ],
        profesionales: [
            {
                nombre: 'Lucía',
                apellido: 'Fernández',
                especialidad: 'Cosmetología',
                email: 'lucia.fernandez@bellavista.com',
                disponibilidades: [{ dia_semana: 'LUNES', hora_inicio: '09:00:00', hora_fin: '17:00:00' }]
            },
            {
                nombre: 'Camila',
                apellido: 'Rodríguez',
                especialidad: 'Estética integral',
                email: 'camila.rodriguez@bellavista.com',
                disponibilidades: [{ dia_semana: 'MARTES', hora_inicio: '10:00:00', hora_fin: '18:00:00' }]
            }
        ]
    },
    {
        nombre: 'Centro de Estética Aurora',
        slug: 'centro-estetica-aurora',
        direccion: 'Av. Santa Fe 2450, Buenos Aires',
        telefono: '+5491155667788',
        email: 'contacto@aurora.com',
        banner_url: null,
        admin: {
            nombre: 'Admin Aurora',
            email: 'admin@aurora.com'
        },
        servicios: [
            { nombre: 'Limpieza facial', descripcion: 'Limpieza profunda e hidratación facial.', precio: 19000, duracion_minutos: 60 },
            { nombre: 'Peeling suave', descripcion: 'Renovación facial con peeling superficial.', precio: 23000, duracion_minutos: 45 },
            { nombre: 'Hidratación facial', descripcion: 'Tratamiento hidratante para rostro y cuello.', precio: 17000, duracion_minutos: 45 },
            { nombre: 'Manicura semipermanente', descripcion: 'Manicura con esmaltado semipermanente.', precio: 15000, duracion_minutos: 60 },
            { nombre: 'Masaje relajante', descripcion: 'Masaje corporal relajante.', precio: 21000, duracion_minutos: 60 }
        ],
        profesionales: [
            {
                nombre: 'Mariana',
                apellido: 'López',
                especialidad: 'Cosmetología',
                email: 'mariana.lopez@aurora.com',
                disponibilidades: [{ dia_semana: 'LUNES', hora_inicio: '09:00:00', hora_fin: '17:00:00' }]
            },
            {
                nombre: 'Sofía',
                apellido: 'Martínez',
                especialidad: 'Estética integral',
                email: 'sofia.martinez@aurora.com',
                disponibilidades: [{ dia_semana: 'MARTES', hora_inicio: '10:00:00', hora_fin: '18:00:00' }]
            }
        ]
    }
];

const CLIENTES = [
    { nombre: 'Ana Pérez', email: 'ana.perez@example.com', centroSlug: 'salon-estetica-bella-vista' },
    { nombre: 'Bruno López', email: 'bruno.lopez@example.com', centroSlug: 'salon-estetica-bella-vista' },
    { nombre: 'Carla Gómez', email: 'carla.gomez@example.com', centroSlug: 'salon-estetica-bella-vista' },
    { nombre: 'Diego Fernández', email: 'diego.fernandez@example.com', centroSlug: 'centro-estetica-aurora' },
    { nombre: 'Elena Martínez', email: 'elena.martinez@example.com', centroSlug: 'centro-estetica-aurora' }
];

const ejecutarSeed = async () => {
    try {
        inicializarAsociaciones();
        await sequelize.authenticate();
        console.log('Conexión establecida para el Seed...');
        await sequelize.sync();

        const password = process.env.SEED_PASSWORD || 'Password123*';
        const passwordHash = await bcrypt.hash(password, 10);
        const reporte = {
            centros: [],
            clientes: [],
            disponibilidadesNuevas: 0
        };

        await sequelize.transaction(async (transaction) => {
            const [superadmin] = await Usuario.findOrCreate({
                where: { email: 'superadmin@sistema.com' },
                defaults: {
                    nombre: 'Super Administrador',
                    email: 'superadmin@sistema.com',
                    password_hash: passwordHash,
                    rol: 'SUPERADMIN',
                    centro_id: null
                },
                transaction
            });

            for (const definicion of CENTROS) {
                const [centro] = await Centro.findOrCreate({
                    where: { slug: definicion.slug },
                    defaults: {
                        nombre: definicion.nombre,
                        slug: definicion.slug,
                        direccion: definicion.direccion,
                        telefono: definicion.telefono,
                        email: definicion.email,
                        banner_url: definicion.banner_url
                    },
                    transaction
                });

                const [admin] = await Usuario.findOrCreate({
                    where: { centro_id: centro.id, email: definicion.admin.email },
                    defaults: {
                        nombre: definicion.admin.nombre,
                        email: definicion.admin.email,
                        password_hash: passwordHash,
                        rol: 'ADMIN_CENTRO',
                        centro_id: centro.id
                    },
                    transaction
                });

                const servicios = [];
                for (const definicionServicio of definicion.servicios) {
                    const [servicio] = await Servicio.findOrCreate({
                        where: {
                            centro_id: centro.id,
                            nombre: definicionServicio.nombre
                        },
                        defaults: {
                            ...definicionServicio,
                            centro_id: centro.id
                        },
                        transaction
                    });
                    servicios.push(servicio);
                }

                for (const definicionProfesional of definicion.profesionales) {
                    const [profesional] = await Profesional.findOrCreate({
                        where: {
                            centro_id: centro.id,
                            email: definicionProfesional.email
                        },
                        defaults: {
                            ...definicionProfesional,
                            centro_id: centro.id
                        },
                        transaction
                    });
                    await profesional.addServicios(servicios, { transaction });

                    for (const disponibilidadDefinida of definicionProfesional.disponibilidades) {
                        const [, creada] = await Disponibilidad.findOrCreate({
                            where: {
                                centro_id: centro.id,
                                profesional_id: profesional.id,
                                ...disponibilidadDefinida
                            },
                            defaults: {
                                centro_id: centro.id,
                                profesional_id: profesional.id,
                                ...disponibilidadDefinida
                            },
                            transaction
                        });
                        if (creada) reporte.disponibilidadesNuevas += 1;
                    }
                }

                reporte.centros.push({
                    centro,
                    admin,
                    servicios: servicios.length,
                    profesionales: definicion.profesionales.length
                });
            }

            const centrosPorSlug = new Map(
                reporte.centros.map(({ centro }) => [centro.slug, centro])
            );

            for (const definicionCliente of CLIENTES) {
                const centro = centrosPorSlug.get(definicionCliente.centroSlug);
                const [cliente] = await Usuario.findOrCreate({
                    where: {
                        centro_id: centro.id,
                        email: definicionCliente.email
                    },
                    defaults: {
                        nombre: definicionCliente.nombre,
                        email: definicionCliente.email,
                        password_hash: passwordHash,
                        rol: 'CLIENTE',
                        centro_id: centro.id
                    },
                    transaction
                });
                reporte.clientes.push({ cliente, centro });
            }

            reporte.superadmin = superadmin;
        });

        console.log('\n--- Seed finalizado con éxito ---');
        for (const { centro, admin, servicios, profesionales } of reporte.centros) {
            console.log(`${centro.nombre}: ${servicios} servicios, ${profesionales} profesionales.`);
            console.log(`Admin: ${admin.email}`);
        }
        console.log(`Clientes: ${reporte.clientes.map(({ cliente }) => cliente.email).join(', ')}`);
        console.log(`Disponibilidades nuevas: ${reporte.disponibilidadesNuevas}`);
        console.log(`Superadmin: ${reporte.superadmin.email}`);
        console.log(process.env.SEED_PASSWORD
            ? 'Se aplicó la contraseña configurada en SEED_PASSWORD.'
            : 'Contraseña inicial de desarrollo: Password123*');
    } catch (error) {
        console.error('Error al ejecutar el seed:', error);
        process.exitCode = 1;
    } finally {
        await sequelize.close();
    }
};

ejecutarSeed();
