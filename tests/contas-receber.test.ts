import assert from 'node:assert/strict';
import { test } from 'node:test';
import { brutoDaConta, taxaDaConta } from '../src/lib/contas-receber.ts';

test('conta no cartão com taxa usa o bruto para comparar com a venda', () => {
  const parcelas = [
    { amount: '48.25', gross_amount: '50.00', fee_amount: '1.75' },
    { amount: '48.25', gross_amount: '50.00', fee_amount: '1.75' },
  ];
  assert.equal(parcelas.reduce((soma, conta) => soma + brutoDaConta(conta), 0), 100);
  assert.deepEqual(taxaDaConta(parcelas[0]), { bruto: 50, taxa: 1.75 });
});

test('conta sem taxa ou antiga mostra só o valor', () => {
  assert.equal(brutoDaConta({ amount: 80, gross_amount: null, fee_amount: null }), 80);
  assert.equal(brutoDaConta({ valor: 80 }), 80);
  assert.equal(taxaDaConta({ amount: 80, gross_amount: null, fee_amount: null }), null);
});
