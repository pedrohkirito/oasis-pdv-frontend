import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { api } from '@/lib/api';

export interface VariacaoVenda {
  id: string;
  atributos: Record<string, string>;
  preco: number | null;
  estoque: number;
  sku: string | null;
}

export const rotuloVariacao = (variacao: Pick<VariacaoVenda, 'atributos'>) =>
  Object.values(variacao.atributos ?? {}).join(' / ');

export async function buscarVariacoes(productId: string): Promise<VariacaoVenda[]> {
  const { data, error } = await api
    .from('product_variant')
    .select('id, atributos, preco, estoque, sku')
    .eq('product_id', productId)
    .eq('active', true)
    .order('created_at');
  if (error) throw error;
  return ((data ?? []) as VariacaoVenda[]).map((v) => ({
    ...v,
    preco: v.preco == null ? null : Number(v.preco),
    estoque: Number(v.estoque) || 0,
  }));
}

const formatCurrency = (value: number) =>
  new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(value);

/** Monte só quando houver produto a escolher: a seleção nasce vazia a cada abertura. */
export function SeletorVariacao({ nome, preco, variacoes, rotuloConfirmar, permitirSemEstoque = false, onCancelar, onConfirmar }: {
  nome: string;
  preco: number;
  /** `estoque` já deve ser o que ainda pode ser vendido. */
  variacoes: VariacaoVenda[];
  rotuloConfirmar: string;
  /** Orçamento: pode oferecer o que ainda vai chegar; o estoque é conferido na conversão. */
  permitirSemEstoque?: boolean;
  onCancelar: () => void;
  onConfirmar: (variacao: VariacaoVenda) => void;
}) {
  const [selecionada, setSelecionada] = useState<VariacaoVenda | null>(null);
  return (
    <Dialog open onOpenChange={(aberto) => { if (!aberto) onCancelar(); }}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-[420px]">
        <DialogHeader>
          <DialogTitle>Selecione a variação: {nome}</DialogTitle>
        </DialogHeader>
        <div className="space-y-4 py-2">
          {variacoes.length === 0 ? (
            <p className="text-sm text-muted-foreground text-center py-4">
              Este produto não tem variações cadastradas ainda.
            </p>
          ) : (
            <div className="grid gap-2">
              {variacoes.map(v => {
                const semEstoque = v.estoque <= 0;
                const bloqueada = semEstoque && !permitirSemEstoque;
                return (
                  <button
                    key={v.id}
                    type="button"
                    disabled={bloqueada}
                    onClick={() => setSelecionada(v)}
                    className={`flex items-center justify-between w-full px-4 py-3 rounded-lg border text-sm transition-all ${
                      selecionada?.id === v.id
                        ? 'border-primary bg-primary/10 text-primary font-semibold'
                        : bloqueada
                        ? 'border-border bg-muted/30 text-muted-foreground opacity-50 cursor-not-allowed'
                        : 'border-border hover:border-primary/50 hover:bg-muted/40'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <div className="flex flex-wrap gap-1">
                        {Object.entries(v.atributos ?? {}).map(([k, val]) => (
                          <span key={k} className="px-2 py-0.5 bg-muted rounded text-xs font-medium">
                            {val}
                          </span>
                        ))}
                      </div>
                      {v.sku && <span className="text-xs text-muted-foreground font-mono">{v.sku}</span>}
                    </div>
                    <div className="flex flex-col items-end gap-0.5 shrink-0">
                      <span className="font-semibold tabular-nums">{formatCurrency(v.preco ?? preco)}</span>
                      {semEstoque ? (
                        <span className="text-xs text-destructive">Sem estoque</span>
                      ) : (
                        <span className="text-xs text-muted-foreground">{v.estoque} em estoque</span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
        <div className="flex justify-end gap-2 pt-2 border-t">
          <Button variant="outline" onClick={onCancelar}>Cancelar</Button>
          <Button onClick={() => selecionada && onConfirmar(selecionada)} disabled={!selecionada}>
            {rotuloConfirmar}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
