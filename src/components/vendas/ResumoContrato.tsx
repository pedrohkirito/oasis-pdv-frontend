import { resumoContrato, type DadosContrato } from '@/lib/contrato';

const brl = (valor: number) => valor.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

/**
 * Serviço recorrente: mostra as próximas cobranças e o total do contrato, além do total da venda.
 * `proximasGravadas` é a soma das contas que já existem: em venda salva, vale ela e não o cálculo.
 */
export function ResumoContrato({ proximasGravadas, ...dados }: DadosContrato & { proximasGravadas?: number | null }) {
  const calculado = resumoContrato(dados);
  if (!calculado) return null;
  // Sem término, as contas gravadas são só os próximos 12 meses: não somam um contrato.
  const semTermino = calculado.semTermino ?? [];
  const temSemFim = semTermino.length > 0;
  const confere = temSemFim || proximasGravadas == null || Math.abs(proximasGravadas - calculado.proximas) < 0.005;
  const proximas = confere ? calculado.proximas : proximasGravadas;
  const temDescontoGeral = dados.antesDoGeral - dados.valorVenda > 0.005;
  return (
    <div className="space-y-1 border-t border-border p-3 text-sm">
      {semTermino.map((linha) => (
        <div key={linha.frequencia} className="flex justify-between gap-3 text-muted-foreground">
          <span>Cobrança sem término ({linha.frequencia.toLowerCase()})</span>
          <span className="tabular-nums">{brl(linha.valor)}</span>
        </div>
      ))}
      {calculado.quantidade > 0 && <div className="flex justify-between gap-3 text-muted-foreground">
        <span>
          Próximas cobranças
          {confere && calculado.valorPeriodo != null && (
            <span className="tabular-nums"> ({calculado.quantidade} de {brl(calculado.valorPeriodo)})</span>
          )}
        </span>
        <span className="tabular-nums">{brl(proximas)}</span>
      </div>}
      <div className="flex justify-between gap-3 font-semibold text-foreground">
        <span>Total do contrato</span>
        <span className="tabular-nums">{temSemFim ? 'Sem término' : brl(dados.valorVenda + proximas)}</span>
      </div>
      <p className="text-xs text-muted-foreground">
        O total da venda inclui só a primeira cobrança dos serviços recorrentes.
        {confere && temDescontoGeral && ' O desconto geral vale em todas as cobranças.'}
      </p>
    </div>
  );
}
