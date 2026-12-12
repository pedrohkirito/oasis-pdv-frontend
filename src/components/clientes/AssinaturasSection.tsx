import { useCallback, useEffect, useState } from 'react';
import { ExternalLink, FileText, Loader2, Lock, Repeat, XCircle } from 'lucide-react';
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import { useToast } from '@/hooks/use-toast';
import { asaas, podeCancelarCobranca } from '@/lib/asaas';
import { abrirUrlExterna } from '@/lib/abrirUrl';
import { labelRecorrencia } from '@/lib/servicos';
import {
  brl,
  clientesApi,
  dataBR,
  SITUACAO_BOLETO,
  type Assinatura,
  type Boleto,
  type ClienteResposta,
} from '@/lib/clientes';
import { SecaoCliente } from './SecaoCliente';

interface Props {
  clienteId: string;
  permissoes: ClienteResposta['permissoes'];
  clienteTemDocumento: boolean;
  /** Sem integração com o Asaas, a lista mostra só as parcelas e a situação, sem ações de boleto. */
  asaasConfigurado: boolean;
}

const STATUS_ASSINATURA: Record<Assinatura['status'], { label: string; color: string; bg: string }> = {
  ativa: { label: 'Ativa', color: '#10B981', bg: 'rgba(16,185,129,0.1)' },
  encerrada: { label: 'Encerrada', color: '#6B7280', bg: 'rgba(107,114,128,0.1)' },
  cancelada: { label: 'Cancelada', color: '#EF4444', bg: 'rgba(239,68,68,0.1)' },
};

function Pill({ label, color, bg }: { label: string; color: string; bg: string }) {
  return (
    <span className="inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-semibold whitespace-nowrap" style={{ color, background: bg }}>
      {label}
    </span>
  );
}

