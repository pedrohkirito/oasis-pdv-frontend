import { PageHeader } from '@/components/layout/PageHeader';
import React, { useState, useEffect, useMemo } from 'react';
import { motion } from 'framer-motion';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Switch } from '@/components/ui/switch';
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogDescription,
  AlertDialogFooter,
} from '@/components/ui/alert-dialog';
import { Plus, Search, Trash2, Edit, Wrench, Repeat, Settings2, Copy, ShoppingCart, ArrowUp, ArrowDown, ArrowUpDown, Receipt } from 'lucide-react';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { staggerContainer, staggerItem } from '@/components/layout/PageTransition';
import { TableSkeleton } from '@/components/ui/table-skeleton';
import { cn } from '@/lib/utils';
import { useToast } from '@/hooks/use-toast';
import { useAuth } from '@/hooks/useAuth';
import { useEmpresa } from '@/hooks/useEmpresa';
import { useUserRole } from '@/hooks/useUserRole';
import { api } from '@/lib/api';
import { GerenciarCategoriasDialog, CategoriaDB } from '@/components/produtos/GerenciarCategoriasDialog';
import { COMPONENTES_ICONE } from '@/components/servicos/IconeCategoria';
import { iconeValido } from '@/lib/iconesServico';
import { RECORRENCIA_OPCOES, RecorrenciaTipo, labelRecorrencia, sufixoRecorrencia, type OpcaoServico } from '@/lib/servicos';
import { buscarOpcoes, salvarOpcoes } from '@/lib/opcoes-servico';
import { RecorrenciaEditor } from '@/components/recorrencia/RecorrenciaEditor';
import { cobrancasPorMes, regraDoTipo, validarRegra, type RegraRecorrencia } from '@/lib/recorrencia';
import { EditorOpcoes } from '@/components/servicos/EditorOpcoes';

interface Servico {
  id: string;
  nome: string;
  codigo: string | null;
  descricao: string | null;
  preco: number;
  categoria: string | null;
  ativo: boolean | null;
  recorrente: boolean;
  recurrence_kind: string | null;
  recurrence_rule?: RegraRecorrencia | null;
  created_at: string;
}

interface FormServico {
  nome: string;
  codigo: string;
  descricao: string;
  preco: number;
  categoria: string;
  ativo: boolean;
  recorrente: boolean;
  recurrence_kind: RecorrenciaTipo | 'personalizado' | '';
  recurrence_rule: RegraRecorrencia | null;
}

const FORM_VAZIO: FormServico = {
  nome: '',
  codigo: '',
  descricao: '',
  preco: 0,
  categoria: '',
  ativo: true,
  recorrente: false,
  recurrence_kind: '',
  recurrence_rule: null,
};

type ColunaOrdenavel = 'codigo' | 'nome' | 'categoria' | 'cobranca' | 'valor' | 'status';
type Ordenacao = { coluna: ColunaOrdenavel; direcao: 'asc' | 'desc' } | null;

// Texto em pt-BR; "numeric" faz "000002" vir antes de "000010".
const comparaTexto = new Intl.Collator('pt-BR', { numeric: true, sensitivity: 'base' });

const valorDaColuna = (s: Servico, coluna: ColunaOrdenavel): string | number | null => {
  switch (coluna) {
    case 'codigo': return s.codigo;
    case 'nome': return s.nome;
    case 'categoria': return s.categoria;
    case 'cobranca': return s.recorrente ? labelRecorrencia(s.recurrence_kind) : 'Avulso';
    case 'valor': return Number(s.preco);
    case 'status': return s.ativo ? 'Ativo' : 'Inativo';
  }
};

const formatCurrency = (value: number) =>
  new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(value);

const toolbarButtonStyle: React.CSSProperties = {
  display: 'flex', alignItems: 'center', gap: '6px', padding: '8px 14px', borderRadius: '10px',
  border: '1.5px solid rgba(142,95,207,0.2)', background: 'rgba(255,255,255,0.6)', color: '#6B7280',
  fontFamily: 'Gilroy', fontWeight: 600, fontSize: '0.8rem', cursor: 'pointer', transition: 'all 0.2s',
};

