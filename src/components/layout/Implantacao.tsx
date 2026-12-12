import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Check } from 'lucide-react';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { api } from '@/lib/api';
import { useEmpresa } from '@/hooks/useEmpresa';
import { useUserRole } from '@/hooks/useUserRole';
import { estadoDaEtapa, veImplantacao, type EstadoEtapa } from '@/lib/implantacao';
import { cn } from '@/lib/utils';

/** Só leitura: existe ao menos um registro da empresa na tabela? */
function useTemRegistro(tabela: string, companyId: string | null, ativo: boolean) {
  return useQuery({
    queryKey: ['implantacao', tabela, companyId],
    enabled: ativo && !!companyId,
    staleTime: 0,
    retry: 1,
    queryFn: async () => {
      const { data, error } = await api.from(tabela).select('id').eq('company_id', companyId).limit(1);
      if (error) throw new Error(error.message);
      return (data as unknown[]).length > 0;
    },
  });
}

/** Círculo de progresso no rodapé do menu; abre o cartão de implantação. */
export function Implantacao({ onNavegar }: { onNavegar?: () => void }) {
  const { companyId } = useEmpresa();
  const { role, papelPronto, temNivelProprio } = useUserRole();
  const visivel = veImplantacao(papelPronto, role, temNivelProprio) && !!companyId;
  const [aberto, setAberto] = useState(false);
  const { pathname } = useLocation();

  const produto = useTemRegistro('product', companyId, visivel);
  const venda = useTemRegistro('sale', companyId, visivel);
  const caixa = useTemRegistro('cash_session', companyId, visivel);

  // Ao trocar de tela ou abrir o cartão, confere de novo (ex.: acabou de fazer a 1ª venda).
  const { refetch: refazerProduto } = produto;
  const { refetch: refazerVenda } = venda;
  const { refetch: refazerCaixa } = caixa;
  useEffect(() => {
    if (!visivel) return;
    refazerProduto();
    refazerVenda();
    refazerCaixa();
  }, [visivel, pathname, aberto, refazerProduto, refazerVenda, refazerCaixa]);

  if (!visivel) return null;

  const etapas: { titulo: string; estado: EstadoEtapa; falta?: { texto: string; para: string } }[] = [
    { titulo: 'Conta criada', estado: 'feita' },
    { titulo: 'Produtos ou serviços cadastrados', estado: estadoDaEtapa(produto), falta: { texto: 'Cadastrar um produto', para: '/produtos' } },
    { titulo: 'Primeira venda feita', estado: estadoDaEtapa(venda), falta: { texto: 'Ir para vendas', para: '/vendas' } },
    { titulo: 'Primeiro caixa aberto', estado: estadoDaEtapa(caixa), falta: { texto: 'Abrir o caixa', para: '/caixa' } },
  ];
  const feitas = etapas.filter((e) => e.estado === 'feita').length;
  const resumo = `${feitas} de ${etapas.length}`;

  return (
    <>
      <button
        type="button"
        onClick={() => setAberto(true)}
        aria-label={`Implantação da sua loja: ${resumo} etapas feitas`}
        title="Implantação da sua loja"
        className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full hover:bg-primary/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <svg viewBox="0 0 36 36" className="h-9 w-9" aria-hidden="true">
          <circle cx="18" cy="18" r="15" fill="none" strokeWidth="3" className="stroke-primary/20" />
          <circle
            cx="18" cy="18" r="15" fill="none" strokeWidth="3" strokeLinecap="round" pathLength={100}
            strokeDasharray={`${(feitas / etapas.length) * 100} 100`}
            transform="rotate(-90 18 18)"
            className={cn('stroke-primary transition-all', feitas === 0 && 'opacity-0')}
          />
          <text x="18" y="21.5" textAnchor="middle" className="fill-foreground text-[10px] font-bold tabular-nums">
            {feitas}/{etapas.length}
          </text>
        </svg>
      </button>

      <Dialog open={aberto} onOpenChange={setAberto}>
        <DialogContent className="max-h-[90vh] w-[calc(100%-2rem)] max-w-md overflow-y-auto rounded-[20px] p-5 sm:p-7">
          <DialogHeader className="flex-row items-center justify-between gap-3 space-y-0 pr-6 text-left">
            <div>
              <DialogTitle className="text-lg">Implantação da sua loja</DialogTitle>
              <DialogDescription>Acompanhada pela equipe Oasis</DialogDescription>
            </div>
            <span className="whitespace-nowrap text-[15px] font-extrabold tabular-nums text-primary">{resumo}</span>
          </DialogHeader>
          <div
            role="progressbar" aria-label="Etapas feitas" aria-valuemin={0} aria-valuemax={etapas.length} aria-valuenow={feitas}
            className="h-2 overflow-hidden rounded bg-primary/15"
          >
            <div className="h-full rounded bg-primary transition-all" style={{ width: `${(feitas / etapas.length) * 100}%` }} />
          </div>
          <ul className="space-y-3">
            {etapas.map((etapa) => {
              const feita = etapa.estado === 'feita';
              return (
                <li key={etapa.titulo} className={cn('flex items-center gap-3 rounded-xl px-3.5 py-3', feita ? 'bg-primary/10' : 'border border-border')}>
                  {feita
                    ? <Check className="h-[22px] w-[22px] shrink-0 text-primary" aria-hidden="true" />
                    : <span className="m-px h-5 w-5 shrink-0 rounded-full border-2 border-muted-foreground/40" aria-hidden="true" />}
                  <div className="min-w-0">
                    <p className="text-[15px] font-semibold">{etapa.titulo}</p>
                    <p className="text-[13px] font-medium text-muted-foreground">
                      {feita && 'Feito'}
                      {etapa.estado === 'carregando' && 'Verificando…'}
                      {etapa.estado === 'erro' && 'Não foi possível verificar agora'}
                      {etapa.estado === 'pendente' && etapa.falta && (
                        <Link
                          to={etapa.falta.para}
                          onClick={() => { setAberto(false); onNavegar?.(); }}
                          className="font-semibold text-primary underline-offset-2 hover:underline"
                        >
                          {etapa.falta.texto}
                        </Link>
                      )}
                    </p>
                  </div>
                </li>
              );
            })}
          </ul>
        </DialogContent>
      </Dialog>
    </>
  );
}