export function AssinaturasSection({ clienteId, permissoes, clienteTemDocumento, asaasConfigurado }: Props) {
  const { toast } = useToast();
  const [assinaturas, setAssinaturas] = useState<Assinatura[] | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState<string | null>(null);
  const [cancelando, setCancelando] = useState<Boleto | null>(null);

  const carregar = useCallback(async () => {
    try {
      const r = await clientesApi.assinaturas(clienteId);
      setAssinaturas(r.assinaturas);
      setErro(null);
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Não foi possível carregar as assinaturas.');
    }
  }, [clienteId]);

  useEffect(() => { carregar(); }, [carregar]);

  const falha = (e: unknown) =>
    toast({ title: 'Erro', description: e instanceof Error ? e.message : 'Falha na operação', variant: 'destructive' });

  const gerar = async (b: Boleto) => {
    setOcupado(b.contaReceberId);
    try {
      await asaas.gerarCobranca(b.contaReceberId);
      toast({ title: 'Boleto gerado no Asaas' });
      await carregar();
    } catch (e) { falha(e); } finally { setOcupado(null); }
  };

  const cancelar = async (b: Boleto) => {
    setCancelando(null);
    setOcupado(b.contaReceberId);
    try {
      await asaas.cancelarCobranca(b.contaReceberId);
      toast({ title: 'Boleto cancelado' });
      await carregar();
    } catch (e) { falha(e); } finally { setOcupado(null); }
  };

  const abrir = (b: Boleto) => {
    const url = b.cobranca?.bankSlipUrl ?? b.cobranca?.invoiceUrl;
    if (!abrirUrlExterna(url)) {
      toast({ title: 'Não foi possível abrir o boleto', description: 'O link do Asaas não está disponível.', variant: 'destructive' });
    }
  };

  return (
    <SecaoCliente icon={Repeat} titulo="Assinaturas" subtitulo="Serviços recorrentes vendidos a este cliente">
      {erro ? (
        <p className="text-sm text-destructive">{erro}</p>
      ) : assinaturas === null ? (
        <div className="flex justify-center py-8"><Loader2 className="h-5 w-5 animate-spin text-muted-foreground" /></div>
      ) : assinaturas.length === 0 ? (
        <p className="text-sm text-muted-foreground py-6 text-center">Nenhuma assinatura. Vender um serviço recorrente para este cliente cria uma.</p>
      ) : (
        <div className="flex flex-col gap-5">
          {assinaturas.map(a => (
            <div key={a.vendaId} className="rounded-xl border bg-background/60">
              <div className="flex flex-wrap items-start justify-between gap-3 p-4">
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-semibold">{a.servicos.map(s => s.nome).join(' + ')}</span>
                    <Pill {...STATUS_ASSINATURA[a.status]} />
                  </div>
                  <p className="text-xs text-muted-foreground mt-1">
                    {a.servicos.map(s => `${labelRecorrencia(s.periodicidade)} · ${s.periodos} períodos`).join(' · ')} · Início em {dataBR(a.inicio)}
                  </p>
                </div>
                <div className="text-right">
                  <p className="font-bold" style={{ color: 'var(--titulo)' }}>{brl(a.valorPorPeriodo)}</p>
                  <p className="text-xs text-muted-foreground">por período</p>
                </div>
              </div>

              {a.resumo && (
                <div className="flex flex-wrap gap-x-6 gap-y-1 border-t px-4 py-2 text-xs text-muted-foreground">
                  <span><strong className="text-foreground">{a.resumo.pagos}</strong> de {a.resumo.total} pagos</span>
                  {a.resumo.vencidos > 0 && <span style={{ color: '#EF4444' }}><strong>{a.resumo.vencidos}</strong> vencido{a.resumo.vencidos > 1 ? 's' : ''}</span>}
                  {a.resumo.proximoVencimento && <span>Próximo vencimento: <strong className="text-foreground">{dataBR(a.resumo.proximoVencimento)}</strong></span>}
                </div>
              )}

              <div className="border-t">
                {!permissoes.verBoletos || a.boletos === null ? (
                  <p className="flex items-center gap-2 px-4 py-3 text-xs text-muted-foreground">
                    <Lock className="h-3.5 w-3.5" /> Os boletos aparecem para quem tem acesso ao financeiro.
                  </p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="text-left text-xs text-muted-foreground">
                          <th className="px-4 py-2 font-medium">Parcela</th>
                          <th className="px-4 py-2 font-medium">Vencimento</th>
                          <th className="px-4 py-2 font-medium text-right">Valor</th>
                          <th className="px-4 py-2 font-medium">Situação</th>
                          {asaasConfigurado && <th className="px-4 py-2 font-medium text-right">Boleto</th>}
                        </tr>
                      </thead>
                      <tbody>
                        {a.boletos.map(b => {
                          const emAberto = b.situacao === 'pendente' || b.situacao === 'vencido';
                          const podeGerar = permissoes.gerarBoleto && emAberto && !b.cobranca && b.temCliente;
                          const podeCancelar = permissoes.cancelarBoleto && !!b.cobranca && podeCancelarCobranca(b.cobranca);
                          const link = b.cobranca && (b.cobranca.bankSlipUrl || b.cobranca.invoiceUrl);
                          return (
                            <tr key={b.contaReceberId} className="border-t">
                              <td className="px-4 py-2.5">
                                <span className="whitespace-nowrap" title={b.descricao}>{b.parcela}</span>
                              </td>
                              <td className="px-4 py-2.5 whitespace-nowrap">{dataBR(b.vencimento)}</td>
                              <td className="px-4 py-2.5 text-right whitespace-nowrap font-medium">{brl(b.valor)}</td>
                              <td className="px-4 py-2.5">
                                <div className="flex items-center gap-1.5 flex-wrap">
                                  <Pill {...SITUACAO_BOLETO[b.situacao]} />
                                  {asaasConfigurado && !b.cobranca && emAberto && <span className="text-[11px] text-muted-foreground">sem boleto</span>}
                                </div>
                              </td>
                              {asaasConfigurado && (
                                <td className="px-4 py-2.5">
                                  <div className="flex justify-end gap-1">
                                    {ocupado === b.contaReceberId ? (
                                      <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
                                    ) : (
                                      <>
                                        {podeGerar && (
                                          <Button
                                            size="sm"
                                            variant="outline"
                                            className="h-7 text-xs"
                                            disabled={!clienteTemDocumento}
                                            title={clienteTemDocumento ? undefined : 'Cadastre o CPF/CNPJ do cliente: o Asaas exige para cobrar.'}
                                            onClick={() => gerar(b)}
                                          >
                                            <FileText className="h-3.5 w-3.5 mr-1" /> Gerar boleto
                                          </Button>
                                        )}
                                        {link && (
                                          <Button size="sm" variant="ghost" className="h-7 text-xs" onClick={() => abrir(b)}>
                                            <ExternalLink className="h-3.5 w-3.5 mr-1" /> Abrir
                                          </Button>
                                        )}
                                        {podeCancelar && (
                                          <Button size="sm" variant="ghost" className="h-7 text-xs text-destructive" onClick={() => setCancelando(b)}>
                                            <XCircle className="h-3.5 w-3.5 mr-1" /> Cancelar
                                          </Button>
                                        )}
                                      </>
                                    )}
                                  </div>
                                </td>
                              )}
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                    {!asaasConfigurado && (
                      <p className="border-t px-4 py-2.5 text-xs text-muted-foreground">
                        A integração com o Asaas não está configurada: as ações de boleto aparecem depois de configurá-la.
                      </p>
                    )}
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      <AlertDialog open={!!cancelando} onOpenChange={o => { if (!o) setCancelando(null); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Cancelar boleto?</AlertDialogTitle>
            <AlertDialogDescription>
              A cobrança de {cancelando ? brl(cancelando.valor) : ''} com vencimento em {dataBR(cancelando?.vencimento)} será cancelada no Asaas.
              A parcela continua em aberto e pode ganhar um boleto novo.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <Button variant="outline" onClick={() => cancelando && cancelar(cancelando)}>Sim, cancelar boleto</Button>
            <Button onClick={() => setCancelando(null)}>Não, manter</Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </SecaoCliente>
  );
}
