import { useCallback, useEffect, useState } from 'react';
import { Copy, ExternalLink, Loader2, QrCode } from 'lucide-react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { brutoDaConta } from '@/lib/contas-receber';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { useToast } from '@/hooks/use-toast';
import { asaas, cobrancaAtiva, podeCancelarCobranca, statusCobranca, STATUS_CONTESTADOS, type CobrancaAsaasDetalhe } from '@/lib/asaas';
import type { ContaReceber } from '@/hooks/useContasReceber';

const brl = (v: number) => new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(v);
const dataBR = (s: string) => s.slice(0, 10).split('-').reverse().join('/');

interface Props {
  conta: ContaReceber | null;
  /** null = ainda desconhecido; false = cliente sem CPF/CNPJ. */
  clienteTemDocumento: boolean | null;
  onOpenChange: (open: boolean) => void;
  /** Chamado após gerar/cancelar para a listagem refazer o fetch. */
  onChanged: () => void;
}

export function podeGerarCobranca(conta: Pick<ContaReceber, 'status'>) {
  return conta.status !== 'recebido' && conta.status !== 'cancelado';
}

export default function CobrancaAsaasDialog({ conta, clienteTemDocumento, onOpenChange, onChanged }: Props) {
  const { toast } = useToast();
  const [cobranca, setCobranca] = useState<CobrancaAsaasDetalhe | null>(null);
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [mostrarQr, setMostrarQr] = useState(false);
  const [confirmarCancelamento, setConfirmarCancelamento] = useState(false);

  const erro = useCallback(
    (e: unknown) => toast({ title: 'Erro', description: e instanceof Error ? e.message : 'Falha na operação', variant: 'destructive' }),
    [toast],
  );

  const contaId = conta?.id;
  useEffect(() => {
    setCobranca(null);
    setMostrarQr(false);
    setConfirmarCancelamento(false);
    if (!contaId) return;
    let ativo = true;
    setLoading(true);
    asaas.obterCobranca(contaId)
      .then(c => { if (ativo) setCobranca(c); })
      .catch(e => { if (ativo) erro(e); })
      .finally(() => { if (ativo) setLoading(false); });
    return () => { ativo = false; };
  }, [contaId, erro]);

  const copiar = async (texto: string, nome: string) => {
    try {
      await navigator.clipboard.writeText(texto);
      toast({ title: `${nome} copiado` });
    } catch {
      toast({ title: 'Não foi possível copiar', variant: 'destructive' });
    }
  };

  const gerar = async () => {
    if (!conta) return;
    setBusy(true);
    try {
      await asaas.gerarCobranca(conta.id);
      setCobranca(await asaas.obterCobranca(conta.id));
      toast({ title: 'Cobrança gerada' });
      onChanged();
    } catch (e) { erro(e); } finally { setBusy(false); }
  };

  const cancelar = async () => {
    if (!conta) return;
    setBusy(true);
    try {
      await asaas.cancelarCobranca(conta.id);
      setCobranca(await asaas.obterCobranca(conta.id));
      toast({ title: 'Cobrança cancelada' });
      onChanged();
    } catch (e) { erro(e); } finally { setBusy(false); }
  };

  const ativa = cobrancaAtiva(cobranca);
  const st = cobranca ? statusCobranca(cobranca.status) : null;
  const semCliente = !conta?.customer_id;
  const semDoc = clienteTemDocumento === false;
  const bloqueado = semCliente || semDoc || !conta || !podeGerarCobranca(conta);

  const btn = (primario: boolean): React.CSSProperties => ({
    padding: '8px 14px', fontSize: 13, fontWeight: 600, borderRadius: 10, cursor: busy ? 'default' : 'pointer',
    fontFamily: 'Gilroy', display: 'inline-flex', alignItems: 'center', gap: 6,
    border: primario ? 'none' : '1px solid rgba(142,95,207,0.25)',
    background: primario ? 'linear-gradient(135deg, #47118F, #8E5FCF)' : 'transparent',
    color: primario ? '#fff' : '#6B7280',
    opacity: busy ? 0.6 : 1,
  });

  return (
    <Dialog open={!!conta} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[460px]">
        <DialogHeader><DialogTitle>Cobrança Asaas</DialogTitle></DialogHeader>
        {conta && (
          <div className="flex flex-col gap-3 text-sm">
            <div className="rounded-xl border p-3">
              <p className="font-semibold">{conta.customer_name || '—'}</p>
              <p className="text-muted-foreground text-xs">{conta.descricao}</p>
              <p className="mt-1 text-xs">Valor: <strong>{brl(brutoDaConta(conta))}</strong> · Venc.: {dataBR(conta.due_on)}</p>
            </div>

            {!loading && (conta.status === 'recebido' || conta.status === 'recebido_parcial') && (
              <div className="flex items-center justify-between text-xs">
                <span className="text-muted-foreground">Recebido líquido</span>
                <strong style={{ color: '#10B981' }}>{brl(Number(conta.received_amount || 0))}</strong>
              </div>
            )}

            {!loading && cobranca?.estornos && cobranca.estornos.length > 0 && (
              <div className="rounded-lg border p-3 text-xs" style={{ borderColor: 'rgba(59,130,246,0.25)', background: 'rgba(59,130,246,0.05)' }}>
                <div className="flex items-center justify-between">
                  <span className="font-semibold" style={{ color: '#3B82F6' }}>Estornos</span>
                  <span className="text-muted-foreground">Total {brl(Number(cobranca.valorEstornado ?? cobranca.estornos.reduce((s, e) => s + Number(e.valor), 0)))}</span>
                </div>
                <ul className="mt-2 space-y-1">
                  {cobranca.estornos.map(e => (
                    <li key={`${e.asaasPaymentId}-${e.registradoEm}`} className="flex justify-between gap-2">
                      <span>Estornado {brl(Number(e.valor))} em {dataBR(e.registradoEm)}</span>
                      <span className="text-muted-foreground">{e.evento === 'PAYMENT_REFUNDED' ? 'Estorno total' : 'Parcial'}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {loading ? (
              <div className="flex justify-center py-6"><Loader2 className="animate-spin" /></div>
            ) : ativa && cobranca && st ? (
              <>
                <div className="flex items-center justify-between">
                  <span className="text-xs text-muted-foreground">Status</span>
                  <span style={{ color: st.color, background: st.bg, borderRadius: 100, padding: '2px 10px', fontSize: 12, fontWeight: 700 }}>{st.label}</span>
                </div>
                <div className="flex flex-wrap gap-2">
                  {cobranca.invoiceUrl && (
                    <>
                      <button style={btn(false)} onClick={() => copiar(cobranca.invoiceUrl!, 'Link')}><Copy size={14} />Copiar link</button>
                      <a style={{ ...btn(false), textDecoration: 'none' }} href={cobranca.invoiceUrl} target="_blank" rel="noopener noreferrer"><ExternalLink size={14} />Abrir</a>
                    </>
                  )}
                  {cobranca.pix && (
                    <>
                      <button style={btn(false)} onClick={() => copiar(cobranca.pix!.payload, 'Pix copia e cola')}><Copy size={14} />Copiar Pix</button>
                      <button style={btn(false)} onClick={() => setMostrarQr(v => !v)}><QrCode size={14} />QR Code</button>
                    </>
                  )}
                </div>
                {mostrarQr && cobranca.pix && (
                  <div className="flex flex-col items-center gap-1">
                    <img alt="QR Code Pix" width={200} height={200} src={`data:image/png;base64,${cobranca.pix.encodedImage}`} />
                    <span className="text-xs text-muted-foreground">Válido até {dataBR(cobranca.pix.expirationDate)}</span>
                  </div>
                )}
                {!cobranca.pix && <p className="text-xs text-muted-foreground">Pix ainda não disponível: o cliente escolhe a forma de pagamento no link.</p>}
                <p className="text-xs text-muted-foreground">A baixa é automática quando o Asaas confirma o pagamento.</p>
                {STATUS_CONTESTADOS.has(cobranca.status) && (
                  <p className="text-xs text-red-500">O pagamento foi contestado pelo cliente. Acompanhe a disputa pelo painel do Asaas.</p>
                )}
                {podeCancelarCobranca(cobranca) && (
                  <div className="flex justify-end">
                    <button style={{ ...btn(false), color: '#EF4444', borderColor: 'rgba(239,68,68,0.3)' }} disabled={busy} onClick={() => setConfirmarCancelamento(true)}>Cancelar cobrança</button>
                  </div>
                )}
              </>
            ) : conta.status === 'recebido' ? (
              <p className="text-xs text-muted-foreground">
                {cobranca && st ? `Cobrança ${st.label.toLowerCase()}. ` : 'Esta conta não tem cobrança no Asaas. '}
                A conta já está recebida.
              </p>
            ) : (
              <>
                {cobranca && st && <p className="text-xs text-muted-foreground">A cobrança anterior foi {st.label.toLowerCase()}. Você pode gerar outra.</p>}
                {semCliente && <p className="text-xs text-red-500">A conta precisa de um cliente cadastrado para gerar cobrança.</p>}
                {!semCliente && semDoc && <p className="text-xs text-red-500">O cliente precisa de CPF/CNPJ cadastrado (exigência do Asaas).</p>}
                <div className="flex justify-end">
                  <button style={{ ...btn(true), opacity: bloqueado || busy ? 0.5 : 1 }} disabled={bloqueado || busy} onClick={gerar}>
                    {busy && <Loader2 size={14} className="animate-spin" />}Gerar cobrança
                  </button>
                </div>
              </>
            )}
          </div>
        )}
        <AlertDialog open={confirmarCancelamento} onOpenChange={setConfirmarCancelamento}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Cancelar esta cobrança?</AlertDialogTitle>
              <AlertDialogDescription>
                A cobrança de {brl(conta ? brutoDaConta(conta) : 0)} de {conta?.customer_name || 'cliente sem nome'} será cancelada no Asaas, e o link e o Pix já enviados deixam de funcionar.
                A conta a receber continua aberta, e você pode gerar outra cobrança depois.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Manter cobrança</AlertDialogCancel>
              <AlertDialogAction className="bg-destructive text-destructive-foreground hover:bg-destructive/90" onClick={cancelar}>
                Cancelar cobrança
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </DialogContent>
    </Dialog>
  );
}
