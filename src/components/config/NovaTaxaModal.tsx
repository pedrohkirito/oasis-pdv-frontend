import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { lerPercentual, type Taxa } from '@/lib/taxas';

const CREDITO = 'Cartão de Crédito';
const DEBITO = 'Cartão de Débito';
const PARCELAS = [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];
const classeSelect = 'h-10 w-full rounded-md border border-input bg-background px-3 text-sm';

/** Grava uma taxa de cartão só. Monte apenas enquanto aberto: os campos nascem vazios. */
export function NovaTaxaModal({ bandeiras, taxas, onFechar, onSalvar }: {
  bandeiras: string[];
  taxas: Taxa[];
  onFechar: () => void;
  /** Devolve a mensagem de erro, ou null quando gravou. */
  onSalvar: (taxa: Taxa) => Promise<string | null>;
}) {
  const [bandeira, setBandeira] = useState(bandeiras[0]);
  // "debito" ou o número de parcelas do crédito; 0 = crédito 1x.
  const [modalidade, setModalidade] = useState('debito');
  const [percentual, setPercentual] = useState('');
  const [prazo, setPrazo] = useState<string | null>(null);
  const [erro, setErro] = useState('');
  const [salvando, setSalvando] = useState(false);

  const metodo = modalidade === 'debito' ? DEBITO : CREDITO;
  const parcelas = modalidade === 'debito' ? 0 : Number(modalidade);
  const atual = taxas.find((t) => t.payment_method === metodo && t.parcelas === parcelas && t.bandeira === bandeira);
  const prazoAtual = atual?.receipt_term ?? 'parcelado';

  const salvar = async () => {
    const valor = lerPercentual(percentual);
    if (valor == null) {
      setErro('Informe uma taxa maior que 0 e de até 100%.');
      return;
    }
    setErro('');
    setSalvando(true);
    const falha = await onSalvar({
      payment_method: metodo,
      parcelas,
      bandeira,
      fee_percent: valor,
      fee_kind: 'percentual',
      // O prazo só vale à vista; nas parcelas fica o que já estava gravado.
      receipt_term: parcelas === 0 ? prazo ?? prazoAtual : prazoAtual,
    });
    setSalvando(false);
    if (falha) setErro(falha);
    else onFechar();
  };

  return (
    <Dialog open onOpenChange={(aberto) => { if (!aberto && !salvando) onFechar(); }}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-[480px]">
        <form onSubmit={(e) => { e.preventDefault(); if (!salvando) void salvar(); }} className="space-y-4">
          <DialogHeader>
            <DialogTitle>Nova taxa</DialogTitle>
            <DialogDescription>Vale para as próximas vendas com esta bandeira e modalidade.</DialogDescription>
          </DialogHeader>
          <div className="space-y-1.5">
            <Label htmlFor="taxa-bandeira">Bandeira</Label>
            <select id="taxa-bandeira" className={classeSelect} value={bandeira} onChange={(e) => { setBandeira(e.target.value); setPrazo(null); }}>
              {bandeiras.map((b) => <option key={b}>{b}</option>)}
            </select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="taxa-modalidade">Modalidade</Label>
            <select id="taxa-modalidade" className={classeSelect} value={modalidade} onChange={(e) => { setModalidade(e.target.value); setPrazo(null); }}>
              <option value="debito">Débito</option>
              <option value="0">Crédito 1x</option>
              {PARCELAS.map((n) => <option key={n} value={n}>Crédito {n}x</option>)}
            </select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="taxa-percentual">Taxa (%)</Label>
            <Input id="taxa-percentual" inputMode="decimal" placeholder="0,00" value={percentual} onChange={(e) => setPercentual(e.target.value)} aria-invalid={!!erro} />
            {!!atual?.fee_percent && (
              <p className="text-xs text-muted-foreground">
                Taxa atual: {atual.fee_percent.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}%. Ao salvar, a nova substitui esta.
              </p>
            )}
          </div>
          {parcelas === 0 && (
            <div className="space-y-1.5">
              <Label htmlFor="taxa-prazo">Prazo de recebimento</Label>
              <select id="taxa-prazo" className={classeSelect} value={prazo ?? prazoAtual} onChange={(e) => setPrazo(e.target.value)}>
                <option value="mesmo_dia">Mesmo dia</option>
                <option value="dia_seguinte">Dia seguinte</option>
                <option value="parcelado">Parcelado (conforme nº de parcelas)</option>
              </select>
            </div>
          )}
          {erro && <p role="alert" className="text-sm text-destructive">{erro}</p>}
          <DialogFooter className="gap-2">
            <Button type="button" variant="outline" onClick={onFechar} disabled={salvando}>Cancelar</Button>
            <Button type="submit" disabled={salvando}>{salvando ? 'Salvando…' : 'Salvar'}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
