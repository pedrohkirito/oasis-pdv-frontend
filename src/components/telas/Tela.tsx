/* Peças das telas no padrão dos mockups do app Oasis. Os estilos estão em src/styles/telas.css,
   com as cores dos dois temas. */
import React, { useMemo, useState } from 'react';
import { ArrowRight, ArrowUp, ArrowDown, ChevronDown, ChevronsUpDown, Filter, Search, X } from 'lucide-react';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { cn } from '@/lib/utils';

// ─── Página ──────────────────────────────────────────────────────────────────

export function TelaPagina({ titulo, subtitulo, aoLadoDoTitulo, acoes, children }: {
  titulo: string;
  subtitulo?: React.ReactNode;
  aoLadoDoTitulo?: React.ReactNode;
  acoes?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <div className="ot-pagina">
      <div className="ot-conteudo">
        <div className="ot-topo">
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 14, flexWrap: 'wrap' }}>
              <h1 className="ot-titulo">{titulo}</h1>
              {aoLadoDoTitulo}
            </div>
            {subtitulo && <p className="ot-subtitulo">{subtitulo}</p>}
          </div>
          {acoes && <div className="ot-acoes">{acoes}</div>}
        </div>
        {children}
      </div>
    </div>
  );
}

// ─── Faixa de aviso: a faixa inteira é um botão que filtra a lista ───────────

export function FaixaAviso({ tom, icone: Icone, ativo, onClick, rotulo, children }: {
  tom: 'erro' | 'sol';
  icone: React.ElementType;
  ativo?: boolean;
  onClick: () => void;
  /** Nome acessível: o que o clique faz. */
  rotulo: string;
  children: React.ReactNode;
}) {
  return (
    <button type="button" className={cn('ot-aviso', tom, ativo && 'ativo')} onClick={onClick} aria-label={rotulo} aria-pressed={ativo}>
      <Icone aria-hidden="true" />
      <span style={{ flex: '1 1 auto' }}>{children}</span>
      <span className="ot-aviso-acao">
        {ativo ? 'Mostrar todos' : 'Mostrar na lista'}
        <ArrowRight aria-hidden="true" />
      </span>
    </button>
  );
}

// ─── Barra da lista ──────────────────────────────────────────────────────────

export function CampoBusca({ valor, onChange, placeholder, rotulo }: {
  valor: string; onChange: (v: string) => void; placeholder: string; rotulo: string;
}) {
  return (
    <label className="ot-busca">
      <Search aria-hidden="true" />
      <input value={valor} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} aria-label={rotulo} />
    </label>
  );
}

/** Botão "Filtros" que abre as opções; com filtro ativo mostra quantos, por exemplo "Filtros (1)". */
export function BotaoFiltros({ ativos, onLimpar, children }: {
  ativos: number; onLimpar: () => void; children: React.ReactNode;
}) {
  return (
    <Popover>
      <PopoverTrigger asChild>
        <button type="button" className="ot-sel" data-ativo={ativos > 0} aria-haspopup="dialog">
          <Filter aria-hidden="true" />
          {ativos > 0 ? `Filtros (${ativos})` : 'Filtros'}
        </button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-72 max-h-[70vh] overflow-y-auto" data-app-theme-surface="">
        <div className="ot-filtros">
          {children}
          <div className="ot-filtros-rodape">
            <button type="button" className="ot-btn-link" style={{ padding: 0 }} onClick={onLimpar} disabled={ativos === 0}>
              Limpar filtros
            </button>
          </div>
        </div>
      </PopoverContent>
    </Popover>
  );
}

/** Grupo de caixas de marcar dentro do painel de filtros. */
export function GrupoFiltro<T extends string>({ titulo, opcoes, marcados, onChange }: {
  titulo: string;
  opcoes: { valor: T; rotulo: string }[];
  marcados: T[];
  onChange: (marcados: T[]) => void;
}) {
  if (opcoes.length === 0) return null;
  return (
    <fieldset>
      <legend>{titulo}</legend>
      {opcoes.map((o) => (
        <label key={o.valor} className="ot-opcao">
          <input
            type="checkbox"
            checked={marcados.includes(o.valor)}
            onChange={(e) => onChange(e.target.checked ? [...marcados, o.valor] : marcados.filter((m) => m !== o.valor))}
          />
          {o.rotulo}
        </label>
      ))}
    </fieldset>
  );
}

