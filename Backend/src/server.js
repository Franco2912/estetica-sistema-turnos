import dotenv from 'dotenv';
import { sequelize } from './db/data/database.js';
import { iniciarRecordatorios } from './jobs/recordatorios.job.js';
import { iniciarActualizacionAutomaticaTurnos } from './services/turno-completado.service.js';
import app from './app.js';

dotenv.config();

const PORT = process.env.PORT || 4000;

const iniciarServidor = async () => {
    try {
        await sequelize.authenticate();
        console.log('Conexión con la base de datos PostgreSQL establecida con éxito.');
        await sequelize.sync({ alter: true });
        console.log('Modelos sincronizados con la base de datos PostgreSQL.');

        app.listen(PORT, () => {
            console.log(`Servidor corriendo en http://localhost:${PORT}`);
            iniciarRecordatorios();
            iniciarActualizacionAutomaticaTurnos();
        });
    } catch (error) {
        console.error('No se pudo conectar a la base de datos PostgreSQL:', error);
    }
};

iniciarServidor();
