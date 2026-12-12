import assert from 'node:assert/strict';
import { test } from 'node:test';
import { estadoDaEtapa, veImplantacao } from '../src/lib/implantacao.ts';

test('etapa só fica feita com resposta positiva', () => {
  assert.equal(estadoDaEtapa({ data: true, isError: false }), 'feita');
  assert.equal(estadoDaEtapa({ data: false, isError: false }), 'pendente');
  assert.equal(estadoDaEtapa({ isError: false }), 'carregando');
  assert.equal(estadoDaEtapa({ data: true, isError: true }), 'erro');
});
test('só o administrador sem nível próprio vê, e só depois de o papel carregar', () => {
  assert.equal(veImplantacao(true, 'admin', false), true);
  for (const papel of ['manager', 'seller', 'viewer', null]) assert.equal(veImplantacao(true, papel, false), false);
  assert.equal(veImplantacao(true, 'admin', true), false);
  assert.equal(veImplantacao(false, 'admin', false), false);
});