const Servicos = () => {
  const { toast } = useToast();
  const { user } = useAuth();
  const { companyId } = useEmpresa();
  const { hasPermission } = useUserRole();
  const podeGerenciar = hasPermission('canManageServicos');

  const [servicos, setServicos] = useState<Servico[]>([]);
  const [categoriasDB, setCategoriasDB] = useState<CategoriaDB[]>([]);
  const iconeDaCategoria = (nome: string | null) => {
    const id = iconeValido(categoriasDB.find((c) => c.name === nome)?.icon);
    return id ? COMPONENTES_ICONE[id] : null;
  };
  // Cor cadastrada na categoria do serviço; sem categoria ou cor válida, vale o padrão da tela.
  const corDaCategoria = (nome: string | null): string | null => {
    const cor = categoriasDB.find((c) => c.name === nome)?.cor;
    return cor && /^#[0-9a-f]{6}$/i.test(cor) ? cor : null;
  };
  const [vendidos, setVendidos] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);

  const [busca, setBusca] = useState('');
  const [filtroCategoria, setFiltroCategoria] = useState('todos');
  const [filtroAtivo, setFiltroAtivo] = useState('todos');
  const [filtroRecorrencia, setFiltroRecorrencia] = useState('todos');

  const [formOpen, setFormOpen] = useState(false);
  const [editando, setEditando] = useState<Servico | null>(null);
  const [form, setForm] = useState<FormServico>(FORM_VAZIO);
  const [salvando, setSalvando] = useState(false);
  const [nomeRepetido, setNomeRepetido] = useState<Servico | null>(null);
  const [opcoes, setOpcoes] = useState<OpcaoServico[]>([]);
  // null enquanto as opções do serviço em edição não carregaram: salvar não pode apagá-las.
  const [opcoesSalvas, setOpcoesSalvas] = useState<OpcaoServico[] | null>([]);
  const [categoriasOpen, setCategoriasOpen] = useState(false);
  // Categorias abertas pelo formulário do serviço: a criada já fica selecionada.
  const [categoriaDoForm, setCategoriaDoForm] = useState(false);
  const [paraExcluir, setParaExcluir] = useState<Servico | null>(null);
  const [ordenacao, setOrdenacao] = useState<Ordenacao>(null);

  useEffect(() => {
    if (user && companyId) {
      fetchServicos();
      fetchCategorias();
      fetchUltimasVendas();
    } else if (!companyId) {
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, companyId]);

  const fetchServicos = async () => {
    if (!companyId) return;
    setLoading(true);
    const { data, error } = await api
      .from('produtos')
      .select('id, nome, codigo, descricao, preco, categoria, ativo, recorrente, recurrence_kind, recurrence_rule, created_at')
      .eq('company_id', companyId)
      .eq('tipo', 'servico')
      .order('nome', { ascending: true });
    if (error) {
      toast({ title: 'Erro', description: 'Erro ao carregar serviços', variant: 'destructive' });
    } else {
      setServicos((data || []) as Servico[]);
    }
    setLoading(false);
  };

  const fetchCategorias = async () => {
    if (!companyId) return;
    const { data } = await api
      .from('categorias_produto')
      .select('*')
      .eq('company_id', companyId)
      .eq('tipo', 'servico')
      .order('nome');
    setCategoriasDB((data as CategoriaDB[]) || []);
  };

  // Última venda de cada item: usada na lista e para decidir entre excluir e desativar.
  const fetchUltimasVendas = async () => {
    if (!companyId) return;
    const { data } = await api
      .from('itens_venda')
      .select('product_id, vendas!inner(sold_on, company_id)')
      .eq('vendas.company_id', companyId)
      .order('created_at', { ascending: false });
    const mapa: Record<string, string> = {};
    for (const item of (data || []) as any[]) {
      const dataVenda = item.vendas?.sold_on;
      if (dataVenda && !mapa[item.product_id]) mapa[item.product_id] = dataVenda;
    }
    setVendidos(mapa);
  };

  // Produtos e serviços compartilham a numeração de código.
  const gerarProximoCodigo = async () => {
    const { data } = await api.from('produtos').select('codigo').eq('company_id', companyId);
    let maxNum = 0;
    for (const p of (data || []) as { codigo: string | null }[]) {
      const num = parseInt(p.codigo || '0', 10);
      if (!isNaN(num) && num > maxNum) maxNum = num;
    }
    return String(maxNum + 1).padStart(6, '0');
  };

  const codigoEmUso = async (codigo: string, ignorarId?: string) => {
    const { data } = await api
      .from('produtos')
      .select('id')
      .eq('company_id', companyId)
      .eq('codigo', codigo);
    return ((data || []) as { id: string }[]).some((p) => p.id !== ignorarId);
  };

  const abrirNovo = () => {
    setEditando(null);
    setForm(FORM_VAZIO);
    setOpcoes([]);
    setOpcoesSalvas([]);
    setFormOpen(true);
  };

  const abrirEdicao = (s: Servico) => {
    setEditando(s);
    setForm({
      nome: s.nome,
      codigo: s.codigo || '',
      descricao: s.descricao || '',
      preco: Number(s.preco),
      categoria: s.categoria || '',
      ativo: s.ativo ?? true,
      recorrente: s.recorrente,
      recurrence_kind: (s.recurrence_kind as FormServico['recurrence_kind']) || '',
      recurrence_rule: s.recurrence_rule ?? null,
    });
    setOpcoes([]);
    setOpcoesSalvas(null);
    buscarOpcoes(s.id)
      .then((lista) => {
        setOpcoes(lista);
        setOpcoesSalvas(lista);
      })
      .catch(() => toast({ title: 'Erro', description: 'Erro ao carregar as tarifas do serviço', variant: 'destructive' }));
    setFormOpen(true);
  };

  const homonimo = () => {
    const normalizar = (nome: string) =>
      nome.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();
    const nome = normalizar(form.nome);
    if (editando && normalizar(editando.nome) === nome) return null;
    return servicos.find((s) => s.id !== editando?.id && normalizar(s.nome) === nome) ?? null;
  };

  const handleSalvar = async (aceitarRepetido = false) => {
    if (!user || !companyId) return;
    if (!form.nome.trim() || !form.preco) {
      toast({ title: 'Erro', description: 'Preencha nome e preço.', variant: 'destructive' });
      return;
    }
    if (form.recorrente && !form.recurrence_kind) {
      toast({ title: 'Erro', description: 'Escolha a periodicidade do serviço recorrente.', variant: 'destructive' });
      return;
    }

    if (form.recorrente && form.recurrence_kind === 'personalizado') {
      const erro = form.recurrence_rule ? validarRegra(form.recurrence_rule) : 'Defina como o serviço se repete.';
      if (erro) {
        toast({ title: 'Confira a repetição', description: erro, variant: 'destructive' });
        return;
      }
    }

    if (opcoes.some((o) => !o.name.trim())) {
      toast({ title: 'Erro', description: 'Dê um nome a cada item e subserviço.', variant: 'destructive' });
      return;
    }

    const repetido = aceitarRepetido ? null : homonimo();
    if (repetido) {
      setNomeRepetido(repetido);
      return;
    }

    setSalvando(true);
    try {
      const codigo = form.codigo.trim() || (await gerarProximoCodigo());
      if (await codigoEmUso(codigo, editando?.id)) {
        toast({ title: 'Erro', description: `O código ${codigo} já está em uso por outro produto ou serviço.`, variant: 'destructive' });
        return;
      }

      const dados = {
        nome: form.nome.trim(),
        codigo,
        descricao: form.descricao.trim() || null,
        preco: form.preco,
        categoria: form.categoria || null,
        ativo: form.ativo,
        recorrente: form.recorrente,
        recurrence_kind: form.recorrente ? form.recurrence_kind || null : null,
        recurrence_rule: form.recorrente && form.recurrence_kind === 'personalizado' ? form.recurrence_rule : null,
      };

      const { data: criado, error } = (editando
        ? await api.from('produtos').update(dados).eq('id', editando.id)
        : await api.from('produtos').insert({
            ...dados,
            user_id: user.id,
            company_id: companyId,
            tipo: 'servico',
            estoque: null,
            minimum_stock: null,
            has_variants: false,
          }).select().single()) as any;

      if (error) {
        toast({ title: 'Erro', description: 'Erro ao salvar serviço', variant: 'destructive' });
        return;
      }
      if (opcoesSalvas) {
        try {
          await salvarOpcoes(editando?.id ?? criado.id, opcoes);
        } catch (erro: any) {
          setFormOpen(false);
          fetchServicos();
          toast({ title: 'Serviço salvo, mas as tarifas não', description: erro?.message || 'Abra o serviço e confira as tarifas.', variant: 'destructive' });
          return;
        }
      }
      setFormOpen(false);
      fetchServicos();
      toast({ title: 'Sucesso!', description: editando ? 'Serviço atualizado' : 'Serviço cadastrado' });
    } finally {
      setSalvando(false);
    }
  };

  const handleDuplicar = async (s: Servico) => {
    if (!user || !companyId) return;
    const { data: copia, error } = await (api.from('produtos').insert({
      user_id: user.id,
      company_id: companyId,
      tipo: 'servico',
      nome: `${s.nome} (cópia)`,
      codigo: await gerarProximoCodigo(),
      descricao: s.descricao,
      preco: s.preco,
      categoria: s.categoria,
      ativo: true,
      recorrente: s.recorrente,
      recurrence_kind: s.recurrence_kind,
      recurrence_rule: s.recurrence_rule ?? null,
      estoque: null,
      has_variants: false,
    }).select().single() as any);
    if (error) {
      toast({ title: 'Erro', description: 'Erro ao duplicar serviço', variant: 'destructive' });
      return;
    }
    try {
      const originais = await buscarOpcoes(s.id);
      await salvarOpcoes(copia.id, originais.map((o) => ({ ...o, id: `novo-${o.id}` })));
    } catch {
      toast({ title: 'Cópia criada sem as tarifas', description: 'Confira as tarifas da cópia.', variant: 'destructive' });
    }
    fetchServicos();
  };

  const handleToggleAtivo = async (s: Servico) => {
    const { error } = await api.from('produtos').update({ ativo: !s.ativo }).eq('id', s.id);
    if (error) toast({ title: 'Erro', description: 'Erro ao atualizar status', variant: 'destructive' });
    else fetchServicos();
  };

  const handleExcluir = async (s: Servico) => {
    const { error } = await api.from('produtos').delete().eq('id', s.id);
    if (error) {
      toast({ title: 'Erro', description: 'Erro ao excluir serviço', variant: 'destructive' });
    } else {
      fetchServicos();
      toast({ title: 'Serviço excluído' });
    }
  };

  const filtrados = useMemo(() => {
    const termo = busca.trim().toLowerCase();
    return servicos.filter((s) => {
      if (termo && !(s.nome || '').toLowerCase().includes(termo) && !(s.codigo || '').toLowerCase().includes(termo)) return false;
      if (filtroCategoria !== 'todos' && s.categoria !== filtroCategoria) return false;
      if (filtroAtivo === 'ativo' && !s.ativo) return false;
      if (filtroAtivo === 'inativo' && s.ativo) return false;
      if (filtroRecorrencia === 'recorrente' && !s.recorrente) return false;
      if (filtroRecorrencia === 'avulso' && s.recorrente) return false;
      return true;
    });
  }, [servicos, busca, filtroCategoria, filtroAtivo, filtroRecorrencia]);

  // Vazios ficam por último nos dois sentidos; o clique alterna crescente, decrescente e sem ordem.
  const ordenados = useMemo(() => {
    if (!ordenacao) return filtrados;
    const { coluna, direcao } = ordenacao;
    const sinal = direcao === 'asc' ? 1 : -1;
    const vazio = (v: string | number | null) => v === null || v === undefined || v === '';
    return [...filtrados].sort((a, b) => {
      const va = valorDaColuna(a, coluna);
      const vb = valorDaColuna(b, coluna);
      if (vazio(va) && vazio(vb)) return 0;
      if (vazio(va)) return 1;
      if (vazio(vb)) return -1;
      if (typeof va === 'number' && typeof vb === 'number') return (va - vb) * sinal;
      return comparaTexto.compare(String(va), String(vb)) * sinal;
    });
  }, [filtrados, ordenacao]);

  const alternarOrdenacao = (coluna: ColunaOrdenavel) =>
    setOrdenacao((atual) => {
      if (atual?.coluna !== coluna) return { coluna, direcao: 'asc' };
      if (atual.direcao === 'asc') return { coluna, direcao: 'desc' };
      return null;
    });

  const cabecalho = (coluna: ColunaOrdenavel, rotulo: string, alinhar: 'left' | 'right' = 'left') => {
    const ativo = ordenacao?.coluna === coluna;
    const Icone = !ativo || !ordenacao ? ArrowUpDown : ordenacao.direcao === 'asc' ? ArrowUp : ArrowDown;
    const aria = !ativo || !ordenacao ? 'none' : ordenacao.direcao === 'asc' ? 'ascending' : 'descending';
    return (
      <TableHead aria-sort={aria} className={alinhar === 'right' ? 'text-right' : undefined}>
        <button
          type="button"
          onClick={() => alternarOrdenacao(coluna)}
          className={cn(
            'inline-flex items-center gap-1 rounded-sm font-semibold hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
            ativo ? 'text-foreground' : 'text-muted-foreground',
          )}
        >
          {rotulo}
          <Icone className={cn('h-3.5 w-3.5 shrink-0', !ativo && 'opacity-50')} aria-hidden="true" />
        </button>
      </TableHead>
    );
  };

  const categoriasUsadas = useMemo(
    () => [...new Set([...categoriasDB.filter((c) => c.active !== false).map((c) => c.name), ...servicos.map((s) => s.categoria).filter(Boolean) as string[]])].sort(),
    [categoriasDB, servicos],
  );

  const ativos = servicos.filter((s) => s.ativo);
  const receitaRecorrenteMensal = ativos
    .filter((s) => s.recorrente)
    .reduce((soma, s) => {
      if (s.recurrence_rule) return soma + Number(s.preco) * cobrancasPorMes(s.recurrence_rule);
      const meses = { mensal: 1, trimestral: 3, semestral: 6, anual: 12 }[s.recurrence_kind as RecorrenciaTipo] ?? 0;
      return meses ? soma + Number(s.preco) / meses : soma;
    }, 0);

  const kpis = [
    { label: 'Serviços Ativos', value: ativos.length, icon: Wrench, color: '#8E5FCF', bg: 'var(--acao)' },
    { label: 'Recorrentes', value: ativos.filter((s) => s.recorrente).length, icon: Repeat, color: '#0EA5E9', bg: 'var(--info)' },
    { label: 'Tabela mensal (recorrentes)', value: formatCurrency(receitaRecorrenteMensal), icon: ShoppingCart, color: '#F59E0B', bg: 'var(--aviso)' },
  ];

  return (
    <div style={{ minHeight: '100vh', background: 'linear-gradient(135deg, #FAFAFC 0%, #F0EAFA 50%, #FAFAFC 100%)', position: 'relative', overflow: 'hidden' }}>
      <div style={{ position: 'fixed', top: '-10%', right: '-5%', width: '500px', height: '500px', borderRadius: '50%', background: 'radial-gradient(circle, rgba(142,95,207,0.12) 0%, transparent 70%)', pointerEvents: 'none', zIndex: 0 }} />
      <div style={{ position: 'fixed', bottom: '-10%', left: '-5%', width: '400px', height: '400px', borderRadius: '50%', background: 'radial-gradient(circle, rgba(71,17,143,0.08) 0%, transparent 70%)', pointerEvents: 'none', zIndex: 0 }} />

      <div style={{ position: 'relative', zIndex: 1 }}>
        <div className="p-4 md:p-8 space-y-6">
          {/* Cabeçalho */}
          <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', flexWrap: 'wrap', gap: '16px' }}>
            <div>
              <PageHeader title="Serviços" subtitle="Serviços avulsos e recorrentes vendidos pela loja" />
            </div>
            {podeGerenciar && (
              <button
                onClick={abrirNovo}
                style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '10px 18px', borderRadius: '12px', border: 'none', background: 'var(--acao)', color: '#fff', fontFamily: 'Gilroy', fontWeight: 700, fontSize: '0.875rem', cursor: 'pointer' }}
              >
                <Plus style={{ width: '16px', height: '16px' }} />
                Novo serviço
              </button>
            )}
          </div>

          {/* Filtros */}
          <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', alignItems: 'center' }}>
            <div className="relative" style={{ flex: '1 1 240px', maxWidth: 360 }}>
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input placeholder="Buscar por ID ou nome de serviço..." value={busca} onChange={(e) => setBusca(e.target.value)} className="pl-9" />
            </div>
            <Select value={filtroCategoria} onValueChange={setFiltroCategoria}>
              <SelectTrigger className="w-[160px]"><SelectValue placeholder="Categoria" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="todos">Categoria</SelectItem>
                {categoriasUsadas.map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}
              </SelectContent>
            </Select>
            <Select value={filtroRecorrencia} onValueChange={setFiltroRecorrencia}>
              <SelectTrigger className="w-[150px]"><SelectValue placeholder="Cobrança" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="todos">Cobrança</SelectItem>
                <SelectItem value="avulso">Avulsos</SelectItem>
                <SelectItem value="recorrente">Recorrentes</SelectItem>
              </SelectContent>
            </Select>
            <Select value={filtroAtivo} onValueChange={setFiltroAtivo}>
              <SelectTrigger className="w-[130px]"><SelectValue placeholder="Status" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="todos">Status</SelectItem>
                <SelectItem value="ativo">Ativos</SelectItem>
                <SelectItem value="inativo">Inativos</SelectItem>
              </SelectContent>
            </Select>
            {podeGerenciar && (
              <button onClick={() => setCategoriasOpen(true)} style={{ ...toolbarButtonStyle, marginLeft: 'auto' }}>
                <Settings2 style={{ width: '14px', height: '14px' }} />
                Categorias
              </button>
            )}
          </div>

          {/* KPIs */}
          <motion.div className="grid gap-4 md:grid-cols-3" variants={staggerContainer} initial="initial" animate="animate">
            {kpis.map((kpi, i) => {
              const Icon = kpi.icon;
              return (
                <motion.div key={kpi.label} variants={staggerItem}>
                  <div
                    style={{ background: 'rgba(255,255,255,0.7)', backdropFilter: 'blur(20px)', borderRadius: '16px', border: '1px solid hsl(var(--border))', padding: '20px', boxShadow: '0 4px 20px rgba(0,0,0,0.04)', transform: 'none', transition: 'all 0.3s ease' }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                      <div style={{ width: '40px', height: '40px', borderRadius: '10px', background: kpi.bg, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                        <Icon style={{ width: '20px', height: '20px', color: 'white' }} />
                      </div>
                      <div>
                        <p style={{ fontSize: '0.75rem', color: '#6B7280', fontFamily: 'Gilroy', fontWeight: 500, margin: 0 }}>{kpi.label}</p>
                        <p style={{ fontSize: '1.5rem', fontFamily: 'Gilroy', fontWeight: 800, color: '#1F2937', margin: 0, lineHeight: 1.2 }}>{kpi.value}</p>
                      </div>
                    </div>
                  </div>
                </motion.div>
              );
            })}
          </motion.div>

          {/* Lista */}
          <div style={{ background: 'rgba(255,255,255,0.7)', backdropFilter: 'blur(20px)', borderRadius: '20px', border: '1px solid rgba(142,95,207,0.1)', overflow: 'hidden' }}>
            <div style={{ padding: '20px 24px', borderBottom: '1px solid rgba(142,95,207,0.08)', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <h2 style={{ fontFamily: 'Gilroy', fontWeight: 700, fontSize: '1rem', color: '#1F2937', margin: 0 }}>Serviços</h2>
              <Badge variant="outline">{filtrados.length} serviços</Badge>
            </div>
            {loading ? (
              <div style={{ padding: '16px 24px' }}>
                <TableSkeleton columns={podeGerenciar ? 7 : 6} rows={5} />
              </div>
            ) : filtrados.length === 0 ? (
              <div style={{ textAlign: 'center', padding: '48px 24px', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '12px' }}>
                <div style={{ width: '64px', height: '64px', borderRadius: '20px', background: 'var(--acao)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <Wrench style={{ width: '28px', height: '28px', color: 'white' }} />
                </div>
                <p style={{ fontFamily: 'Gilroy', fontWeight: 600, color: '#374151', margin: 0 }}>
                  {servicos.length === 0 ? 'Nenhum serviço cadastrado' : 'Nenhum serviço encontrado'}
                </p>
                <p style={{ fontFamily: 'Gilroy', color: '#9CA3AF', fontSize: '0.875rem', margin: 0 }}>
                  {servicos.length === 0 ? 'Cadastre serviços como montagem, instalação ou manutenção.' : 'Tente ajustar os filtros.'}
                </p>
              </div>
            ) : (
              // Rolagem horizontal só dentro do cartão: em 375px a página não ganha largura extra.
              <div className="overflow-x-auto">
                <Table className="min-w-[640px]">
                  <TableHeader>
                    <TableRow className="hover:bg-transparent">
                      <TableHead className="hidden w-12 md:table-cell"><span className="sr-only">Ícone</span></TableHead>
                      {cabecalho('codigo', 'ID')}
                      {cabecalho('nome', 'Serviço')}
                      {cabecalho('categoria', 'Categoria')}
                      {cabecalho('cobranca', 'Cobrança')}
                      {cabecalho('valor', 'Valor', 'right')}
                      {cabecalho('status', 'Status')}
                      {podeGerenciar && <TableHead className="text-right">Ações</TableHead>}
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {ordenados.map((s) => {
                      const ultimaVenda = vendidos[s.id];
                      const sufixo = sufixoRecorrencia({ recurring: s.recorrente, recurrence_kind: s.recurrence_kind });
                      const corCategoria = corDaCategoria(s.categoria);
                      const IconeLinha = iconeDaCategoria(s.categoria) ?? (s.recorrente ? Repeat : Wrench);
                      return (
                        <TableRow key={s.id} className={cn(!s.ativo && 'opacity-60')}>
                          <TableCell className="hidden md:table-cell">
                            <div className="h-9 w-9 rounded-lg flex items-center justify-center" style={{ backgroundColor: corCategoria ? `${corCategoria}1F` : 'rgba(142,95,207,0.12)' }}>
                              <IconeLinha className="h-4 w-4" style={{ color: corCategoria ?? '#8E5FCF' }} />
                            </div>
                          </TableCell>
                          <TableCell className="whitespace-nowrap font-mono text-xs font-semibold text-primary">{s.codigo || '—'}</TableCell>
                          <TableCell className="min-w-[180px]">
                            <p className="font-medium">{s.nome}</p>
                            {s.descricao && <p className="max-w-[280px] truncate text-xs text-muted-foreground">{s.descricao}</p>}
                            <p className="mt-0.5 flex items-center gap-1 text-xs text-muted-foreground">
                              <ShoppingCart className="h-3 w-3 shrink-0" />
                              {ultimaVenda ? `Últ. venda: ${new Date(ultimaVenda + 'T00:00:00').toLocaleDateString('pt-BR')}` : 'Sem vendas ainda'}
                            </p>
                          </TableCell>
                          <TableCell>
                            {s.categoria ? <Badge variant="outline">{s.categoria}</Badge> : <span className="text-muted-foreground">—</span>}
                          </TableCell>
                          <TableCell>
                            <Badge variant="outline" className={cn('gap-1', s.recorrente ? 'bg-sky-500/10 border-sky-500 text-sky-600' : 'border-transparent bg-[#F2E56B] font-semibold text-[#32066D]')}>
                              {s.recorrente ? <Repeat className="h-3 w-3" /> : <Receipt className="h-3 w-3" />}
                              {s.recorrente ? labelRecorrencia(s.recurrence_kind) : 'Avulso'}
                            </Badge>
                          </TableCell>
                          <TableCell className="whitespace-nowrap text-right font-bold tabular-nums text-foreground">
                            {formatCurrency(Number(s.preco))}
                            {sufixo && <span className="text-xs font-normal text-muted-foreground">{sufixo}</span>}
                          </TableCell>
                          <TableCell className="whitespace-nowrap">
                            <span className="inline-flex items-center gap-1.5 text-sm">
                              <span className="h-2 w-2 rounded-full" style={{ backgroundColor: s.ativo ? 'hsl(var(--success))' : 'hsl(var(--muted-foreground))' }} />
                              {s.ativo ? 'Ativo' : 'Inativo'}
                            </span>
                          </TableCell>
                          {podeGerenciar && (
                            <TableCell className="whitespace-nowrap text-right">
                              <div className="flex justify-end gap-1">
                                <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => abrirEdicao(s)} title="Editar" aria-label={`Editar ${s.nome}`}>
                                  <Edit className="h-4 w-4" />
                                </Button>
                                <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => handleDuplicar(s)} title="Duplicar" aria-label={`Duplicar ${s.nome}`}>
                                  <Copy className="h-4 w-4" />
                                </Button>
                                <Button variant="ghost" size="icon" className="h-8 w-8 text-destructive" onClick={() => setParaExcluir(s)} title="Excluir" aria-label={`Excluir ${s.nome}`}>
                                  <Trash2 className="h-4 w-4" />
                                </Button>
                              </div>
                            </TableCell>
                          )}
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Cadastro / edição */}
      <Dialog open={formOpen} onOpenChange={setFormOpen}>
        <DialogContent className="w-[calc(100vw-1.5rem)] grid-cols-[minmax(0,1fr)] p-4 sm:w-full sm:max-w-[560px] sm:p-6 max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editando ? 'Editar Serviço' : 'Novo Serviço'}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="space-y-2 sm:col-span-2">
                <Label htmlFor="srv-nome">Nome do Serviço *</Label>
                <Input id="srv-nome" value={form.nome} onChange={(e) => setForm({ ...form, nome: e.target.value })} placeholder="Ex: Montagem de berço" />
              </div>
              <div className="space-y-2">
                <Label htmlFor="srv-codigo">Código</Label>
                <Input id="srv-codigo" value={form.codigo} onChange={(e) => setForm({ ...form, codigo: e.target.value })} placeholder="Automático" />
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="srv-descricao">Descrição</Label>
              <Textarea id="srv-descricao" rows={2} value={form.descricao} onChange={(e) => setForm({ ...form, descricao: e.target.value })} placeholder="O que está incluído no serviço" />
            </div>
            <div className="space-y-2">
              <Label htmlFor="srv-preco">Preço *</Label>
              <Input id="srv-preco" type="number" inputMode="decimal" min={0} step="0.01" value={form.preco || ''} onChange={(e) => setForm({ ...form, preco: parseFloat(e.target.value) || 0 })} />
            </div>
            <div className="space-y-2">
              <Label>Categoria</Label>
              <div className="flex flex-wrap gap-2">
              <div className="min-w-[12rem] flex-1">
              <Select value={form.categoria || 'nenhuma'} onValueChange={(v) => setForm({ ...form, categoria: v === 'nenhuma' ? '' : v })}>
                <SelectTrigger><SelectValue placeholder="Selecione" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="nenhuma">Sem categoria</SelectItem>
                  {categoriasUsadas.map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}
                </SelectContent>
              </Select>
              </div>
              {podeGerenciar && companyId && (
                <Button type="button" variant="outline" className="gap-2" onClick={() => { setCategoriaDoForm(true); setCategoriasOpen(true); }}>
                  <Plus className="h-4 w-4" />
                  Nova categoria
                </Button>
              )}
              </div>
            </div>

            <div className="rounded-lg border p-3 sm:p-4">
              <p className="text-xs text-muted-foreground mb-3">O preço acima é a tarifa fixa. Os itens abaixo somam a ela.</p>
              {opcoesSalvas ? (
                <EditorOpcoes opcoes={opcoes} onChange={setOpcoes} />
              ) : (
                <p className="text-sm text-muted-foreground">Carregando tarifas...</p>
              )}
            </div>

            <div className="rounded-lg border p-4 space-y-3">
              <div className="flex items-center justify-between gap-4">
                <div>
                  <Label htmlFor="srv-recorrente">Serviço recorrente</Label>
                  <p className="text-xs text-muted-foreground">
                    Ao vender, o sistema gera uma conta a receber por cobrança.
                  </p>
                </div>
                <Switch
                  id="srv-recorrente"
                  checked={form.recorrente}
                  onCheckedChange={(v) => setForm({ ...form, recorrente: v, recurrence_kind: v ? form.recurrence_kind || 'mensal' : '' })}
                />
              </div>
              {form.recorrente && (
                <div className="space-y-2">
                  <Label>Periodicidade *</Label>
                  <Select value={form.recurrence_kind} onValueChange={(v) => setForm({
                    ...form,
                    recurrence_kind: v as FormServico['recurrence_kind'],
                    recurrence_rule: v === 'personalizado' ? form.recurrence_rule ?? regraDoTipo(form.recurrence_kind, 12) : form.recurrence_rule,
                  })}>
                    <SelectTrigger><SelectValue placeholder="Selecione" /></SelectTrigger>
                    <SelectContent>
                      {RECORRENCIA_OPCOES.map((o) => <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>)}
                      <SelectItem value="personalizado">Personalizada…</SelectItem>
                    </SelectContent>
                  </Select>
                  {form.recurrence_kind === 'personalizado' && form.recurrence_rule && (
                    <RecorrenciaEditor value={form.recurrence_rule} onChange={(regra) => setForm({ ...form, recurrence_rule: regra })} />
                  )}
                  <p className="text-xs text-muted-foreground">O preço informado vale para cada cobrança.</p>
                </div>
              )}
            </div>

            <div className="flex items-center gap-2">
              <Switch id="srv-ativo" checked={form.ativo} onCheckedChange={(v) => setForm({ ...form, ativo: v })} />
              <Label htmlFor="srv-ativo">Serviço ativo</Label>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <Button variant="outline" onClick={() => setFormOpen(false)}>Cancelar</Button>
              <Button onClick={() => handleSalvar()} disabled={salvando}>{salvando ? 'Salvando...' : 'Salvar'}</Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {companyId && (
        <GerenciarCategoriasDialog
          open={categoriasOpen}
          onOpenChange={(aberto) => {
            setCategoriasOpen(aberto);
            if (!aberto) setCategoriaDoForm(false);
          }}
          iniciarAdicionando={categoriaDoForm}
          onCriada={(nome) => {
            if (!categoriaDoForm) return;
            setForm((atual) => ({ ...atual, categoria: nome }));
            setCategoriaDoForm(false);
            setCategoriasOpen(false);
          }}
          companyId={companyId}
          tipo="servico"
          onCategoriasChange={() => { fetchCategorias(); fetchServicos(); }}
        />
      )}

      {/* Exclusão: serviço já vendido não é excluído, para não deixar vendas sem item. */}
      <AlertDialog open={!!nomeRepetido} onOpenChange={(open) => !open && setNomeRepetido(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Já existe um serviço com este nome</AlertDialogTitle>
            <AlertDialogDescription>
              "{nomeRepetido?.nome}"{nomeRepetido?.codigo ? ` (código ${nomeRepetido.codigo})` : ''} já está cadastrado{nomeRepetido?.ativo === false ? ', mas inativo' : ''}. Com nomes iguais, fica difícil saber qual escolher na venda.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <Button variant="outline" onClick={() => { setNomeRepetido(null); handleSalvar(true); }}>Salvar mesmo assim</Button>
            <Button onClick={() => setNomeRepetido(null)}>Mudar o nome</Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={!!paraExcluir} onOpenChange={(open) => !open && setParaExcluir(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{paraExcluir && vendidos[paraExcluir.id] ? 'Serviço já foi vendido' : 'Excluir serviço?'}</AlertDialogTitle>
            <AlertDialogDescription>
              {paraExcluir && vendidos[paraExcluir.id]
                ? 'Este serviço aparece em vendas e não pode ser excluído. Você pode desativá-lo para que não apareça mais em novas vendas.'
                : 'Tem certeza que deseja excluir este serviço? Essa ação não pode ser desfeita.'}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            {paraExcluir && vendidos[paraExcluir.id] ? (
              paraExcluir.ativo ? (
                <Button onClick={() => { handleToggleAtivo(paraExcluir); setParaExcluir(null); }}>Desativar serviço</Button>
              ) : (
                <Button onClick={() => setParaExcluir(null)}>Entendi</Button>
              )
            ) : (
              <>
                <Button variant="outline" onClick={() => { if (paraExcluir) handleExcluir(paraExcluir); setParaExcluir(null); }}>
                  Sim, excluir
                </Button>
                <Button onClick={() => setParaExcluir(null)}>Não, manter</Button>
              </>
            )}
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
};

export default Servicos;
