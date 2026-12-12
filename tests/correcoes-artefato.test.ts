import assert from 'node:assert/strict';
import { test } from 'node:test';
import { aliasResponse, remapQuery } from '../src/lib/compat-dados.ts';
import { lerPercentual, percentualVigente, rotuloPercentual } from '../src/lib/comissao.ts';
import { resumoContrato, totalDaVenda, totalMudou } from '../src/lib/contrato.ts';
import { deOutroDia } from '../src/lib/datas.ts';
import { chaveEstoque, estoqueDoProduto, limiteEstoque, quantidadesPorChave, somarVariacoes } from '../src/lib/estoque.ts';
import { FORMAS_PADRAO, comValoresAtuais, nomesDasFormas } from '../src/lib/formas-pagamento.ts';
import { localizarColunas, planejarItemXml } from '../src/lib/importacao-produtos.ts';
import { podeNoModulo } from '../src/lib/permissoes.ts';

test('percentual da comissão vai e volta como percent', () => {
  const q = remapQuery({ table: 'commission_rule', values: { percentual: 5 }, select: 'id, percentual' });
  assert.deepEqual(q.values, { percent: 5 });
  assert.equal(q.select, 'id, percent');
  assert.equal((aliasResponse([{ percent: '5' }]) as any)[0].percentual, '5');
});
test('tarefa da operação usa title e sort_order', () => {
  assert.deepEqual(remapQuery({ table: 'operation_task', values: [{ titulo: 'x', ordem: 1 }] }).values, [{ title: 'x', sort_order: 1 }]);
});

test('contrato: o desconto geral vale em todos os períodos', () => {
  const venda = { valorVenda: 90, antesDoGeral: 100, itens: [{ liquido: 100, periodos: 12 }] };
  assert.deepEqual(resumoContrato(venda), { quantidade: 11, valorPeriodo: 90, proximas: 990, total: 1080 });
  assert.equal(resumoContrato({ ...venda, itens: [{ liquido: 100, periodos: 1 }] }), null);
  // venda de graça não volta a cobrar cheio nos meses seguintes.
  assert.equal(resumoContrato({ ...venda, valorVenda: 0 })?.total, 0);
});
test('contrato: rateio com produto junto, linhas do mesmo serviço e períodos diferentes', () => {
  // 200 de produto + serviço 100 em duas linhas; desconto geral de 10%.
  const r = resumoContrato({ valorVenda: 270, antesDoGeral: 300, itens: [
    { liquido: 200 }, { liquido: 33.33, periodos: 3 }, { liquido: 66.67, periodos: 2 },
  ] });
  // período 2: (33,33 + 66,67) x 0,9 = 90; período 3: 33,33 x 0,9 = 30.
  assert.deepEqual(r, { quantidade: 2, valorPeriodo: null, proximas: 120, total: 390 });
});
test('contrato: os centavos são arredondados uma vez por vencimento, não por item', () => {
  // 3 x 33,33 com 10% de desconto: 89,991 -> 89,99 (por item daria 3 x 30,00 = 90,00).
  const itens = [1, 2, 3].map(() => ({ liquido: 33.33, periodos: 2 }));
  assert.equal(resumoContrato({ valorVenda: 89.991, antesDoGeral: 99.99, itens })?.proximas, 89.99);
});
test('total da venda na edição', () => {
  const itens = [{ subtotal: 100, desconto: 10, discount_kind: 'percentual' as const }, { subtotal: 50, desconto: 5, discount_kind: 'amount' as const }];
  assert.equal(totalDaVenda(itens, 20, 5), 150);
  assert.equal(totalDaVenda(itens, 20, 10, 'percentual'), 139.5);
  assert.equal(totalMudou(150, 150.004), false);
  assert.equal(totalMudou(150, 150.01), true);
});
test('comissão: sem regra vigente não há percentual', () => {
  const regras = [{ valid_from: '2026-01-01', valid_until: '2026-06-30', percentual: 3 }, { valid_from: '2026-07-01', valid_until: null, percentual: '5.5' }];
  assert.equal(percentualVigente(regras, '2026-05-01'), 3);
  assert.equal(percentualVigente(regras, '2026-12-11'), 5.5);
  assert.equal(percentualVigente(regras, '2025-12-31'), null);
  assert.equal(percentualVigente(undefined, '2026-12-11'), null);
  assert.equal(lerPercentual('5,50'), 5.5);
  assert.equal(rotuloPercentual(null), 'Sem regra');
  assert.equal(rotuloPercentual(5.5), '5,5%');
});

