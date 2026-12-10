// Parseo de montos en formato argentino: pnpm test
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { montoATexto, parsearMonto } from '../lib/dinero';

test('el punto separa miles y la coma decimales', () => {
  assert.equal(parsearMonto('27.500'), 27500);
  assert.equal(parsearMonto('27500'), 27500);
  assert.equal(parsearMonto('27,50'), 27.5);
  assert.equal(parsearMonto('27.500,75'), 27500.75);
});

test('acepta millones, signo $ y espacios', () => {
  assert.equal(parsearMonto('1.234.567,8'), 1234567.8);
  assert.equal(parsearMonto('$ 27.500'), 27500);
  assert.equal(parsearMonto('0'), 0);
  assert.equal(parsearMonto('-200'), -200);
});

test('lo ambiguo o mal escrito es inválido, no se adivina', () => {
  for (const texto of ['', ' ', '27.50', '2.7500', '27,500', '27,5,0', 'abc', '1e5', '27.500.75']) {
    assert.equal(parsearMonto(texto), null, texto);
  }
});

test('lo que se precarga en un campo se vuelve a leer igual', () => {
  for (const n of [0, 27.5, 9300.5, 27500, 27500.75, 1234567.89]) {
    assert.equal(parsearMonto(montoATexto(n)), n);
  }
});
