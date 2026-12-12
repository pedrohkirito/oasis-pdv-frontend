import { Plus, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import type { OpcaoServico } from '@/lib/servicos';

const SECOES = [
  {
    kind: 'per_unit' as const,
    titulo: 'Cobrança por item',
    ajuda: 'Ex.: quarto, banheiro. Só o que passar da quantidade incluída é cobrado.',
    adicionar: 'Adicionar item',
  },
  {
    kind: 'addon' as const,
    titulo: 'Subserviços opcionais',
    ajuda: 'Ex.: lavagem de janelas. Marcados na venda ou no orçamento.',
    adicionar: 'Adicionar subserviço',
  },
];

export function EditorOpcoes({ opcoes, onChange }: { opcoes: OpcaoServico[]; onChange: (opcoes: OpcaoServico[]) => void }) {
  const alterar = (id: string, campos: Partial<OpcaoServico>) =>
    onChange(opcoes.map((o) => (o.id === id ? { ...o, ...campos } : o)));
  const numero = (valor: string) => Math.max(0, Number(valor) || 0);

  return (
    <div className="space-y-4">
      {SECOES.map((secao) => (
        <div key={secao.kind} className="space-y-2">
          <div>
            <Label>{secao.titulo}</Label>
            <p className="text-xs text-muted-foreground">{secao.ajuda}</p>
          </div>
          {opcoes.filter((o) => o.kind === secao.kind).map((o) => (
            // No celular cada item vira um bloco: nome na largura toda e os valores embaixo.
            <div key={o.id} className="grid gap-2 rounded-xl border border-border p-3 sm:flex sm:items-end sm:rounded-none sm:border-0 sm:p-0">
              <label className="min-w-0 text-xs text-muted-foreground sm:flex-1">
                Nome
                <Input value={o.name} onChange={(e) => alterar(o.id, { name: e.target.value })} />
              </label>
              <div className="flex items-end gap-2">
                <label className="min-w-0 flex-1 text-xs text-muted-foreground sm:w-24 sm:flex-none">
                  {secao.kind === 'per_unit' ? 'Preço/un.' : 'Preço'}
                  <Input type="number" inputMode="decimal" min="0" step="0.01" value={o.price || ''} onChange={(e) => alterar(o.id, { price: numero(e.target.value) })} />
                </label>
                {secao.kind === 'per_unit' && (
                  <label className="min-w-0 flex-1 text-xs text-muted-foreground sm:w-20 sm:flex-none">
                    Incluídos
                    <Input type="number" inputMode="numeric" min="0" step="1" value={o.included_quantity} onChange={(e) => alterar(o.id, { included_quantity: Math.trunc(numero(e.target.value)) })} />
                  </label>
                )}
                <label className="min-w-0 flex-1 text-xs text-muted-foreground sm:w-24 sm:flex-none">
                  Custo
                  <Input type="number" inputMode="decimal" min="0" step="0.01" value={o.cost ?? ''} onChange={(e) => alterar(o.id, { cost: e.target.value === '' ? null : numero(e.target.value) })} />
                </label>
                <Button type="button" variant="ghost" size="icon" className="h-11 w-11 shrink-0 sm:h-10 sm:w-10" title="Remover" aria-label={`Remover ${o.name || 'opção'}`} onClick={() => onChange(opcoes.filter((x) => x.id !== o.id))}>
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
            </div>
          ))}
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => onChange([...opcoes, { id: `novo-${crypto.randomUUID()}`, kind: secao.kind, name: '', price: 0, cost: null, included_quantity: 0 }])}
          >
            <Plus className="h-4 w-4 mr-1" />
            {secao.adicionar}
          </Button>
        </div>
      ))}
    </div>
  );
}