// ─── Ordenação por coluna ────────────────────────────────────────────────────

export type Ordem<C extends string> = { coluna: C; direcao: 'asc' | 'desc' };

const comparaTexto = new Intl.Collator('pt-BR', { numeric: true, sensitivity: 'base' });

/** Ordena por coluna. Vazios ficam por último nos dois sentidos. */
export function useOrdenacao<T, C extends string>(
  itens: T[],
  valor: (item: T, coluna: C) => string | number | null | undefined,
  inicial: Ordem<C>,
) {
  const [ordem, setOrdem] = useState<Ordem<C>>(inicial);
  const ordenados = useMemo(() => {
    const sinal = ordem.direcao === 'asc' ? 1 : -1;
    const vazio = (v: unknown) => v === null || v === undefined || v === '';
    return [...itens].sort((a, b) => {
      const va = valor(a, ordem.coluna);
      const vb = valor(b, ordem.coluna);
      if (vazio(va) && vazio(vb)) return 0;
      if (vazio(va)) return 1;
      if (vazio(vb)) return -1;
      if (typeof va === 'number' && typeof vb === 'number') return (va - vb) * sinal;
      return comparaTexto.compare(String(va), String(vb)) * sinal;
    });
    // valor é uma função da tela, recriada a cada render: a ordem depende só dos itens e da coluna.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [itens, ordem]);
  const alternar = (coluna: C) =>
    setOrdem((atual) => (atual.coluna === coluna ? { coluna, direcao: atual.direcao === 'asc' ? 'desc' : 'asc' } : { coluna, direcao: 'asc' }));
  return { ordenados, ordem, alternar };
}

export function Th<C extends string>({ coluna, ordem, alternar, children, alinhar = 'esq', largura, rotulo, soIcone }: {
  coluna: C;
  ordem: Ordem<C>;
  alternar: (c: C) => void;
  children?: React.ReactNode;
  alinhar?: 'esq' | 'dir' | 'centro';
  largura?: number | string;
  /** Texto para leitores de tela quando o cabeçalho é só o ícone. */
  rotulo?: string;
  soIcone?: boolean;
}) {
  const on = ordem.coluna === coluna;
  const Icone = !on ? ChevronsUpDown : ordem.direcao === 'asc' ? ArrowUp : ArrowDown;
  return (
    <th
      scope="col"
      aria-sort={on ? (ordem.direcao === 'asc' ? 'ascending' : 'descending') : undefined}
      className={alinhar === 'dir' ? 'dir' : alinhar === 'centro' ? 'centro' : undefined}
      style={largura !== undefined ? { width: largura } : undefined}
    >
      <button
        type="button"
        className={cn('ot-ord', on && 'on', alinhar === 'dir' && 'esq', soIcone && 'so-icone')}
        onClick={() => alternar(coluna)}
        aria-label={rotulo ? `Ordenar por ${rotulo}` : undefined}
        title={soIcone ? rotulo : undefined}
      >
        {children}
        <Icone aria-hidden="true" />
      </button>
    </th>
  );
}

/** Linha que abre os detalhes ao clicar em qualquer ponto, também pelo teclado. */
export function linhaClicavel(abrir: () => void, rotulo: string) {
  return {
    className: 'clicavel',
    tabIndex: 0,
    'aria-label': rotulo,
    onClick: abrir,
    onKeyDown: (e: React.KeyboardEvent) => {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); abrir(); }
    },
  };
}

export function Bolinha({ ativo }: { ativo: boolean }) {
  const texto = ativo ? 'Ativo' : 'Inativo';
  return <span className="ot-bolinha" style={{ ['--d' as string]: ativo ? 'var(--ot-verde)' : 'var(--ot-cinza)' }} role="img" aria-label={texto} title={texto} />;
}

// ─── Campos ──────────────────────────────────────────────────────────────────

