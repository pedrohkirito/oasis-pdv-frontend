// Recorrência de serviço no estilo da agenda: a cada N dias, semanas, meses ou anos.
// A 1ª cobrança é o 1º vencimento da venda; as seguintes são as ocorrências da regra
// estritamente depois dele. O servidor faz a mesma conta e é quem vale.
// Chaves em inglês porque o compat-dados renomeia chaves em português, inclusive em JSON.

export type Unidade = 'day' | 'week' | 'month' | 'year';

export interface RegraRecorrencia {
  every: number;
  unit: Unidade;
  /** Só semanal. 0 = domingo. */
  weekdays?: number[];
  /** Só mensal: mesmo dia do mês ou mesma posição (ex.: 2ª terça). */
  monthly?: 'day' | 'weekday';
  end: { count: number } | { until: string } | { never: true };
}

export const MAX_COBRANCAS = 120;
/** Sem término: o servidor mantém 12 meses de contas à frente. */
export const semFim = (regra?: RegraRecorrencia | null) => !!regra && 'never' in regra.end;

export const DIAS_SEMANA = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];

const DIA = 86_400_000;
const paraMs = (iso: string) => {
  const [a = 1970, m = 1, d = 1] = iso.slice(0, 10).split('-').map(Number);
  return Date.UTC(a, m - 1, d);
};
const paraIso = (ms: number) => new Date(ms).toISOString().slice(0, 10);
const diaDaSemana = (ms: number) => new Date(ms).getUTCDay();
const ultimoDia = (ano: number, mes: number) => new Date(Date.UTC(ano, mes + 1, 0)).getUTCDate();

export function posicaoNoMes(iso: string) {
  const ms = paraMs(iso);
  const posicao = Math.ceil(new Date(ms).getUTCDate() / 7);
  return { posicao, diaSemana: diaDaSemana(ms) };
}

/** Ocorrência da regra `meses` meses depois do início. */
function somarMeses(inicio: string, meses: number, porPosicao: boolean) {
  const base = new Date(paraMs(inicio));
  const primeiro = new Date(Date.UTC(base.getUTCFullYear(), base.getUTCMonth() + meses, 1));
  const ano = primeiro.getUTCFullYear();
  const mes = primeiro.getUTCMonth();
  const fim = ultimoDia(ano, mes);
  if (!porPosicao) return Date.UTC(ano, mes, Math.min(base.getUTCDate(), fim));
  const { posicao, diaSemana } = posicaoNoMes(inicio);
  // A 5ª ocorrência não existe em todo mês: vira a última.
  if (posicao >= 5) return Date.UTC(ano, mes, fim - ((diaDaSemana(Date.UTC(ano, mes, fim)) - diaSemana + 7) % 7));
  return Date.UTC(ano, mes, 1 + ((diaSemana - primeiro.getUTCDay() + 7) % 7) + 7 * (posicao - 1));
}

/** Datas de todas as cobranças, a primeira inclusive. Para em `limite`. */
export function datasDaRecorrencia(inicio: string, regra: RegraRecorrencia, limite = MAX_COBRANCAS + 1): string[] {
  const every = Math.max(1, Math.trunc(regra.every) || 1);
  const maximo = 'count' in regra.end ? Math.min(limite, Math.max(1, regra.end.count)) : limite;
  const ate = 'until' in regra.end ? paraMs(regra.end.until) : Infinity;
  const comeco = paraMs(inicio);
  const datas = [paraIso(comeco)];
  /** false quando não há mais o que gerar. */
  const incluir = (ms: number) => {
    if (datas.length >= maximo || !(ms <= ate)) return false;
    if (ms > comeco) datas.push(paraIso(ms));
    return datas.length < maximo;
  };

  if (regra.unit === 'week') {
    const dias = [...new Set(regra.weekdays?.length ? regra.weekdays : [diaDaSemana(comeco)])].sort();
    const domingo = comeco - diaDaSemana(comeco) * DIA;
    for (let semana = 0; datas.length < maximo; semana += every) {
      if (!dias.every((d) => incluir(domingo + (semana * 7 + d) * DIA))) break;
    }
    return datas;
  }

  for (let n = 1; datas.length < maximo; n += 1) {
    const ms =
      regra.unit === 'day'
        ? comeco + n * every * DIA
        : somarMeses(inicio, n * every * (regra.unit === 'year' ? 12 : 1), regra.unit === 'month' && regra.monthly === 'weekday');
    if (!incluir(ms)) break;
  }
  return datas;
}

/** Mensagem para o usuário, ou null. Sem `inicio` (cadastro), não confere quantidade por data. */
export function validarRegra(regra: RegraRecorrencia, inicio?: string): string | null {
  if (!Number.isInteger(regra.every) || regra.every < 1 || regra.every > 99) return 'Repita a cada 1 a 99.';
  if (regra.unit === 'week' && !regra.weekdays?.length) return 'Escolha pelo menos um dia da semana.';
  if ('count' in regra.end) {
    const { count } = regra.end;
    if (!Number.isInteger(count) || count < 2 || count > MAX_COBRANCAS) return `Informe de 2 a ${MAX_COBRANCAS} cobranças.`;
    return null;
  }
  if ('never' in regra.end) {
    return cobrancasPorMes(regra) * 12 > MAX_COBRANCAS
      ? `Sem término, a repetição não pode passar de ${MAX_COBRANCAS} cobranças por ano.`
      : null;
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(regra.end.until)) return 'Informe a data em que a repetição termina.';
  if (inicio && datasDaRecorrencia(inicio, regra).length > MAX_COBRANCAS) {
    return `Essa repetição passa de ${MAX_COBRANCAS} cobranças. Escolha uma data mais próxima.`;
  }
  return null;
}

