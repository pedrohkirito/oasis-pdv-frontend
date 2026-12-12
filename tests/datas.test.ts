import assert from 'node:assert/strict';
import { test } from 'node:test';
import { formatarData } from '../src/lib/datas.ts';

test('data sem horário não recua um dia no fuso de São Paulo', () => {
  assert.equal(formatarData('2030-01-10'), '10/01/2030');
});
test('data com horário usa o dia local', () => {
  assert.equal(formatarData('2030-01-10T02:00:00Z'), '09/01/2030');
});
test('texto inválido volta como veio', () => {
  assert.equal(formatarData('x'), 'x');
});
