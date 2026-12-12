import { test } from 'node:test';
import assert from 'node:assert/strict';
import { aliasResponse, remapQuery } from '../src/lib/compat-dados.ts';

test('as tabelas antigas das cinco telas vão para as tabelas do backend', () => {
  const nomes = { metas: 'goal', contas_bancarias: 'bank_account', movimentacoes_bancarias: 'bank_transaction', transferencias_bancarias: 'bank_transfer', plano_contas: 'account', lancamentos_contabeis_itens: 'journal_line' };
  for (const [antiga, nova] of Object.entries(nomes)) assert.equal(remapQuery({ table: antiga }).table, nova);
});

test('colunas próprias da tabela: ida e volta', () => {
  const q = remapQuery({
    table: 'contas_bancarias',
    order: [{ column: 'padrao', ascending: false }],
    values: { agencia: '1', digito: '2', padrao: true, cor: '#000', name: 'x' },
  });
  assert.deepEqual(q.values, { branch: '1', account_digit: '2', isDefault: true, color: '#000', name: 'x' });
  assert.equal(q.order![0]!.column, 'isDefault');
  const volta = aliasResponse([{ isSummary: true, isDefault: false, nature: 'credora' }], 'plano_contas') as Record<string, unknown>[];
  assert.deepEqual([volta[0]!.sintetica, volta[0]!.padrao, volta[0]!.natureza], [true, false, 'credora']);
});

test('o mapa de uma tabela não vaza para as outras', () => {
  assert.deepEqual(remapQuery({ table: 'payable', values: { padrao: true } }).values, { padrao: true });
});