const PERIODOS_ANTIGOS: Record<string, number> = { mensal: 1, trimestral: 3, semestral: 6, anual: 12 };

/** A regra equivalente a um dos quatro tipos antigos. */
export function regraDoTipo(tipo: string | null | undefined, cobrancas: number): RegraRecorrencia {
  return {
    every: PERIODOS_ANTIGOS[tipo ?? ''] ?? 1,
    unit: 'month',
    monthly: 'day',
    end: { count: Math.max(2, Math.min(MAX_COBRANCAS, cobrancas || 12)) },
  };
}

export interface ItemRecorrente {
  recurrence_periods?: number | null;
  recurrence_kind?: string | null;
  recurrence_rule?: RegraRecorrencia | null;
}

/** Quantas cobranças o item gera e em que datas, a partir do 1º vencimento. */
export function agendaDoItem(item: ItemRecorrente, inicio: string) {
  if (item.recurrence_rule) {
    const datas = datasDaRecorrencia(inicio, item.recurrence_rule);
    // Sem término, `periodos` e `datas` são só uma amostra; quem mostra ou grava olha `semFim`.
    const frequencia = semFim(item.recurrence_rule)
      ? descreverRegra(item.recurrence_rule, inicio).replace(', sem término', '')
      : null;
    return { periodos: datas.length, datas, semFim: frequencia };
  }
  const periodos = Number(item.recurrence_periods) || 1;
  if (periodos <= 1) return { periodos, datas: [inicio] };
  return { periodos, datas: datasDaRecorrencia(inicio, regraDoTipo(item.recurrence_kind, periodos), periodos) };
}

/** 1º vencimento da venda, como o servidor calcula em gerarContasReceber. */
export function primeiroVencimento(vendidaEm: string, metodo: string, prazo?: string | null) {
  if (metodo === 'Dinheiro' || metodo.toLowerCase() === 'pix' || prazo === 'mesmo_dia') return vendidaEm;
  if (prazo === 'dia_seguinte') return paraIso(paraMs(vendidaEm) + DIA);
  // A prazo (crédito parcelado inclusive), a 1ª cobrança vence em 30 dias.
  return paraIso(paraMs(vendidaEm) + 30 * DIA);
}

/** Cobranças por mês, para a soma "tabela mensal" do cadastro. */
export function cobrancasPorMes(regra: RegraRecorrencia) {
  const every = Math.max(1, regra.every);
  if (regra.unit === 'day') return 365 / 12 / every;
  if (regra.unit === 'week') return (52 / 12 / every) * Math.max(1, regra.weekdays?.length ?? 1);
  return 1 / (every * (regra.unit === 'year' ? 12 : 1));
}

const NOMES: Record<Unidade, [string, string]> = {
  day: ['Todo dia', 'dias'],
  week: ['Toda semana', 'semanas'],
  month: ['Todo mês', 'meses'],
  year: ['Todo ano', 'anos'],
};
const lista = (itens: string[]) =>
  itens.length > 1 ? `${itens.slice(0, -1).join(', ')} e ${itens[itens.length - 1]}` : (itens[0] ?? '');
const dataBR = (iso: string) => iso.slice(0, 10).split('-').reverse().join('/');

export function descreverPosicao(inicio: string) {
  const { posicao, diaSemana } = posicaoNoMes(inicio);
  const masculino = diaSemana === 0 || diaSemana === 6;
  const ordem = posicao >= 5 ? (masculino ? 'último' : 'última') : `${posicao}${masculino ? 'º' : 'ª'}`;
  return `${ordem} ${DIAS_SEMANA[diaSemana]}`;
}

/** Texto curto, ex.: "A cada 2 semanas (segunda e quarta), 10 cobranças". */
export function descreverRegra(regra: RegraRecorrencia, inicio?: string): string {
  const [singular, plural] = NOMES[regra.unit];
  let texto = regra.every === 1 ? singular : `A cada ${regra.every} ${plural}`;
  if (regra.unit === 'week' && regra.weekdays?.length) {
    texto += ` (${lista([...regra.weekdays].sort().map((d) => DIAS_SEMANA[d] ?? ''))})`;
  }
  if (regra.unit === 'month') {
    if (regra.monthly === 'weekday') texto += inicio ? ` (${descreverPosicao(inicio)})` : ' (mesma semana e dia)';
    else texto += inicio ? ` (dia ${Number(inicio.slice(8, 10))})` : ' (mesmo dia)';
  }
  if ('never' in regra.end) return `${texto}, sem término`;
  return 'count' in regra.end ? `${texto}, ${regra.end.count} cobranças` : `${texto}, até ${dataBR(regra.end.until)}`;
}
