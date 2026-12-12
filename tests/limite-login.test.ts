import { test } from 'node:test';
import assert from 'node:assert/strict';
import { novoBloqueio, segundosRestantes } from '../src/lib/limiteLogin.ts';

test('contagem regressiva do bloqueio de login', () => {
  const b = novoBloqueio(' Ana@Loja.com ', 30, 1000);
  assert.equal(segundosRestantes(b, 'ana@loja.com', 1000), 30);
  assert.equal(segundosRestantes(b, 'ana@loja.com', 1500), 30);
  assert.equal(segundosRestantes(b, 'ana@loja.com', 30_000), 1);
  assert.equal(segundosRestantes(b, 'ana@loja.com', 31_000), 0);
  assert.equal(segundosRestantes(b, 'outra@loja.com', 1000), 0);
  assert.equal(segundosRestantes(null, 'ana@loja.com'), 0);
});
