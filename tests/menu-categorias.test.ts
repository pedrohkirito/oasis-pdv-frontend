import assert from 'node:assert/strict';
import { test } from 'node:test';
import { guardarCategorias, lerCategorias } from '../src/lib/menuCategorias.ts';

test('abre com todas recolhidas, lembra durante o uso e recomeça com outro usuário', () => {
  assert.deepEqual(lerCategorias('a'), {});
  guardarCategorias({ Comercial: true });
  assert.deepEqual(lerCategorias('a'), { Comercial: true });
  assert.deepEqual(lerCategorias('b'), {});
});
