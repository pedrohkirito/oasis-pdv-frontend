import { resumoContrato, type ItemContrato } from '@/lib/contrato';

const brl = (valor: number) => valor.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

/** Serviço recorrente: mostra as próximas cobranças e o total do contrato, além do total da venda. */
export function ResumoContrato({ valorVenda, itens, descontoGeral = 0 }: {
  valorVenda: number;
  itens: ItemContrato[];
  descontoGeral?: number;
}) {
  const resumo = resumoContrato(valorVenda, itens);
  if (!resumo) return null;
  return (
    <div className="space-y-1 border-t border-border p-3 text-sm">
      <div className="flex justify-between gap-3 text-muted-foreground">
        <span>Próximas cobranças</span>
        <span className="tabular-nums">{brl(resumo.proximas)}</span>
      </div>
      <div className="flex justify-between gap-3 font-semibold text-foreground">
        <span>Total do contrato</span>
        <span className="tabular-nums">{brl(resumo.total)}</span>
      </div>
      <p className="text-xs text-muted-foreground">
        O total da venda inclui só o primeiro período dos serviços recorrentes.
        {descontoGeral > 0 && ' O desconto geral vale apenas para ele.'}
      </p>
    </div>
  );
}
