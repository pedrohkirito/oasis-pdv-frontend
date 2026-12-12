import { useId } from 'react';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';
import {
  DIAS_SEMANA, MAX_COBRANCAS, datasDaRecorrencia, descreverPosicao, descreverRegra, validarRegra,
  type RegraRecorrencia, type Unidade,
} from '@/lib/recorrencia';

const UNIDADES: { value: Unidade; um: string; varios: string }[] = [
  { value: 'day', um: 'dia', varios: 'dias' },
  { value: 'week', um: 'semana', varios: 'semanas' },
  { value: 'month', um: 'mês', varios: 'meses' },
  { value: 'year', um: 'ano', varios: 'anos' },
];

const campo = 'h-11 rounded-xl border border-input bg-background px-3 text-sm text-foreground';
const dataBR = (iso: string) => iso.split('-').reverse().join('/');

interface Props {
  value: RegraRecorrencia;
  onChange: (regra: RegraRecorrencia) => void;
  /** 1º vencimento. Sem ele (cadastro do serviço), a posição e as datas saem na venda. */
  inicio?: string;
}

/** "Repetir a cada…", no estilo da agenda. */
export function RecorrenciaEditor({ value, onChange, inicio }: Props) {
  const id = useId();
  const mudar = (parte: Partial<RegraRecorrencia>) => onChange({ ...value, ...parte });
  const erro = validarRegra(value, inicio);
  const porData = 'until' in value.end;
  const nunca = 'never' in value.end;
  const datas = inicio && !erro ? datasDaRecorrencia(inicio, value) : [];

  const trocarUnidade = (unit: Unidade) => {
    const base = { every: value.every, unit, end: value.end };
    if (unit === 'week') {
      const [a = 0, m = 1, d = 1] = (inicio ?? '').split('-').map(Number);
      const hoje = inicio ? new Date(a, m - 1, d) : new Date();
      onChange({ ...base, weekdays: [hoje.getDay()] });
    } else onChange(unit === 'month' ? { ...base, monthly: 'day' } : base);
  };

  const alternarDia = (dia: number) => {
    const atuais = value.weekdays ?? [];
    mudar({ weekdays: atuais.includes(dia) ? atuais.filter((d) => d !== dia) : [...atuais, dia].sort() });
  };

  return (
    <div className="space-y-3 text-sm">
      <div className="flex flex-wrap items-center gap-2">
        <label htmlFor={`${id}-n`}>Repetir a cada</label>
        <Input
          id={`${id}-n`} type="number" inputMode="numeric" min={1} max={99}
          value={value.every || ''}
          onChange={(e) => mudar({ every: parseInt(e.target.value) || 0 })}
          className="h-11 w-20 text-center tabular-nums"
        />
        <select aria-label="Unidade da repetição" value={value.unit} onChange={(e) => trocarUnidade(e.target.value as Unidade)} className={campo}>
          {UNIDADES.map((u) => <option key={u.value} value={u.value}>{value.every > 1 ? u.varios : u.um}</option>)}
        </select>
      </div>

      {value.unit === 'week' && (
        <div role="group" aria-label="Dias da semana" className="grid max-w-[17rem] grid-cols-7 gap-1">
          {DIAS_SEMANA.map((nome, dia) => {
            const marcado = value.weekdays?.includes(dia) ?? false;
            return (
              <button
                key={nome} type="button" aria-label={nome} aria-pressed={marcado} title={nome}
                onClick={() => alternarDia(dia)}
                className={cn(
                  'aspect-square w-full rounded-full border text-sm font-semibold uppercase transition-colors',
                  marcado ? 'border-primary bg-primary text-primary-foreground' : 'border-input text-muted-foreground hover:bg-primary/10',
                )}
              >
                {nome.charAt(0)}
              </button>
            );
          })}
        </div>
      )}

      {value.unit === 'month' && (
        <select
          aria-label="Dia da cobrança no mês" value={value.monthly ?? 'day'}
          onChange={(e) => mudar({ monthly: e.target.value as 'day' | 'weekday' })}
          className={cn(campo, 'w-full')}
        >
          <option value="day">{inicio ? `No mesmo dia do mês (dia ${Number(inicio.slice(8, 10))})` : 'No mesmo dia do mês'}</option>
          <option value="weekday">{inicio ? `Na mesma posição (${descreverPosicao(inicio)})` : 'Na mesma posição (ex.: 2ª terça)'}</option>
        </select>
      )}

      <fieldset className="space-y-2">
        <legend className="mb-1 font-medium">Termina</legend>
        <div className="flex flex-wrap items-center gap-2">
          <label className="flex min-h-11 items-center gap-2">
            <input type="radio" name={`${id}-fim`} checked={'count' in value.end} onChange={() => mudar({ end: { count: 12 } })} />
            Após
          </label>
          <Input
            type="number" inputMode="numeric" min={2} max={MAX_COBRANCAS} aria-label="Número de cobranças"
            disabled={porData || nunca}
            value={'count' in value.end ? value.end.count || '' : ''}
            onChange={(e) => mudar({ end: { count: parseInt(e.target.value) || 0 } })}
            className="h-11 w-20 text-center tabular-nums"
          />
          <span className={cn((porData || nunca) && 'text-muted-foreground')}>cobranças</span>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <label className="flex min-h-11 items-center gap-2">
            <input type="radio" name={`${id}-fim`} checked={porData} onChange={() => mudar({ end: { until: '' } })} />
            Em uma data
          </label>
          <Input
            type="date" aria-label="Data em que a repetição termina" disabled={!porData} min={inicio}
            value={'until' in value.end ? value.end.until : ''}
            onChange={(e) => mudar({ end: { until: e.target.value } })}
            className="h-11 w-44"
          />
        </div>
        <label className="flex min-h-11 items-center gap-2">
          <input type="radio" name={`${id}-fim`} checked={nunca} onChange={() => mudar({ end: { never: true } })} />
          Sem término
        </label>
      </fieldset>

      {erro ? (
        <p role="alert" className="text-destructive">{erro}</p>
      ) : (
        <p className="text-xs text-muted-foreground" aria-live="polite">
          {descreverRegra(value, inicio)}
          {datas.length === 1 && '. Só a primeira cobrança cabe até essa data.'}
          {datas.length > 1 && (
            <>
              . Datas: {datas.slice(0, 4).map(dataBR).join(', ')}
              {datas.length > 4 && (nunca ? ' …' : ` … ${dataBR(datas[datas.length - 1]!)}`)}
            </>
          )}
        </p>
      )}
    </div>
  );
}
