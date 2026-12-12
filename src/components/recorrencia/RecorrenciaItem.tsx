import { useState } from 'react';
import { Repeat } from 'lucide-react';
import { RecorrenciaEditor } from './RecorrenciaEditor';
import { descreverRegra, regraDoTipo, validarRegra, type ItemRecorrente, type RegraRecorrencia } from '@/lib/recorrencia';
import { labelRecorrencia } from '@/lib/servicos';

interface Props {
  item: ItemRecorrente;
  /** 1º vencimento; vazio no orçamento, que ainda não tem. */
  inicio: string;
  onChange: (parte: Pick<ItemRecorrente, 'recurrence_rule' | 'recurrence_periods'>) => void;
  /** Regra do cadastro, para desfazer uma personalização. */
  regraDoCadastro?: RegraRecorrencia | null;
  /** Orçamento guarda só a regra: os quatro tipos antigos não têm quantidade própria. */
  semQuantidade?: boolean;
}

const link = 'min-h-8 font-semibold text-primary underline-offset-2 hover:underline';

/** Repetição de um serviço na venda ou no orçamento. */
export function RecorrenciaItem({ item, inicio, onChange, regraDoCadastro, semQuantidade }: Props) {
  const [aberto, setAberto] = useState(false);
  const regra = item.recurrence_rule;
  const personalizar = () => {
    onChange({ recurrence_rule: regraDoCadastro ?? regraDoTipo(item.recurrence_kind, item.recurrence_periods ?? 12), recurrence_periods: item.recurrence_periods });
    setAberto(true);
  };
  const voltar = () => {
    // Sem a quantidade, o servidor mantém a regra gravada (inclusive a sem término).
    onChange({ recurrence_rule: regraDoCadastro ?? null, recurrence_periods: item.recurrence_periods ?? 1 });
    setAberto(false);
  };

  return (
    <div className="mt-1 space-y-2 text-xs">
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
        <Repeat className="h-3 w-3 shrink-0 text-primary" />
        {regra ? (
          <>
            <span className={validarRegra(regra, inicio || undefined) ? 'text-destructive' : undefined}>{descreverRegra(regra, inicio || undefined)}</span>
            <button type="button" className={link} aria-expanded={aberto} onClick={() => setAberto(!aberto)}>
              {aberto ? 'Fechar' : 'Alterar repetição'}
            </button>
          </>
        ) : (
          <>
            {semQuantidade ? (
              <span>Cobrança {labelRecorrencia(item.recurrence_kind).toLowerCase()}</span>
            ) : (
              <label className="flex items-center gap-1.5 whitespace-nowrap">
                Cobrar por
                <input
                  type="number" min={1} max={120}
                  value={item.recurrence_periods ?? 1}
                  onChange={(e) => onChange({ recurrence_rule: null, recurrence_periods: Math.max(1, Math.min(120, parseInt(e.target.value) || 1)) })}
                  className="w-14 rounded-md border border-input bg-background px-1 py-0.5 text-center tabular-nums"
                />
                períodos ({labelRecorrencia(item.recurrence_kind).toLowerCase()})
              </label>
            )}
            <button type="button" className={link} onClick={personalizar}>Personalizar</button>
          </>
        )}
      </div>
      {regra && aberto && (
        <div className="rounded-xl border border-border p-3">
          <RecorrenciaEditor value={regra} inicio={inicio || undefined} onChange={(r) => onChange({ recurrence_rule: r, recurrence_periods: item.recurrence_periods })} />
          {(!regraDoCadastro || JSON.stringify(regra) !== JSON.stringify(regraDoCadastro)) && (
            <button type="button" className={link} onClick={voltar}>Voltar ao padrão do serviço</button>
          )}
        </div>
      )}
    </div>
  );
}
