import assert from 'node:assert/strict';
import { test } from 'node:test';
import { remapQuery, aliasResponse } from '../src/lib/compat-dados.ts';
import { CHAVE_TAXA, COLUNAS_TAXA, custoDaTaxa, escolherTaxa, gravarTaxa, lerTaxa } from '../src/lib/taxas.ts';

const noBanco = { payment_method: 'Cartão de Crédito', installments: 3, cardBrand: 'MasterCard', fee_percent: 4.5, fee_kind: 'percentual', receipt_term: 'parcelado' };

test('taxa vai e volta com os nomes do banco', () => {
  const lida = lerTaxa((aliasResponse([noBanco]) as Record<string, unknown>[])[0]);
  assert.equal(lida.parcelas, 3);
  assert.equal(lida.bandeira, 'MasterCard');
  assert.deepEqual(remapQuery({ table: 'payment_fee', values: gravarTaxa(lida) }).values, noBanco);
  // A chave e a leitura só usam colunas que existem.
  const colunas = [...Object.keys(noBanco), 'company_id'];
  for (const c of [...CHAVE_TAXA.split(','), ...COLUNAS_TAXA.split(', ')]) assert.ok(colunas.includes(c), c);
});
test('escolha da taxa segue a ordem do servidor', () => {
  const base = { payment_method: 'Cartão de Crédito', fee_kind: 'percentual', receipt_term: 'parcelado' };
  const taxas = [
    { ...base, parcelas: 0, bandeira: '', fee_percent: 1 },
    { ...base, parcelas: 0, bandeira: 'Visa', fee_percent: 2 },
    { ...base, parcelas: 3, bandeira: 'Visa', fee_percent: 3 },
  ];
  assert.equal(escolherTaxa(taxas, 'Cartão de Crédito', 3, 'Visa')?.fee_percent, 3);
  assert.equal(escolherTaxa(taxas, 'Cartão de Crédito', 6, 'Visa')?.fee_percent, 2);
  assert.equal(escolherTaxa(taxas, 'Cartão de Crédito', 3, 'Elo')?.fee_percent, 1);
  assert.equal(escolherTaxa(taxas, 'PIX', 0, ''), undefined);
  assert.equal(custoDaTaxa(taxas[2], 200), 6);
  assert.equal(custoDaTaxa({ ...taxas[2], fee_kind: 'fixo' }, 200), 3);
});
