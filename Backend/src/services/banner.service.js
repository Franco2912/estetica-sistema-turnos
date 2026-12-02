import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { randomUUID } from 'node:crypto';

const formatos = {
    'image/jpeg': {
        extension: '.jpg',
        firma: Buffer.from([0xFF, 0xD8, 0xFF])
    },
    'image/png': {
        extension: '.png',
        firma: Buffer.from([
            0x89, 0x50, 0x4E, 0x47,
            0x0D, 0x0A, 0x1A, 0x0A
        ])
    },
    'image/webp': {
        extension: '.webp'
    }
};

const guardarImagen = async (archivo, carpeta) => {
    if (!archivo?.buffer) {
        throw new Error('No se recibió ningún archivo.');
    }

    const formato = formatos[archivo.mimetype];

    if (!formato) {
        throw new Error('Formato de imagen no permitido.');
    }

    const buffer = archivo.buffer;

    let esValido = false;

    if (archivo.mimetype === 'image/webp') {
        esValido =
            buffer.length >= 12 &&
            buffer.toString('ascii', 0, 4) === 'RIFF' &&
            buffer.toString('ascii', 8, 12) === 'WEBP';
    } else {
        esValido =
            buffer.length >= formato.firma.length &&
            buffer.subarray(0, formato.firma.length)
                .equals(formato.firma);
    }

    if (!esValido) {
        throw new Error('El archivo no corresponde a una imagen válida.');
    }

    const carpetaDestino = path.resolve('uploads', carpeta);
    await mkdir(carpetaDestino, { recursive: true });

    const nombreArchivo = `${randomUUID()}${formato.extension}`;
    const rutaArchivo = path.join(carpetaDestino, nombreArchivo);

    await writeFile(rutaArchivo, buffer, { flag: 'wx' });

    return `/uploads/${carpeta}/${nombreArchivo}`;
};

export const guardarBanner = (archivo) => guardarImagen(archivo, 'banners');
export const guardarIconoCentro = (archivo) => guardarImagen(archivo, 'centros');