export function Chave({ checked, onChange, children, disabled, title }: {
  checked: boolean; onChange: (v: boolean) => void; children: React.ReactNode; disabled?: boolean; title?: string;
}) {
  return (
    <label className={cn('ot-chave', disabled && 'desligada')} title={title}>
      <span className="ot-sw">
        <input type="checkbox" role="switch" checked={checked} disabled={disabled} onChange={(e) => onChange(e.target.checked)} />
        <i />
      </span>
      <span>{children}</span>
    </label>
  );
}

export function SelectNativo({ value, onChange, children, id, ariaLabel }: {
  value: string; onChange: (v: string) => void; children: React.ReactNode; id?: string; ariaLabel?: string;
}) {
  return (
    <div className="ot-caixa-sel">
      <select id={id} className="ot-in" value={value} onChange={(e) => onChange(e.target.value)} aria-label={ariaLabel}>
        {children}
      </select>
      <ChevronDown aria-hidden="true" />
    </div>
  );
}

/** Valor em reais digitado como centavos: "1234" vira 12,34. */
export function CampoReais({ valor, onChange, rotulo, id }: { valor: number; onChange: (v: number) => void; rotulo: string; id?: string }) {
  return (
    <div className="ot-in ot-pre">
      <i>R$</i>
      <input
        id={id}
        inputMode="numeric"
        aria-label={rotulo}
        value={(valor || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
        onChange={(e) => onChange(parseInt(e.target.value.replace(/\D/g, '') || '0', 10) / 100)}
      />
    </div>
  );
}

/** Código com a caixa "Automático": marcada, mostra o próximo código em cinza e sem edição. */
export function CampoCodigo({ id, automatico, onAutomatico, valor, onChange, proximo }: {
  id: string; automatico: boolean; onAutomatico: (v: boolean) => void; valor: string; onChange: (v: string) => void; proximo: string;
}) {
  return (
    <div className="ot-campo">
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
        <label htmlFor={id} className="ot-rotulo">Código</label>
        <label className="ot-auto">
          <input type="checkbox" checked={automatico} onChange={(e) => onAutomatico(e.target.checked)} />
          Automático
        </label>
      </div>
      <input
        id={id}
        className="ot-in"
        value={automatico ? proximo : valor}
        readOnly={automatico}
        placeholder="Digite o código"
        onChange={(e) => onChange(e.target.value.toUpperCase())}
      />
    </div>
  );
}

// ─── Modal largo de cadastro ─────────────────────────────────────────────────

export function ModalCadastro({ open, onOpenChange, titulo, largura, extraTopo, children }: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  titulo: string;
  largura: number;
  /** Fica no cabeçalho, ao lado do fechar (ex.: a chave Ativo). */
  extraTopo?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className="ot-modal block gap-0 p-0 w-[calc(100vw-1.5rem)] max-h-[92vh] overflow-y-auto rounded-[18px] border-[color:var(--ot-borda)] bg-[color:var(--ot-cartao-2)] sm:rounded-[18px]"
        style={{ maxWidth: largura, boxShadow: 'var(--ot-sombra-modal)' }}
      >
        <header className="ot-modal-topo">
          <div>
            <DialogTitle className="ot-modal-titulo">{titulo}</DialogTitle>
            <DialogDescription className="ot-modal-sub">
              Campos com <b>*</b> são obrigatórios
            </DialogDescription>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 20 }}>
            {extraTopo}
            <button type="button" className="ot-fechar" aria-label="Fechar" onClick={() => onOpenChange(false)}>
              <X aria-hidden="true" />
            </button>
          </div>
        </header>
        {children}
      </DialogContent>
    </Dialog>
  );
}

export function Abas<T extends string>({ abas, atual, onChange, rotulo }: {
  abas: { id: T; rotulo: string }[]; atual: T; onChange: (id: T) => void; rotulo: string;
}) {
  return (
    <div role="tablist" aria-label={rotulo} className="ot-abas">
      {abas.map((a) => (
        <button key={a.id} type="button" role="tab" className="ot-aba" aria-selected={atual === a.id} onClick={() => onChange(a.id)}>
          {a.rotulo}
        </button>
      ))}
    </div>
  );
}