test('produto com variações usa a soma delas', () => {
  const saldos = somarVariacoes([{ product_id: 'a', estoque: '2' }, { product_id: 'a', estoque: 3 }, { product_id: 'b', estoque: null }]);
  assert.equal(estoqueDoProduto({ id: 'a', estoque: 99, has_variants: true }, saldos), 5);
  assert.equal(estoqueDoProduto({ id: 'c', estoque: 99, has_variants: true }, saldos), 0);
  assert.equal(estoqueDoProduto({ id: 'a', estoque: 7 }, saldos), 7);
});
test('limite de estoque: primeira adição, carrinho e edição', () => {
  assert.equal(limiteEstoque({ saldo: 2, noCarrinho: 0, adicionar: 5 }), 2);
  assert.equal(limiteEstoque({ saldo: 2, noCarrinho: 1, adicionar: 1 }), null);
  assert.equal(limiteEstoque({ saldo: 2, noCarrinho: 2, adicionar: 1 }), 2);
  // a venda já levou 3 e há 1 no saldo: pode chegar a 4.
  assert.equal(limiteEstoque({ saldo: 1, noCarrinho: 3, adicionar: 1, jaBaixado: 3 }), null);
  assert.equal(limiteEstoque({ saldo: 1, noCarrinho: 3, adicionar: 2, jaBaixado: 3 }), 4);
  assert.equal(limiteEstoque({ saldo: null, noCarrinho: 0, adicionar: 50 }), null);
});
test('variações do mesmo produto não dividem saldo', () => {
  const q = quantidadesPorChave([
    { product_id: 'a', variant_id: 'p', quantidade: 1 }, { product_id: 'a', variant_id: 'm', quantidade: 2 },
    { product_id: 'a', variant_id: 'p', quantidade: 4 }, { product_id: 'a', quantidade: 9 },
  ]);
  assert.equal(q[chaveEstoque({ product_id: 'a', variant_id: 'p' })], 5);
  assert.equal(q[chaveEstoque({ product_id: 'a', variant_id: null })], 9);
});

test('formas de pagamento: só ativas, sem repetir; padrão quando não há cadastro', () => {
  assert.deepEqual(nomesDasFormas([{ name: 'PIX', active: true }, { name: 'PIX', active: true }, { name: 'Boleto', active: false }, { name: 'Vale', active: true }]), ['PIX', 'Vale']);
  assert.deepEqual(nomesDasFormas([]), FORMAS_PADRAO);
  assert.deepEqual(comValoresAtuais(['PIX'], ['A definir', 'PIX', null]), ['PIX', 'A definir']);
});

test('planilha em português e em inglês', () => {
  const pt = localizarColunas(['código', 'Nome', 'Preço de custo', 'Preço', 'Estoque', 'Categoria']);
  assert.deepEqual([pt.codigo, pt.nome, pt.custo, pt.preco, pt.estoque, pt.categoria, pt.fornecedor], [0, 1, 2, 3, 4, 5, -1]);
  const en = localizarColunas(['name', 'price', 'cost', 'stock']);
  assert.deepEqual([en.nome, en.preco, en.custo, en.estoque], [0, 1, 2, 3]);
  const semVenda = localizarColunas(['nome', 'preco custo']);
  assert.equal(semVenda.preco, -1);
});

const itemXml = { code: 'F1', ean: '789', name: 'Berço', ncm: '9403', cfop: '', unidade: '', quantidade: 3, valorUnitario: 10, precoVenda: 0, origem: '' };
test('XML: produto novo nasce com nome e código do fornecedor', () => {
  const { acao, dados } = planejarItemXml(itemXml, { atualizarExistentes: false, somarEstoque: false });
  assert.equal(acao, 'criar');
  assert.equal(dados.name, 'Berço');
  assert.equal(dados.supplier_code, 'F1');
  assert.equal(dados.stock, 3);
});
test('XML: opções de duplicados são respeitadas', () => {
  const dup = { ...itemXml, isDuplicate: true, existingProductId: 'x', existingStock: 4 };
  assert.equal(planejarItemXml(dup, { atualizarExistentes: false, somarEstoque: true }).acao, 'pular');
  assert.equal('stock' in planejarItemXml(dup, { atualizarExistentes: true, somarEstoque: false }).dados, false);
  assert.equal(planejarItemXml(dup, { atualizarExistentes: true, somarEstoque: true }).dados.stock, 7);
  const grade = planejarItemXml(dup, { atualizarExistentes: true, somarEstoque: true, temVariacoes: true });
  assert.equal('stock' in grade.dados, false);
  assert.equal(grade.estoqueNaoSomado, true);
});

test('permissão por papel e por nível de acesso', () => {
  assert.equal(podeNoModulo('viewer', null, 'produtos', 'create'), false);
  assert.equal(podeNoModulo('seller', null, 'clientes', 'edit'), true);
  assert.equal(podeNoModulo('seller', null, 'produtos', 'edit'), false);
  assert.equal(podeNoModulo('manager', null, 'servicos', 'delete'), true);
  assert.equal(podeNoModulo('seller', null, 'contas_pagar', 'edit'), false);
  assert.equal(podeNoModulo(null, null, 'vendas', 'create'), false);
  const nivel = [
    { module: 'vendas', can_create: true, can_edit: false, can_delete: false },
    { module: 'financeiro', can_create: true, can_edit: true, can_delete: false },
  ];
  assert.equal(podeNoModulo('seller', nivel, 'vendas', 'create'), true);
  assert.equal(podeNoModulo('seller', nivel, 'vendas', 'delete'), false);
  assert.equal(podeNoModulo('seller', nivel, 'contas_receber', 'edit'), true);
  assert.equal(podeNoModulo('admin', nivel, 'produtos', 'create'), false);
});

test('caixa aberto em outro dia', () => {
  const agora = new Date(2026, 11, 11, 0, 30);
  assert.equal(deOutroDia(new Date(2026, 11, 10, 23, 50).toISOString(), agora), true);
  assert.equal(deOutroDia(new Date(2026, 11, 11, 0, 5).toISOString(), agora), false);
});
