import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CHAVE_MENU, lerCategorias, salvarCategorias } from '../src/lib/menuRecolhido.ts';

function memoria(inicial?: string) {
  const dados = new Map<string, string>(inicial === undefined ? [] : [[CHAVE_MENU, inicial]]);
  return {
    getItem: (k: string) => dados.get(k) ?? null,
    setItem: (k: string, v: string) => void dados.set(k, v),
  };
}

test('sem nada salvo, nenhuma categoria tem preferência', () => {
  assert.deepEqual(lerCategorias(memoria()), {});
});
test('lembra o que foi salvo', () => {
  const m = memoria();
  salvarCategorias({ Comercial: false, Financeiro: true }, m);
  assert.deepEqual(lerCategorias(m), { Comercial: false, Financeiro: true });
});
test('valor corrompido ou de outro formato é ignorado', () => {
  for (const ruim of ['{', 'null', '[1]', '"x"']) assert.deepEqual(lerCategorias(memoria(ruim)), {});
  assert.deepEqual(lerCategorias(memoria('{"Comercial":"sim","Financeiro":false}')), { Financeiro: false });
});
test('armazenamento bloqueado não quebra o menu', () => {
  const bloqueado = {
    getItem: () => { throw new Error('bloqueado'); },
    setItem: () => { throw new Error('bloqueado'); },
  };
  assert.deepEqual(lerCategorias(bloqueado), {});
  assert.doesNotThrow(() => salvarCategorias({ Comercial: false }, bloqueado));
});
