import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bell, FileText, TrendingUp } from 'lucide-react';
import { format } from 'date-fns';
import { Button } from '@/components/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { api } from '@/lib/api';
import { useEmpresa } from '@/hooks/useEmpresa';
import { useUserRole } from '@/hooks/useUserRole';

interface Aviso {
  key: string;
  titulo: string;
  detalhe: string;
  to: string;
  icon: React.ElementType;
}

const REFRESH_MS = 60_000;

/**
 * Notificações do cabeçalho: contas vencidas e vencendo hoje, apenas dos módulos
 * que o usuário pode ver (mesmo critério da sidebar).
 */
export function NotificationsMenu() {
  const navigate = useNavigate();
  const { companyId } = useEmpresa();
  const { hasPermission } = useUserRole();
  const podePagar = hasPermission('canViewContasPagar');
  const podeReceber = hasPermission('canViewDashboard');
  const [avisos, setAvisos] = useState<Aviso[]>([]);
  const [open, setOpen] = useState(false);

  const carregar = useCallback(async () => {
    if (!companyId) return;
    const hoje = format(new Date(), 'yyyy-MM-dd');
    const lista: Aviso[] = [];

    const contar = async (tabela: string, status: string[]) => {
      const q = (api as any).from(tabela).select('id, due_on').eq('company_id', companyId).in('status', status).lte('due_on', hoje);
      const { data } = await q;
      const rows = (data || []) as { due_on: string }[];
      return {
        vencidas: rows.filter(r => r.due_on.slice(0, 10) < hoje).length,
        hoje: rows.filter(r => r.due_on.slice(0, 10) === hoje).length,
      };
    };

    const montar = (c: { vencidas: number; hoje: number }, nome: string, nomePlural: string, to: string, icon: React.ElementType) => {
      if (c.vencidas > 0) lista.push({ key: `${to}-v`, titulo: `${c.vencidas} ${c.vencidas > 1 ? nomePlural : nome} vencida${c.vencidas > 1 ? 's' : ''}`, detalhe: 'Requer atenção', to, icon });
      if (c.hoje > 0) lista.push({ key: `${to}-h`, titulo: `${c.hoje} ${c.hoje > 1 ? nomePlural : nome} vence${c.hoje > 1 ? 'm' : ''} hoje`, detalhe: 'Vencimento em hoje', to, icon });
    };

    try {
      if (podePagar) montar(await contar('payable', ['pendente', 'vencido']), 'conta a pagar', 'contas a pagar', '/contas-a-pagar', FileText);
      if (podeReceber) montar(await contar('receivable', ['pendente', 'recebido_parcial', 'vencido']), 'conta a receber', 'contas a receber', '/contas-receber', TrendingUp);
    } catch {
      // sem avisos se a consulta falhar
    }
    setAvisos(lista);
  }, [companyId, podePagar, podeReceber]);

  useEffect(() => {
    carregar();
    const id = setInterval(() => { if (document.visibilityState === 'visible') carregar(); }, REFRESH_MS);
    return () => clearInterval(id);
  }, [carregar]);

  return (
    <Popover open={open} onOpenChange={(v) => { setOpen(v); if (v) carregar(); }}>
      <PopoverTrigger asChild>
        <Button variant="ghost" size="icon" className="h-9 w-9 rounded-xl relative" aria-label="Notificações">
          <Bell className="h-4.5 w-4.5" />
          {avisos.length > 0 && (
            <span className="absolute -top-0.5 -right-0.5 flex h-4 w-4 items-center justify-center rounded-full bg-primary text-[10px] font-bold text-white leading-none">
              {avisos.length}
            </span>
          )}
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-80 p-2 rounded-xl">
        <p className="px-2 py-1.5 text-sm font-semibold">Notificações</p>
        {avisos.length === 0 ? (
          <p className="px-2 py-4 text-sm text-muted-foreground text-center">Nenhuma notificação.</p>
        ) : (
          avisos.map(a => (
            <button
              key={a.key}
              onClick={() => { setOpen(false); navigate(a.to); }}
              className="w-full flex items-start gap-3 rounded-lg px-2 py-2 text-left hover:bg-primary/5"
            >
              <a.icon className="h-4 w-4 mt-0.5 text-primary shrink-0" />
              <span className="flex flex-col">
                <span className="text-sm font-medium">{a.titulo}</span>
                <span className="text-xs text-muted-foreground">{a.detalhe}</span>
              </span>
            </button>
          ))
        )}
      </PopoverContent>
    </Popover>
  );
}
