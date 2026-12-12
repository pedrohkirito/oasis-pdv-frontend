import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { calcularServico, type OpcaoServico, type RetratoServico } from '@/lib/servicos';

export interface ServicoAConfigurar {
  nome: string;
  preco: number;
  opcoes: OpcaoServico[];
}

const brl = (v: number) => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

/** Montado só quando há o que configurar, então o estado começa zerado a cada abertura. */
export function ConfiguradorServico({
  servico,
  onCancelar,
  onConfirmar,
}: {
  servico: ServicoAConfigurar;
  onCancelar: () => void;
  onConfirmar: (retrato: RetratoServico, precoUnitario: number) => void;
}) {
  const [quantidades, setQuantidades] = useState<Record<string, number>>(() =>
    Object.fromEntries(servico.opcoes.filter((o) => o.kind === 'per_unit').map((o) => [o.id, o.included_quantity])),
  );
  const { retrato, precoUnitario } = calcularServico(servico.preco, servico.opcoes, quantidades);
  const definir = (id: string, valor: number) => setQuantidades((q) => ({ ...q, [id]: valor }));

  return (
    <Dialog open onOpenChange={(aberto) => !aberto && onCancelar()}>
      <DialogContent className="sm:max-w-[440px] max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{servico.nome}</DialogTitle>
        </DialogHeader>
        <p className="text-sm text-muted-foreground">Preço base: {brl(Number(servico.preco))}</p>
        <div className="space-y-3">
          {servico.opcoes.map((o) =>
            o.kind === 'per_unit' ? (
              <label key={o.id} className="flex items-center justify-between gap-3 text-sm">
                <span>
                  {o.name}
                  <span className="block text-xs text-muted-foreground">
                    {brl(Number(o.price))} por unidade
                    {o.included_quantity > 0 && `, ${o.included_quantity} na base`}
                  </span>
                </span>
                <Input
                  type="number"
                  min="0"
                  step="1"
                  className="w-20 text-right"
                  value={quantidades[o.id] ?? 0}
                  onChange={(e) => definir(o.id, Math.max(0, Math.trunc(Number(e.target.value) || 0)))}
                />
              </label>
            ) : (
              <label key={o.id} className="flex items-center gap-2 text-sm">
                <input type="checkbox" checked={!!quantidades[o.id]} onChange={(e) => definir(o.id, e.target.checked ? 1 : 0)} />
                <span className="flex-1">{o.name}</span>
                <span className="text-muted-foreground">+ {brl(Number(o.price))}</span>
              </label>
            ),
          )}
        </div>
        <div className="flex items-center justify-between border-t pt-3">
          <span className="font-semibold">Total: {brl(precoUnitario)}</span>
          <div className="flex gap-2">
            <Button type="button" variant="outline" onClick={onCancelar}>Cancelar</Button>
            <Button type="button" onClick={() => onConfirmar(retrato, precoUnitario)}>Adicionar</Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
