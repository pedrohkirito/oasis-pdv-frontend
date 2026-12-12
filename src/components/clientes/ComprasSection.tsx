import { useCallback, useEffect, useState } from 'react';
import { ChevronDown, Loader2, ShoppingBag } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { brl, clientesApi, dataBR, type Compra } from '@/lib/clientes';
import { cn } from '@/lib/utils';
import { SecaoCliente } from './SecaoCliente';

const POR_PAGINA = 20;

function CompraLinha({ compra }: { compra: Compra }) {
  const [aberta, setAberta] = useState(false);
  const cancelada = compra.status === 'cancelada';
  const pagamento = compra.formaPagamento
    ? `${compra.formaPagamento}${compra.parcelas > 1 ? ` · ${compra.parcelas}x` : ''}`
    : '—';

  return (
    <div className={cn('rounded-xl border bg-background/60', cancelada && 'opacity-60')}>
      <button
        type="button"
        onClick={() => setAberta(a => !a)}
        aria-expanded={aberta}
        className="w-full grid grid-cols-2 sm:grid-cols-[110px_1fr_110px_110px_24px] items-center gap-x-4 gap-y-1 px-4 py-3 text-left text-sm hover:bg-primary/[0.03] rounded-xl"
      >
        <span className="font-medium">{dataBR(compra.data)}</span>
        <span className="text-muted-foreground truncate sm:order-none order-last col-span-2 sm:col-span-1">
          {pagamento}
          {cancelada && <span className="ml-2 text-[11px] font-semibold text-destructive">Cancelada</span>}
        </span>
        <span className="text-right sm:text-left text-xs text-muted-foreground">
          {compra.desconto > 0 ? `Desconto ${brl(compra.desconto)}` : 'Sem desconto'}
        </span>
        <span className="text-right font-bold" style={{ color: 'var(--titulo)' }}>{brl(compra.valorTotal)}</span>
        <ChevronDown className={cn('hidden sm:block h-4 w-4 text-muted-foreground transition-transform', aberta && 'rotate-180')} />
      </button>
      {aberta && (
        <div className="border-t px-4 py-3">
          {compra.itens.length === 0 ? (
            <p className="text-xs text-muted-foreground">{compra.resumoProdutos || 'Sem itens registrados.'}</p>
          ) : (
            <table className="w-full text-xs">
              <thead>
                <tr className="text-left text-muted-foreground">
                  <th className="py-1 font-medium">Produto</th>
                  <th className="py-1 font-medium text-right">Qtd.</th>
                  <th className="py-1 font-medium text-right">Unitário</th>
                  <th className="py-1 font-medium text-right">Desconto</th>
                  <th className="py-1 font-medium text-right">Subtotal</th>
                </tr>
              </thead>
              <tbody>
                {compra.itens.map(item => (
                  <tr key={item.id} className="border-t border-dashed">
                    <td className="py-1.5">
                      {item.produto}
                      {item.variacao && <span className="text-muted-foreground"> · {item.variacao}</span>}
                    </td>
                    <td className="py-1.5 text-right">{item.quantidade.toLocaleString('pt-BR')}</td>
                    <td className="py-1.5 text-right">{brl(item.precoUnitario)}</td>
                    <td className="py-1.5 text-right">{item.desconto > 0 ? brl(item.desconto) : '—'}</td>
                    <td className="py-1.5 text-right font-medium">{brl(item.subtotal)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          {(compra.vendedor || compra.valorBruto !== compra.valorTotal) && (
            <div className="flex flex-wrap justify-end gap-x-6 gap-y-1 mt-2 pt-2 border-t text-xs text-muted-foreground">
              {compra.vendedor && <span>Vendedor: {compra.vendedor}</span>}
              {compra.valorBruto !== compra.valorTotal && <span>Valor bruto: {brl(compra.valorBruto)}</span>}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export function ComprasSection({ clienteId }: { clienteId: string }) {
  const [compras, setCompras] = useState<Compra[] | null>(null);
  const [total, setTotal] = useState(0);
  const [pagina, setPagina] = useState(1);
  const [carregando, setCarregando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  const carregar = useCallback(async (p: number) => {
    setCarregando(true);
    try {
      const r = await clientesApi.compras(clienteId, p, POR_PAGINA);
      setCompras(atual => (p === 1 || !atual ? r.compras : [...atual, ...r.compras]));
      setTotal(r.total);
      setPagina(p);
      setErro(null);
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Não foi possível carregar as compras.');
    } finally {
      setCarregando(false);
    }
  }, [clienteId]);

  useEffect(() => { carregar(1); }, [carregar]);

  return (
    <SecaoCliente
      icon={ShoppingBag}
      titulo="Compras realizadas"
      subtitulo={compras && total > 0 ? `${total} compra${total !== 1 ? 's' : ''}` : undefined}
    >
      {erro ? (
        <p className="text-sm text-destructive">{erro}</p>
      ) : compras === null ? (
        <div className="flex justify-center py-8"><Loader2 className="h-5 w-5 animate-spin text-muted-foreground" /></div>
      ) : compras.length === 0 ? (
        <p className="text-sm text-muted-foreground py-6 text-center">Nenhuma compra registrada para este cliente.</p>
      ) : (
        <div className="flex flex-col gap-2">
          {compras.map(c => <CompraLinha key={c.id} compra={c} />)}
          {compras.length < total && (
            <Button variant="outline" className="self-center mt-2" disabled={carregando} onClick={() => carregar(pagina + 1)}>
              {carregando ? <Loader2 className="h-4 w-4 animate-spin" /> : `Carregar mais (${total - compras.length})`}
            </Button>
          )}
        </div>
      )}
    </SecaoCliente>
  );
}
