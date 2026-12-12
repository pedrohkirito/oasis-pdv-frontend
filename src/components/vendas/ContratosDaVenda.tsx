import { useCallback, useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { useToast } from '@/hooks/use-toast';
import { useUserRole } from '@/hooks/useUserRole';
import { api } from '@/lib/api';
import { formatarData } from '@/lib/datas';

interface Contrato {
  sale_id: string;
  product_id: string | null;
  service_name: string;
  status: string;
  period_value: number;
  indefinite?: boolean;
  ended_on?: string | null;
  ends_on: string | null;
}

interface Encerramento {
  ended_on: string;
  cancelled: number;
  kept: { id: string; due_on: string; amount: number | string }[];
}

const brl = (valor: number) => valor.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const hojeIso = () => new Date().toLocaleDateString('en-CA');
const contas = (n: number) => (n === 1 ? '1 conta' : `${n} contas`);

/** Contratos recorrentes de uma venda, com o encerramento. Sem acesso ao financeiro, não aparece. */
export function ContratosDaVenda({ saleId, onEncerrados }: {
  saleId: string;
  /** Produtos com contrato encerrado, para o resumo da venda não seguir dizendo "sem término". */
  onEncerrados: (produtos: string[]) => void;
}) {
  const { pode } = useUserRole();
  const { toast } = useToast();
  const [contratos, setContratos] = useState<Contrato[]>([]);
  const [alvo, setAlvo] = useState<Contrato | null>(null);
  const [data, setData] = useState(hojeIso);
  const [previa, setPrevia] = useState<Encerramento | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [gravando, setGravando] = useState(false);

  const carregar = useCallback(async () => {
    const { data: lista } = await api.rpc('list_service_contracts', { p_status: 'todos' });
    const daVenda = ((lista ?? []) as Contrato[]).filter((c) => c.sale_id === saleId);
    setContratos(daVenda);
    onEncerrados(daVenda.filter((c) => c.ended_on && c.product_id).map((c) => c.product_id!));
  }, [saleId, onEncerrados]);
  useEffect(() => { void carregar(); }, [carregar]);

  const chamar = useCallback(
    (contrato: Contrato, ensaio: boolean) =>
      api.rpc('end_service_contract', { p_sale_id: saleId, p_product_id: contrato.product_id, p_end_on: data, p_dry_run: ensaio }),
    [saleId, data],
  );

  // A confirmação mostra o que o servidor vai fazer, sem gravar.
  useEffect(() => {
    setPrevia(null);
    setErro(null);
    if (!alvo || !data) return;
    if (data < hojeIso()) { setErro('Escolha hoje ou uma data futura.'); return; }
    let atual = true;
    void chamar(alvo, true).then(({ data: retorno, error }) => {
      if (!atual) return;
      if (error) setErro(error.message);
      else setPrevia(retorno as Encerramento);
    });
    return () => { atual = false; };
  }, [alvo, data, chamar]);

  const encerrar = async () => {
    if (!alvo) return;
    setGravando(true);
    const { data: retorno, error } = await chamar(alvo, false);
    setGravando(false);
    if (error) { setErro(error.message); return; }
    const feito = retorno as Encerramento;
    toast({ title: 'Contrato encerrado', description: `${contas(feito.cancelled)} cancelada${feito.cancelled === 1 ? '' : 's'}.` });
    setAlvo(null);
    void carregar();
  };

  if (contratos.length === 0) return null;
  const podeEncerrar = pode('contas_receber', 'edit');

  return (
    <div className="space-y-2 border-t border-border p-3 text-sm">
      <p className="font-semibold">{contratos.length === 1 ? 'Contrato recorrente' : 'Contratos recorrentes'}</p>
      {contratos.map((c) => (
        <div key={`${c.product_id}-${c.service_name}`} className="flex flex-wrap items-center justify-between gap-2">
          <div className="min-w-0">
            <p className="font-medium">{c.service_name}</p>
            <p className="text-xs text-muted-foreground">
              <span className="tabular-nums">{brl(c.period_value)}</span> por período ·{' '}
              {c.ended_on ? `encerrado em ${formatarData(c.ended_on)}`
                : c.indefinite ? 'sem término'
                : c.ends_on ? `${c.status === 'ativo' ? 'até' : 'terminou em'} ${formatarData(c.ends_on)}`
                : 'cancelado'}
            </p>
          </div>
          {podeEncerrar && c.status === 'ativo' && !c.ended_on && c.product_id && (
            <Button type="button" variant="outline" size="sm" className="min-h-11 sm:min-h-9" onClick={() => { setData(hojeIso()); setAlvo(c); }}>
              Encerrar contrato
            </Button>
          )}
        </div>
      ))}

      <Dialog open={!!alvo} onOpenChange={(aberto) => { if (!aberto && !gravando) setAlvo(null); }}>
        <DialogContent className="max-h-[90vh] w-[calc(100%-2rem)] max-w-md overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Encerrar contrato</DialogTitle>
            <DialogDescription>
              {alvo?.service_name}: as próximas cobranças com vencimento depois desta data são canceladas. A conta da própria venda continua. Não dá para reabrir.
            </DialogDescription>
          </DialogHeader>
          <label className="space-y-1 text-sm font-medium">
            <span>Encerrar em</span>
            <Input type="date" min={hojeIso()} value={data} onChange={(e) => setData(e.target.value)} className="h-11" />
          </label>
          <div aria-live="polite" className="text-sm">
            {erro ? <p role="alert" className="text-destructive">{erro}</p>
              : !previa ? <p className="text-muted-foreground">Calculando…</p>
              : (
                <>
                  <p>{previa.cancelled === 0 ? 'Nenhuma conta será cancelada.' : `${contas(previa.cancelled)} em aberto ${previa.cancelled === 1 ? 'será cancelada' : 'serão canceladas'}.`}</p>
                  {previa.kept.length > 0 && (
                    <div className="mt-2 text-muted-foreground">
                      <p>{previa.kept.length === 1 ? 'Esta continua, por ter cobrança ou baixa:' : 'Estas continuam, por terem cobrança ou baixa:'}</p>
                      <ul className="mt-1 tabular-nums">
                        {previa.kept.map((k) => <li key={k.id}>{formatarData(k.due_on)} · {brl(Number(k.amount))}</li>)}
                      </ul>
                    </div>
                  )}
                </>
              )}
          </div>
          <DialogFooter className="gap-2">
            <Button type="button" variant="outline" disabled={gravando} onClick={() => setAlvo(null)}>Manter contrato</Button>
            <Button type="button" variant="destructive" disabled={!previa || gravando} onClick={encerrar}>
              {gravando ? 'Encerrando…' : 'Encerrar contrato'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
