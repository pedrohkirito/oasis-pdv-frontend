import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  agendaDoItem, datasDaRecorrencia, descreverRegra, primeiroVencimento, regraDoTipo, validarRegra,
  type RegraRecorrencia,
} from '../src/lib/recorrencia.ts';
import { resumoContrato } from '../src/lib/contrato.ts';

const regra = (r: Partial<RegraRecorrencia>): RegraRecorrencia => ({ every: 1, unit: 'month', end: { count: 4 }, ...r });

test('a cada N dias', () => {
  assert.deepEqual(datasDaRecorrencia('2027-01-30', regra({ unit: 'day', every: 3, end: { count: 3 } })),
    ['2027-01-30', '2027-02-02', '2027-02-05']);
});
test('semanal: a 1ª é o início; depois só os dias escolhidos, nas semanas múltiplas', () => {
  // 2027-01-06 é quarta; segunda e sexta, a cada 2 semanas.
  assert.deepEqual(datasDaRecorrencia('2027-01-06', regra({ unit: 'week', every: 2, weekdays: [5, 1], end: { count: 4 } })),
    ['2027-01-06', '2027-01-08', '2027-01-18', '2027-01-22']);
});
test('mensal no mesmo dia respeita o fim do mês sem perder o dia', () => {
  assert.deepEqual(datasDaRecorrencia('2027-01-31', regra({ monthly: 'day' })),
    ['2027-01-31', '2027-02-28', '2027-03-31', '2027-04-30']);
});
test('mensal na 2ª terça', () => {
  assert.deepEqual(datasDaRecorrencia('2027-01-12', regra({ monthly: 'weekday' })),
    ['2027-01-12', '2027-02-09', '2027-03-09', '2027-04-13']);
});
test('5ª ocorrência do mês vira a última', () => {
  assert.deepEqual(datasDaRecorrencia('2027-03-30', regra({ monthly: 'weekday', end: { count: 3 } })),
    ['2027-03-30', '2027-04-27', '2027-05-25']);
});
test('anual em 29/02', () => {
  assert.deepEqual(datasDaRecorrencia('2028-02-29', regra({ unit: 'year', end: { count: 3 } })),
    ['2028-02-29', '2029-02-28', '2030-02-28']);
});
test('até uma data, inclusive; data anterior gera só a primeira', () => {
  assert.equal(datasDaRecorrencia('2027-01-10', regra({ end: { until: '2027-03-10' } })).length, 3);
  assert.equal(datasDaRecorrencia('2027-01-10', regra({ end: { until: '2027-01-01' } })).length, 1);
});
test('validação e limite de 120 cobranças', () => {
  assert.equal(validarRegra(regra({})), null);
  assert.match(validarRegra(regra({ every: 0 }))!, /1 a 99/);
  assert.match(validarRegra(regra({ unit: 'week', weekdays: [] }))!, /dia da semana/);
  assert.match(validarRegra(regra({ end: { count: 121 } }))!, /120/);
  assert.match(validarRegra(regra({ unit: 'day', end: { until: '2028-01-01' } }), '2027-01-01')!, /passa de 120/);
});
test('tipos antigos seguem o mesmo calendário de hoje', () => {
  assert.deepEqual(datasDaRecorrencia('2027-01-31', regraDoTipo('trimestral', 3)), ['2027-01-31', '2027-04-30', '2027-07-31']);
  assert.equal(agendaDoItem({ recurrence_periods: 12, recurrence_kind: 'mensal' }, '2027-01-10').periodos, 12);
  assert.equal(agendaDoItem({ recurrence_periods: null }, '2027-01-10').periodos, 1);
});
test('1º vencimento como no servidor', () => {
  assert.equal(primeiroVencimento('2027-01-10', 'PIX'), '2027-01-10');
  assert.equal(primeiroVencimento('2027-01-10', 'Boleto'), '2027-02-09');
  assert.equal(primeiroVencimento('2027-01-10', 'Cartão de Débito', 'dia_seguinte'), '2027-01-11');
});
test('descrição em português', () => {
  assert.equal(descreverRegra(regra({ unit: 'week', every: 2, weekdays: [3, 1], end: { count: 10 } })),
    'A cada 2 semanas (segunda e quarta), 10 cobranças');
  assert.equal(descreverRegra(regra({ monthly: 'weekday', end: { until: '2027-12-31' } }), '2027-01-12'),
    'Todo mês (2ª terça), até 31/12/2027');
});
test('agendas diferentes não somam na mesma cobrança', () => {
  const resumo = resumoContrato({
    valorVenda: 200, antesDoGeral: 200,
    itens: [
      { liquido: 100, periodos: 2, datas: ['2027-01-01', '2027-01-08'] },
      { liquido: 100, periodos: 2, datas: ['2027-01-01', '2027-02-01'] },
    ],
  });
  assert.equal(resumo?.quantidade, 2);
  assert.equal(resumo?.valorPeriodo, 100);
  assert.equal(resumo?.total, 400);
});

test('sem término: descreve, valida a frequência e não soma total de contrato', () => {
  const mensal: RegraRecorrencia = { every: 1, unit: 'month', monthly: 'day', end: { never: true } };
  assert.equal(validarRegra(mensal, '2026-12-12'), null);
  assert.equal(descreverRegra(mensal), 'Todo mês (mesmo dia), sem término');
  assert.match(validarRegra({ every: 1, unit: 'day', end: { never: true } })!, /120/);
  assert.equal(validarRegra({ every: 1, unit: 'week', weekdays: [1, 3], end: { never: true } }), null);
  assert.match(validarRegra({ every: 1, unit: 'week', weekdays: [1, 3, 5], end: { never: true } })!, /120/);
  assert.equal(agendaDoItem({ recurrence_rule: mensal }, '2026-12-12').semFim, 'Todo mês (dia 12)');
  const resumo = resumoContrato({
    valorVenda: 90, antesDoGeral: 100,
    itens: [{ liquido: 100, periodos: 121, semFim: 'Todo mês' }],
  })!;
  assert.equal(resumo.total, null);
  assert.equal(resumo.quantidade, 0);
  assert.deepEqual(resumo.semTermino, [{ frequencia: 'Todo mês', valor: 90 }]);
});
