import test from 'node:test';
import assert from 'node:assert/strict';
import { completarRegistroTelegramSchema } from '../src/schemas/telegram-registration.schema.js';
import {
    buildTelegramRegistrationUrl,
    hashTelegramRegistrationToken
} from '../src/services/telegram-registration.utils.js';

test('valida token y contraseña del formulario de registro seguro', () => {
    const valid = completarRegistroTelegramSchema.validate({
        token: 'a'.repeat(64),
        password: 'clave-segura'
    });

    test('el enlace de registro exige HTTPS y lleva el token solo en el fragmento', () => {
        const token = 'a'.repeat(64);
        const link = new URL(buildTelegramRegistrationUrl('https://example.com/registro-telegram', token));

        assert.equal(link.hash, `#token=${token}`);
        assert.equal(link.search, '');
        assert.equal(hashTelegramRegistrationToken(token).length, 64);
        assert.throws(() => buildTelegramRegistrationUrl('http://example.com/registro', token));
        assert.throws(() => buildTelegramRegistrationUrl('http://localhost:5173/registro-telegram', token));
    });
    assert.equal(valid.error, undefined);

    assert.ok(completarRegistroTelegramSchema.validate({
        token: 'token-invalido',
        password: 'clave-segura'
    }).error);
    assert.ok(completarRegistroTelegramSchema.validate({
        token: 'a'.repeat(64),
        password: '12345'
    }).error);
    assert.ok(completarRegistroTelegramSchema.validate({
        token: 'a'.repeat(64)
    }).error);
});
