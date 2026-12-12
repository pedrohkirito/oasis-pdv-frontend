import React from 'react';
import { useNavigate } from 'react-router-dom';
import {
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
} from '@/components/ui/command';
import {
  LayoutDashboard, ShoppingCart, Package, UserCircle, FileText,
  Users, BarChart3, Settings, Shield, LogOut, Building2, User, Wrench,
} from 'lucide-react';
import { useAuth } from '@/hooks/useAuth';
import { useUserRole } from '@/hooks/useUserRole';

const sections = [
  { label: 'Painel', icon: LayoutDashboard, to: '/painel', permission: 'canViewDashboard' as const, keywords: ['inicio', 'home', 'painel'] },
  { label: 'Vendas', icon: ShoppingCart, to: '/vendas', permission: 'canViewVendas' as const, keywords: ['venda', 'pedido', 'faturamento'] },
  { label: 'Produtos', icon: Package, to: '/produtos', permission: 'canViewProdutos' as const, keywords: ['produto', 'estoque', 'item', 'mercadoria'] },
  { label: 'Serviços', icon: Wrench, to: '/servicos', permission: 'canViewServicos' as const, keywords: ['servico', 'serviço', 'montagem', 'manutencao', 'recorrente'] },
  { label: 'Clientes', icon: UserCircle, to: '/clientes', permission: 'canViewClientes' as const, keywords: ['cliente', 'consumidor', 'cpf'] },
  { label: 'Contas a pagar', icon: FileText, to: '/contas-a-pagar', permission: 'canViewContasPagar' as const, keywords: ['conta', 'despesa', 'pagamento', 'boleto'] },
  { label: 'Fornecedores', icon: Users, to: '/fornecedores', permission: 'canViewFornecedores' as const, keywords: ['fornecedor', 'cnpj', 'tax_id', 'compra'] },
  { label: 'Notas fiscais', icon: FileText, to: '/notas-fiscais', permission: 'canViewVendas' as const, keywords: ['nota', 'nfce', 'fiscal', 'cupom'] },
  { label: 'Relatórios', icon: BarChart3, to: '/relatorios', permission: 'canViewRelatorios' as const, keywords: ['relatorio', 'grafico', 'analise'] },
  { label: 'Config. fiscais', icon: Settings, to: '/configuracoes-fiscais', permission: 'canManageUsers' as const, keywords: ['configuracao', 'fiscal', 'certificado'] },
  { label: 'Usuários', icon: Shield, to: '/usuarios', permission: 'canManageUsers' as const, keywords: ['usuario', 'permissao', 'acesso'] },
];

const quickActions = [
  { label: 'Meu perfil', icon: User, to: '/perfil', keywords: ['perfil', 'conta', 'senha'] },
  { label: 'Trocar empresa', icon: Building2, to: '/selecionar-empresa', keywords: ['empresa', 'trocar', 'mudar'] },
];

interface CommandMenuProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function CommandMenu({ open, onOpenChange }: CommandMenuProps) {
  const navigate = useNavigate();
  const { signOut } = useAuth();
  const { hasPermission } = useUserRole();
  // Mesmo critério da sidebar: só lista módulos que o usuário pode ver.
  const visibleSections = sections.filter((item) => hasPermission(item.permission));

  const runCommand = (callback: () => void) => {
    onOpenChange(false);
    callback();
  };

  return (
    <CommandDialog open={open} onOpenChange={onOpenChange}>
      <CommandInput placeholder="Buscar seção, ação ou atalho..." />
      <CommandList>
        <CommandEmpty>Nenhum resultado encontrado.</CommandEmpty>
        <CommandGroup heading="Navegação">
          {visibleSections.map((item) => (
            <CommandItem
              key={item.to}
              value={`${item.label} ${item.keywords.join(' ')}`}
              onSelect={() => runCommand(() => navigate(item.to))}
              className="gap-3 cursor-pointer"
            >
              <item.icon className="h-4 w-4 text-muted-foreground" />
              <span>{item.label}</span>
            </CommandItem>
          ))}
        </CommandGroup>
        <CommandSeparator />
        <CommandGroup heading="Ações rápidas">
          {quickActions.map((item) => (
            <CommandItem
              key={item.to}
              value={`${item.label} ${item.keywords.join(' ')}`}
              onSelect={() => runCommand(() => navigate(item.to))}
              className="gap-3 cursor-pointer"
            >
              <item.icon className="h-4 w-4 text-muted-foreground" />
              <span>{item.label}</span>
            </CommandItem>
          ))}
          <CommandItem
            value="sair logout desconectar"
            onSelect={() => runCommand(() => signOut())}
            className="gap-3 cursor-pointer text-destructive"
          >
            <LogOut className="h-4 w-4" />
            <span>Sair</span>
          </CommandItem>
        </CommandGroup>
      </CommandList>
    </CommandDialog>
  );
}
