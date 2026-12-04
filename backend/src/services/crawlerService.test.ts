import test from 'node:test';
import assert from 'node:assert/strict';
import { getScanDnsErrorMessage } from './crawlerService.js';

test('explica que el dominio no se encontró en DNS', () => {
  const error = Object.assign(new Error('getaddrinfo ENOTFOUND scanner-dpo-test.invalid'), { code: 'ENOTFOUND' });
  assert.equal(
    getScanDnsErrorMessage(error),
    'No encontramos el dominio en DNS. Verifica que esté escrito correctamente y que el sitio esté publicado.'
  );
});

test('distingue fallos DNS temporales de un dominio inexistente', () => {
  const error = Object.assign(new Error('getaddrinfo EAI_AGAIN example.cl'), { code: 'EAI_AGAIN' });
  assert.equal(
    getScanDnsErrorMessage(error),
    'No fue posible resolver el dominio temporalmente. Inténtalo de nuevo en unos minutos.'
  );
});

test('mantiene el mensaje general para fallos que no son DNS', () => {
  assert.equal(
    getScanDnsErrorMessage(new Error('fallo no clasificado')),
    'No pudimos analizar tu sitio automáticamente. Verifica si requiere JavaScript o bloquea bots, y utiliza el cuestionario manual.'
  );
});
