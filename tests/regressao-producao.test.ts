import assert from 'node:assert/strict';
import { test } from 'node:test';
import { historicoDoPeriodo } from '../src/lib/historicoCaixa.ts';
import { numeroDoPedido } from '../src/lib/pedidoEntrega.ts';
import { lerPercentual } from '../src/lib/taxas.ts';
import { itensSemVariacao, sugerirVariacao } from '../src/lib/variacaoOrcamento.ts';

test('percentual da nova taxa', () => {
  assert.equal(lerPercentual('4,5'), 4.5);
  assert.equal(lerPercentual(' 3.49 '), 3.49);
  assert.equal(lerPercentual('100'), 100);
  for (const invalido of ['', '0', '0,00', '-1', '101', 'abc', '1,2,3', '4%']) assert.equal(lerPercentual(invalido), null, invalido);
});

test('só produto com grade e sem variação é pendência do orçamento', () => {
  const item = { product_name: 'X', quantidade: 1 };
  const itens = [
    { ...item, id: '1', product_id: 'grade' },
    { ...item, id: '2', product_id: 'grade', variant_id: 'v1' },
    { ...item, id: '3', product_id: 'simples' },
    { ...item, id: '4', product_id: null },
  ];
  assert.deepEqual(itensSemVariacao(itens, new Set(['grade'])).map((i) => i.id), ['1']);
});

test('variação sugerida pelo texto só quando há uma igual', () => {
  const opcoes = [{ id: 'a', rotulo: 'M / Preto' }, { id: 'b', rotulo: 'G / Preto' }];
  assert.equal(sugerirVariacao('preto/m', opcoes), 'a');
  assert.equal(sugerirVariacao('Preto', opcoes), '');
  assert.equal(sugerirVariacao(null, opcoes), '');
  assert.equal(sugerirVariacao('M / Preto', [...opcoes, { id: 'c', rotulo: 'M / Preto' }]), '');
});

test('histórico de caixa segue a data do fechamento', () => {
  const lista = historicoDoPeriodo([
    { id: 1, opened_at: '2026-12-05T10:00:00Z', closed_at: '2026-12-05T20:00:00Z' },
    { id: 2, opened_at: '2026-11-10T10:00:00Z', closed_at: '2026-12-12T20:00:00Z' },
    { id: 3, opened_at: '2026-12-08T10:00:00Z', closed_at: null },
    { id: 4, opened_at: '2026-11-30T09:00:00-03:00', closed_at: '2026-11-30T23:30:00-03:00' },
    { id: 5, opened_at: '2026-12-31T09:00:00-03:00', closed_at: '2026-12-31T23:30:00-03:00' },
  ], new Date('2026-12-01T00:00:00'), new Date('2026-12-31T23:59:59.999'));
  assert.deepEqual(lista.map((s) => s.id), [5, 2, 3, 1]);
});

test('pedido sem número usa o começo do id', () => {
  assert.equal(numeroDoPedido({ id: '9f3ab21c-0000', order_number: 0 }), '9F3AB21C');
  assert.equal(numeroDoPedido({ id: '9f3ab21c-0000', order_number: '12.0000' }), '00012');
});
