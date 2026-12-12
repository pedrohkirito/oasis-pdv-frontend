import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ICONES_SERVICO, iconeValido } from '../src/lib/iconesServico.ts';

test('ícone da categoria de serviço: só vale o que está na lista', () => {
  assert.equal(iconeValido('scissors'), 'scissors');
  for (const v of [null, undefined, '', 'Scissors', 'toString', 'nao-existe']) assert.equal(iconeValido(v), null);
});

test('ids únicos e no formato que o servidor aceita', () => {
  const ids = ICONES_SERVICO.map((i) => i.id);
  assert.equal(new Set(ids).size, ids.length);
  for (const id of ids) assert.match(id, /^[a-z0-9-]{1,40}$/);
});
