import React, { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
  Plus, Search, Trash2, Edit, Tag, BarChart3, AlertCircle, CheckCircle2, FileCode, FileSpreadsheet, Copy,
  AlertTriangle, Layers, Download, ChevronDown, FolderPlus, ArrowLeft,
} from 'lucide-react';
import {
  Abas, Bolinha, BotaoFiltros, CampoBusca, CampoCodigo, CampoReais, Chave, FaixaAviso, GrupoFiltro, ModalCadastro,
  SelectNativo, TelaPagina, Th, linhaClicavel, useOrdenacao,
} from '@/components/telas/Tela';
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogDescription,
  AlertDialogFooter,
} from '@/components/ui/alert-dialog';
import ExcelJS from 'exceljs';

import { TableSkeleton } from '@/components/ui/table-skeleton';
import { cn } from '@/lib/utils';
import { useToast } from '@/hooks/use-toast';
import { useAuth } from '@/hooks/useAuth';
import { useUserRole } from '@/hooks/useUserRole';
import { useNavigate } from 'react-router-dom';
import { api } from '@/lib/api';
import { GerenciarCategoriasDialog, CategoriaDB } from '@/components/produtos/GerenciarCategoriasDialog';
import { ModalEtiquetas } from '@/components/etiquetas/ModalEtiquetas';
import { GradeVariacoes } from '@/components/produtos/GradeVariacoes';
import { useEmpresa } from '@/hooks/useEmpresa';
import { estoqueDoProduto, somarVariacoes } from '@/lib/estoque';
import { localizarColunas, planejarItemXml } from '@/lib/importacao-produtos';
import { Cell, ResponsiveContainer, Tooltip, BarChart, Bar, XAxis, YAxis, CartesianGrid } from 'recharts';
import { DonutChart } from '@/components/charts/DonutChart';
import { XmlImportDialog, ProdutoXml, FornecedorXml, DestinatarioXml } from '@/components/produtos/XmlImportDialog';

interface Fornecedor {
  id: string;
  name: string;
}
interface Produto {
  id: string;
  user_id: string;
  name: string;
  code: string | null;
  descricao: string | null;
  preco: number;
  custo: number | null;
  estoque: number | null;
  minimum_stock: number | null;
  categoria: string | null;
  active: boolean | null;
  supplier_id: string | null;
  fornecedores: Fornecedor | null;
  ncm: string | null;
  cfop: string | null;
  origem: string | null;
  commercial_unit: string | null;
  ean: string | null;
  has_variants: boolean | null;
  created_at: string;
  updated_at: string;
}

interface UltimaVenda {
  product_id: string;
  sold_on: string;
}

const FALLBACK_COLORS: Record<string, string> = {
  'Acessório': '#8b5cf6',
  'Berço': '#0ea5e9',
  'Blusas': '#ec4899',
  'Bolsa': '#06b6d4',
  'Calça': '#f59e0b',
  'Calçado': '#f97316',
  'Cama': '#7c3aed',
  'Cômoda': '#059669',
  'Conjunto': '#10b981',
  'Macacão': '#6366f1',
  'Móveis': '#2563eb',
  'Vestido': '#84cc16',
  'Outros': '#6b7280',
};

// Helpers de margem
const calcMargem = (preco: number, custo: number | null) => {
  if (!custo || custo <= 0 || preco <= 0) return null;
  const valor = preco - custo;
  const percentual = valor / preco;
  return { valor, percentual };
};

const getMargemColor = (percentual: number) => {
  if (percentual >= 0.4) return 'text-emerald-600 dark:text-emerald-400';
  if (percentual >= 0.2) return 'text-amber-600 dark:text-amber-400';
  return 'text-red-600 dark:text-red-400';
};

const getMargemBg = (percentual: number) => {
  if (percentual >= 0.4) return 'bg-emerald-500/10 border-transparent';
  if (percentual >= 0.2) return 'bg-amber-500/10 border-transparent';
  return 'bg-red-500/10 border-transparent';
};

type SituacaoEstoque = 'zerado' | 'baixo' | 'ok';

const getEstoqueStatus = (estoque: number | null, estoqueMinimo: number | null): SituacaoEstoque => {
  const qty = estoque ?? 0;
  const min = estoqueMinimo ?? 0;
  if (qty === 0) return 'zerado';
  if (min > 0 && qty <= min) return 'baixo';
  return 'ok';
};

const Produtos = () => {
  const { toast } = useToast();
  const { pode } = useUserRole();
  const { user, loading: authLoading } = useAuth();
  const { companyId } = useEmpresa();
  const navigate = useNavigate();
  const [dialogOpen, setDialogOpen] = useState(false);
  // Modal largo de cadastro e edição (o mesmo para os dois).
  const [formAberto, setFormAberto] = useState(false);
  const [aba, setAba] = useState<'preco' | 'fiscal'>('preco');
  const [codigoAuto, setCodigoAuto] = useState(true);
  const [proximoCodigo, setProximoCodigo] = useState('');
  const [novoComVariacoes, setNovoComVariacoes] = useState(false);
  const [salvando, setSalvando] = useState(false);
  // Etiquetas de um produto só (aberto pelo cadastro) ou da lista filtrada.
  const [etiquetaDe, setEtiquetaDe] = useState<Produto[] | null>(null);
  const [importDialogOpen, setImportDialogOpen] = useState(false);
  const [xmlImportDialogOpen, setXmlImportDialogOpen] = useState(false);
  const [chartDialogOpen, setChartDialogOpen] = useState(false);
  const [modalEtiqueta, setModalEtiqueta] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  // Filtros do botão "Filtros": cada grupo soma opções (ou); grupos diferentes se somam (e).
  const [filtroFornecedores, setFiltroFornecedores] = useState<string[]>([]);
  const [filtroCategorias, setFiltroCategorias] = useState<string[]>([]);
  const [filtroEstoque, setFiltroEstoque] = useState<SituacaoEstoque[]>([]);
  const [filtroAtivo, setFiltroAtivo] = useState<('ativo' | 'inativo')[]>([]);
  const [produtos, setProdutos] = useState<Produto[]>([]);
  const [fornecedores, setFornecedores] = useState<Fornecedor[]>([]);
  // Soma do estoque das variações ativas, por produto.
  const [saldoVariacoes, setSaldoVariacoes] = useState<Record<string, number>>({});
  const estoqueDe = (produto: Produto) => estoqueDoProduto(produto, saldoVariacoes);
  const [loading, setLoading] = useState(true);
  const [editingProduto, setEditingProduto] = useState<Produto | null>(null);
  const [importedProdutos, setImportedProdutos] = useState<any[]>([]);
  const [importLoading, setImportLoading] = useState(false);
  const [importErrors, setImportErrors] = useState<string[]>([]);
  const [categoriasDialogOpen, setCategoriasDialogOpen] = useState(false);
  const [categoriasDB, setCategoriasDB] = useState<CategoriaDB[]>([]);
  const [ultimasVendas, setUltimasVendas] = useState<Record<string, string>>({});

  const getCategoriaColor = (categoria: string | null): string => {
    if (!categoria) return FALLBACK_COLORS['Outros'];
    const cat = categoriasDB.find(c => c.name === categoria);
    if (cat?.cor) return cat.cor;
    return FALLBACK_COLORS[categoria] || FALLBACK_COLORS['Outros'];
  };

  const [novoProduto, setNovoProduto] = useState({
    name: '',
    code: '',
    supplier_id: '',
    preco: 0,
    custo: 0,
    estoque: 0,
    minimum_stock: 0,
    categoria: '',
    active: true,
    ncm: '',
    cfop: '5102',
    origem: '0',
    commercial_unit: 'UN',
    ean: ''
  });
  const [editProduto, setEditProduto] = useState({
    name: '',
    code: '',
    supplier_id: '',
    preco: 0,
    custo: 0,
    estoque: 0,
    minimum_stock: 0,
    categoria: '',
    active: true,
    ncm: '',
    cfop: '5102',
    origem: '0',
    commercial_unit: 'UN',
    ean: ''
  });
  const [eanSearch, setEanSearch] = useState('');
  const [eanSearching, setEanSearching] = useState(false);
  const [produtoEncontrado, setProdutoEncontrado] = useState<Produto | null>(null);

  useEffect(() => {
    if (!authLoading && !user) {
      navigate('/auth');
    }
  }, [user, authLoading, navigate]);

  const fetchCategoriasDB = async () => {
    if (!companyId) return;
    const { data } = await api
      .from('product_category')
      .select('*')
      .eq('company_id', companyId)
      .eq('kind', 'produto')
      .order('name');
    setCategoriasDB(data as CategoriaDB[] || []);
  };

  const fetchUltimasVendas = async () => {
    if (!companyId) return;
    // Get the most recent sale date for each product via itens_venda
    const { data } = await api
      .from('sale_item')
      .select('product_id, sale_id, sale!inner(sold_on, company_id)')
      .eq('sale.company_id', companyId)
      .order('created_at', { ascending: false });

    if (data) {
      const map: Record<string, string> = {};
      for (const item of data) {
        const prodId = item.product_id;
        const soldOn = (item as any).sale?.sold_on ?? (item as any).vendas?.sold_on;
        if (soldOn && !map[prodId]) {
          map[prodId] = soldOn;
        }
      }
      setUltimasVendas(map);
    }
  };

  useEffect(() => {
    if (user && companyId) {
      fetchProdutos();
      fetchFornecedores();
      fetchCategoriasDB();
      fetchUltimasVendas();
    } else if (!companyId) {
      setLoading(false);
    }
  }, [user, companyId]);

  const fetchFornecedores = async () => {
    if (!companyId) return;
    const { data } = await api.from('supplier').select('id, name').eq('active', true).eq('company_id', companyId).order('name', { ascending: true });
    setFornecedores(data || []);
  };

  const fetchProdutos = async () => {
    if (!companyId) return;
    setLoading(true);
    let allProducts: any[] = [];
    let from = 0;
    const pageSize = 1000;
    let hasMore = true;
    while (hasMore) {
      const { data, error } = await api
        .from('product')
        .select('*, supplier(id, name)')
        .eq('company_id', companyId)
        .eq('kind', 'produto')
        .order('name', { ascending: true })
        .range(from, from + pageSize - 1);
      if (error) {
        toast({ title: "Erro", description: "Erro ao carregar produtos", variant: "destructive" });
        setLoading(false);
        return;
      }
      allProducts = allProducts.concat(data || []);
      hasMore = (data?.length || 0) === pageSize;
      from += pageSize;
    }
    const { data: variacoes, error: erroVariacoes } = allProducts.some(p => p.has_variants)
      ? await api.from('product_variant').select('product_id, estoque').eq('company_id', companyId).eq('active', true)
      : { data: [], error: null };
    if (erroVariacoes) {
      toast({ title: "Erro", description: "Erro ao carregar o estoque das variações", variant: "destructive" });
    } else {
      setSaldoVariacoes(somarVariacoes((variacoes ?? []) as { product_id: string; estoque: number }[]));
    }
    setProdutos(allProducts);
    setLoading(false);
  };

  const gerarProximoCodigo = async () => {
    try {
      let allCodigos: string[] = [];
      let from = 0;
      const pageSize = 1000;
      let hasMore = true;
      while (hasMore) {
        const { data } = await api.from('product').select('code').eq('company_id', companyId).range(from, from + pageSize - 1);
        if (data) {
          allCodigos = allCodigos.concat(data.map(p => p.code || '0'));
        }
        hasMore = (data?.length || 0) === pageSize;
        from += pageSize;
      }
      let maxNum = 0;
      for (const cod of allCodigos) {
        const num = parseInt(cod, 10);
        if (!isNaN(num) && num > maxNum) maxNum = num;
      }
      return String(maxNum + 1).padStart(6, '0');
    } catch {
      return '000001';
    }
  };

  const handleBuscarProduto = async () => {
    if (!companyId) return;
    setEanSearching(true);
    setProdutoEncontrado(null);

    // 1️⃣ Busca por EAN
    if (eanSearch.trim()) {
      const { data: byEan } = await api
        .from('product')
        .select('*, supplier(id, name)')
        .eq('company_id', companyId)
        .eq('kind', 'produto')
        .eq('ean', eanSearch.trim())
        .limit(1);
      if (byEan && byEan.length > 0) {
        setProdutoEncontrado(byEan[0] as unknown as Produto);
        setEanSearching(false);
        toast({ title: "Produto encontrado!", description: `"${byEan[0].name}" já cadastrado com este EAN.` });
        return;
      }
    }

    // 2️⃣ Busca por name
    if (novoProduto.name.trim()) {
      const { data: byName } = await api
        .from('product')
        .select('*, supplier(id, name)')
        .eq('company_id', companyId)
        .eq('kind', 'produto')
        .ilike('name', novoProduto.name.trim())
        .limit(1);
      if (byName && byName.length > 0) {
        setProdutoEncontrado(byName[0] as unknown as Produto);
        setEanSearching(false);
        toast({ title: "Produto encontrado!", description: `"${byName[0].name}" já cadastrado com este nome.` });
        return;
      }
    }

    // 3️⃣ Não encontrou → continuar para criação
    setEanSearching(false);
    if (eanSearch.trim()) {
      setNovoProduto(prev => ({ ...prev, ean: eanSearch.trim() }));
    }
    irParaCadastro();
    toast({ title: "Produto não encontrado", description: "Preencha os dados para criar um novo produto." });
  };

  // Da busca para o modal de cadastro. Fechar a busca por código não dispara o onOpenChange, então o que foi digitado fica.
  const irParaCadastro = () => {
    setDialogOpen(false);
    setEditingProduto(null);
    setAba('preco');
    setCodigoAuto(true);
    setProximoCodigo('');
    gerarProximoCodigo().then(setProximoCodigo);
    setFormAberto(true);
  };

  const handleSalvar = async () => {
    if (!novoProduto.name || !novoProduto.preco || !user) {
      toast({ title: "Erro", description: "Preencha todos os campos obrigatórios", variant: "destructive" });
      return;
    }
    setSalvando(true);
    const codigoFinal = (!codigoAuto && novoProduto.code.trim()) || await gerarProximoCodigo();
    const { data: criado, error } = await api.from('product').insert({
      user_id: user.id,
      company_id: companyId,
      kind: 'produto',
      name: novoProduto.name,
      code: codigoFinal,
      supplier_id: novoProduto.supplier_id || null,
      preco: novoProduto.preco,
      custo: novoProduto.custo || null,
      estoque: novoProduto.estoque || 0,
      minimum_stock: novoProduto.minimum_stock || 0,
      categoria: novoProduto.categoria || 'Outros',
      active: novoProduto.active,
      ncm: novoProduto.ncm || null,
      cfop: novoProduto.cfop || '5102',
      origem: novoProduto.origem || '0',
      commercial_unit: novoProduto.commercial_unit || 'UN',
      ean: novoProduto.ean || null,
      has_variants: novoComVariacoes,
    }).select('*, supplier(id, name)').single();
    setSalvando(false);
    if (error) {
      toast({ title: "Erro", description: error.code === '23505' ? "Este código já está em uso" : "Erro ao cadastrar produto", variant: "destructive" });
    } else if (novoComVariacoes && criado) {
      // A grade precisa do produto salvo: o modal segue aberto, já na edição, para lançar as variações.
      resetCreateDialog();
      fetchProdutos();
      handleEdit(criado as unknown as Produto);
      toast({ title: "Produto salvo", description: "Agora adicione as variações." });
    } else {
      resetCreateDialog();
      setFormAberto(false);
      fetchProdutos();
      toast({ title: "Sucesso!", description: "Produto cadastrado com sucesso" });
    }
  };

  const resetCreateDialog = () => {
    setNovoProduto({ name: '', code: '', supplier_id: '', preco: 0, custo: 0, estoque: 0, minimum_stock: 0, categoria: '', active: true, ncm: '', cfop: '5102', origem: '0', commercial_unit: 'UN', ean: '' });
    setEanSearch('');
    setProdutoEncontrado(null);
    setNovoComVariacoes(false);
  };

  const handleEdit = (produto: Produto) => {
    setEditingProduto(produto);
    setEditProduto({
      name: produto.name,
      code: produto.code || '',
      supplier_id: produto.supplier_id || '',
      preco: Number(produto.preco),
      custo: Number(produto.custo) || 0,
      estoque: produto.estoque || 0,
      minimum_stock: produto.minimum_stock || 0,
      categoria: produto.categoria || '',
      active: produto.active ?? true,
      ncm: produto.ncm || '',
      cfop: produto.cfop || '5102',
      origem: produto.origem || '0',
      commercial_unit: produto.commercial_unit || 'UN',
      ean: produto.ean || ''
    });
    setAba('preco');
    setCodigoAuto(!produto.code);
    if (!produto.code) gerarProximoCodigo().then(setProximoCodigo);
    setFormAberto(true);
  };

  const handleAtivarVariacoes = async (produto: Produto) => {
    await api.from('product').update({ has_variants: true }).eq('id', produto.id);
    fetchProdutos();
    setEditingProduto({ ...produto, has_variants: true });
  };

  const handleSalvarEdicao = async () => {
    if (!editingProduto || !editProduto.name || !editProduto.preco) {
      toast({ title: "Erro", description: "Preencha todos os campos obrigatórios", variant: "destructive" });
      return;
    }
    setSalvando(true);
    const codigoFinal = (!codigoAuto && editProduto.code.trim()) || await gerarProximoCodigo();
    const { error } = await api.from('product').update({
      name: editProduto.name,
      code: codigoFinal,
      supplier_id: editProduto.supplier_id || null,
      preco: editProduto.preco,
      custo: editProduto.custo || null,
      // Com variações, o estoque é o da grade: não regravar o saldo do cadastro.
      ...(editingProduto.has_variants ? {} : { estoque: editProduto.estoque || 0 }),
      minimum_stock: editProduto.minimum_stock || 0,
      categoria: editProduto.categoria || 'Outros',
      active: editProduto.active,
      ncm: editProduto.ncm || null,
      cfop: editProduto.cfop || '5102',
      origem: editProduto.origem || '0',
      commercial_unit: editProduto.commercial_unit || 'UN',
      ean: editProduto.ean || null
    }).eq('id', editingProduto.id);
    setSalvando(false);
    if (error) {
      toast({ title: "Erro", description: error.code === '23505' ? "Este código já está em uso" : "Erro ao atualizar produto", variant: "destructive" });
    } else {
      setFormAberto(false);
      setEditingProduto(null);
      fetchProdutos();
      toast({ title: "Sucesso!", description: "Produto atualizado com sucesso" });
    }
  };

  const [produtoToDelete, setProdutoToDelete] = useState<string | null>(null);

  const handleDelete = async (id: string) => {
    const { error } = await api.from('product').delete().eq('id', id);
    if (error) {
      toast({ title: "Erro", description: "Erro ao excluir produto", variant: "destructive" });
    } else {
      fetchProdutos();
      toast({ title: "Sucesso!", description: "Produto excluído com sucesso" });
    }
  };

  const handleToggleAtivo = async (produto: Produto) => {
    const { error } = await api.from('product').update({ active: !produto.active }).eq('id', produto.id);
    if (error) {
      toast({ title: "Erro", description: "Erro ao atualizar status", variant: "destructive" });
    } else {
      fetchProdutos();
    }
  };

  const handleDuplicar = async (produto: Produto) => {
    if (!user) return;
    const novoCodigo = await gerarProximoCodigo();
    const { error } = await api.from('product').insert({
      user_id: user.id,
      company_id: companyId,
      kind: 'produto',
      name: `${produto.name} (cópia)`,
      code: novoCodigo,
      supplier_id: produto.supplier_id,
      preco: produto.preco,
      custo: produto.custo,
      estoque: 0,
      minimum_stock: produto.minimum_stock || 0,
      categoria: produto.categoria || 'Outros',
      active: true,
      ncm: produto.ncm,
      cfop: produto.cfop || '5102',
      origem: produto.origem || '0',
      commercial_unit: produto.commercial_unit || 'UN'
    });
    if (error) {
      toast({ title: "Erro", description: "Erro ao duplicar produto", variant: "destructive" });
    } else {
      fetchProdutos();
      toast({ title: "Sucesso!", description: "Produto duplicado com sucesso" });
    }
  };

  const formatCurrency = (value: number) => {
    return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(value);
  };

  // Dados para o gráfico de produtos por fornecedor
  const CHART_COLORS = ['#8b5cf6', '#ec4899', '#f59e0b', '#06b6d4', '#10b981', '#f97316', '#6366f1', '#84cc16'];
  const produtosPorFornecedor = fornecedores.map((f, index) => ({
    name: f.name,
    value: produtos.filter(p => p.supplier_id === f.id).length,
    color: CHART_COLORS[index % CHART_COLORS.length]
  })).filter(item => item.value > 0);
  const produtosSemFornecedor = produtos.filter(p => !p.supplier_id).length;
  if (produtosSemFornecedor > 0) {
    produtosPorFornecedor.push({ name: 'Sem Fornecedor', value: produtosSemFornecedor, color: '#6b7280' });
  }

  const parseNumericValue = (value: string | number | null | undefined): number | null => {
    if (value === null || value === undefined || value === '') return null;
    if (typeof value === 'number') return value;
    let cleaned = value.toString().replace(/\s/g, '').replace(/[R$€$]/g, '');
    if (!cleaned) return null;
    const lastDot = cleaned.lastIndexOf('.');
    const lastComma = cleaned.lastIndexOf(',');
    if (lastDot === -1 && lastComma === -1) return parseFloat(cleaned) || null;
    if (lastDot > lastComma) { cleaned = cleaned.replace(/,/g, ''); }
    else if (lastComma > lastDot) { cleaned = cleaned.replace(/\./g, '').replace(',', '.'); }
    const num = parseFloat(cleaned);
    return isNaN(num) ? null : num;
  };

  const parseRows = (headers: string[], rows: string[][]) => {
    const {
      nome: nomeIndex, preco: precoIndex, custo: custoIndex, estoque: estoqueIndex,
      categoria: categoriaIndex, fornecedor: fornecedorIndex, codigo: codigoIndex,
    } = localizarColunas(headers);

    if (nomeIndex === -1 || precoIndex === -1) {
      toast({ title: "Colunas não encontradas", description: "O arquivo precisa ter as colunas 'nome' e 'preço'.", variant: "destructive" });
      return;
    }

    const parsedProdutos: any[] = [];
    const errors: string[] = [];

    for (let i = 0; i < rows.length; i++) {
      const values = rows[i];
      const name = values[nomeIndex]?.trim();
      const preco = parseNumericValue(values[precoIndex]);
      if (!name) { errors.push(`Linha ${i + 2}: Nome do produto é obrigatório`); continue; }
      if (preco === null || preco <= 0) { errors.push(`Linha ${i + 2}: Preço inválido para "${name}"`); continue; }
      const custo = custoIndex !== -1 ? (parseNumericValue(values[custoIndex]) ?? 0) : 0;
      const estoque = estoqueIndex !== -1 ? (parseInt(String(values[estoqueIndex])) || 0) : 0;
      const categoria = categoriaIndex !== -1 ? values[categoriaIndex]?.trim() : 'Outros';
      const fornecedorNome = fornecedorIndex !== -1 ? values[fornecedorIndex]?.trim() : '';
      const code = codigoIndex !== -1 ? values[codigoIndex]?.trim() : '';
      const fornecedor = fornecedores.find(f => f.name.toLowerCase() === fornecedorNome?.toLowerCase());
      parsedProdutos.push({ name, preco, custo, estoque, categoria: categoria || 'Outros', code: code || null, supplier_id: fornecedor?.id || null, supplier_name: fornecedorNome || null, active: true });
    }

    setImportedProdutos(parsedProdutos);
    setImportErrors(errors);
  };

  const handleFileUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    const isExcel = file.name.endsWith('.xlsx') || file.name.endsWith('.xls');
    if (isExcel) {
      const reader = new FileReader();
      reader.onload = async (e) => {
        try {
          const buffer = e.target?.result as ArrayBuffer;
          const workbook = new ExcelJS.Workbook();
          await workbook.xlsx.load(buffer);
          const sheet = workbook.worksheets[0];
          if (!sheet || sheet.rowCount < 1) { toast({ title: "Erro", description: "Planilha vazia ou sem dados", variant: "destructive" }); return; }
          const jsonData: string[][] = [];
          sheet.eachRow((row) => {
            jsonData.push(row.values ? (row.values as any[]).slice(1).map((v: any) => String(v ?? '')) : []);
          });
          if (jsonData.length < 2) { toast({ title: "Erro", description: "Planilha vazia ou sem dados suficientes", variant: "destructive" }); return; }
          const headers = jsonData[0].map((h: any) => String(h ?? '').trim().toLowerCase().replace(/['"]/g, ''));
          const rows = jsonData.slice(1).map((row: any[]) => row.map((cell: any) => String(cell ?? ''))).filter((row: string[]) => row.some(c => c.trim()));
          parseRows(headers, rows);
        } catch (err) {
          toast({ title: "Erro", description: "Não foi possível ler o arquivo Excel", variant: "destructive" });
        }
      };
      reader.readAsArrayBuffer(file);
    } else {
      const reader = new FileReader();
      reader.onload = e => {
        const text = e.target?.result as string;
        const lines = text.split('\n').filter(line => line.trim());
        if (lines.length < 2) { toast({ title: "Erro", description: "Arquivo vazio ou sem dados", variant: "destructive" }); return; }
        const separator = lines[0].includes(';') ? ';' : ',';
        const headers = lines[0].split(separator).map(h => h.trim().toLowerCase().replace(/['"]/g, ''));
        const rows = lines.slice(1).map(line => line.split(separator).map(v => v.trim().replace(/['"]/g, '')));
        parseRows(headers, rows);
      };
      reader.readAsText(file);
    }
    event.target.value = '';
  };

  const handleImportProdutos = async () => {
    if (!user || importedProdutos.length === 0) return;
    setImportLoading(true);
    let successCount = 0;
    let errorCount = 0;
    let nextCodeNum = 0;
    const needsCode = importedProdutos.some(p => !p.code);
    if (needsCode) {
      try {
        const { data } = await api.from('product').select('code').eq('company_id', companyId);
        let maxNum = 0;
        if (data) { for (const p of data) { const num = parseInt(p.code || '0', 10); if (!isNaN(num) && num > maxNum) maxNum = num; } }
        nextCodeNum = maxNum + 1;
      } catch { nextCodeNum = 1; }
    }
    // O upsert casa por código; um código que já pertence a um serviço não pode
    // ser sobrescrito com dados de produto.
    const { data: servicosExistentes } = await api.from('product').select('code').eq('company_id', companyId).eq('kind', 'servico');
    const codigosServico = new Set(((servicosExistentes || []) as { code: string | null }[]).map(s => s.code).filter(Boolean));
    for (const produto of importedProdutos) {
      const code = produto.code || String(nextCodeNum++).padStart(6, '0');
      if (codigosServico.has(code)) { errorCount++; continue; }
      const { error } = await api.from('product').upsert({
        user_id: user.id,
        company_id: companyId,
        name: produto.name,
        code,
        preco: produto.preco,
        custo: produto.custo || null,
        estoque: produto.estoque || 0,
        categoria: produto.categoria || 'Outros',
        supplier_id: produto.supplier_id,
        active: true
      }, { onConflict: 'company_id,code' });
      if (error) { errorCount++; } else { successCount++; }
    }
    setImportLoading(false);
    setImportDialogOpen(false);
    setImportedProdutos([]);
    setImportErrors([]);
    fetchProdutos();
    toast({ title: "Importação concluída", description: `${successCount} produtos importados com sucesso${errorCount > 0 ? `, ${errorCount} erros` : ''}` });
  };

  const handleXmlImport = async (produtosXml: ProdutoXml[], updateExisting: boolean, mergeStock: boolean, fornecedor?: FornecedorXml, destinatario?: DestinatarioXml) => {
    if (!user || !companyId) return;

    let fornecedorId: string | null = null;

    if (fornecedor && companyId) {
      const { data: existing } = await api.from('supplier').select('id').eq('company_id', companyId).eq('tax_id', fornecedor.cnpj).maybeSingle();
      if (existing) {
        fornecedorId = existing.id;
      } else {
        const { data: newFornecedor, error: fornError } = await api.from('supplier').insert({
          user_id: user.id, company_id: companyId, name: fornecedor.nomeFantasia || fornecedor.razaoSocial, legal_name: fornecedor.razaoSocial, cnpj: fornecedor.cnpj, endereco: fornecedor.endereco || null, cidade: fornecedor.cidade || null, estado: fornecedor.estado || null, active: true,
        }).select('id').single();
        if (!fornError && newFornecedor) { fornecedorId = newFornecedor.id; fetchFornecedores(); }
      }
    }

    let successCount = 0;
    let updateCount = 0;
    let skipCount = 0;
    let errorCount = 0;

    let nextCodeNum = 0;
    {
      try {
        const { data } = await api.from('product').select('code').eq('company_id', companyId);
        let maxNum = 0;
        if (data) { for (const p of data) { const num = parseInt(p.code || '0', 10); if (!isNaN(num) && num > maxNum) maxNum = num; } }
        nextCodeNum = maxNum + 1;
      } catch { nextCodeNum = 1; }
    }

    const comVariacoes = new Set(produtos.filter(p => p.has_variants).map(p => p.id));
    let estoqueNaGrade = 0;
    // A nota pode repetir o produto em mais de uma linha: cada soma parte do saldo já atualizado.
    const saldos = new Map<string, number>();
    for (const produto of produtosXml) {
      const { acao, dados, estoqueNaoSomado } = planejarItemXml({ ...produto, existingStock: saldos.get(produto.existingProductId ?? '') ?? produto.existingStock }, {
        atualizarExistentes: updateExisting,
        somarEstoque: mergeStock,
        temVariacoes: comVariacoes.has(produto.existingProductId ?? ''),
      });
      if (acao === 'pular') { skipCount++; continue; }
      if (acao === 'atualizar') {
        if (fornecedorId) dados.supplier_id = fornecedorId;
        const { error } = await api.from('product').update(dados).eq('id', produto.existingProductId);
        if (error) { errorCount++; continue; }
        updateCount++;
        if (estoqueNaoSomado) estoqueNaGrade++;
        if (typeof dados.stock === 'number') saldos.set(produto.existingProductId!, dados.stock);
        continue;
      }
      const codigoSequencial = String(nextCodeNum).padStart(6, '0');
      nextCodeNum++;
      const { error } = await api.from('product').insert({
        ...dados, user_id: user.id, company_id: companyId, kind: 'produto', code: codigoSequencial, supplier_id: fornecedorId, active: true,
      });
      if (error) { errorCount++; } else { successCount++; }
    }

    fetchProdutos();

    // Auto-preencher dados fiscais da empresa com o destinatário do XML
    let fiscalUpdated = false;
    if (destinatario && companyId) {
      const { data: fiscal } = await api.from('company_fiscal_profile').select('id, cnpj').eq('company_id', companyId).maybeSingle();
      if (fiscal) {
        if (fiscal.cnpj === destinatario.cnpj || !fiscal.cnpj) {
          const { error: fiscalError } = await api.from('company_fiscal_profile').update({
            legal_name: destinatario.razaoSocial, state_registration: destinatario.inscricaoEstadual || fiscal.cnpj ? undefined : '', address_street: destinatario.logradouro || undefined, address_number: destinatario.numero || undefined, address_complement: destinatario.complemento || undefined, address_district: destinatario.bairro || undefined, address_city: destinatario.cidade || undefined, address_state: destinatario.estado || undefined, address_postal_code: destinatario.cep || undefined, address_municipality_code: destinatario.codigoMunicipio || undefined,
          }).eq('id', fiscal.id);
          if (!fiscalError) fiscalUpdated = true;
        }
      } else {
        const { error: fiscalError } = await api.from('company_fiscal_profile').insert({
          user_id: user.id, company_id: companyId, cnpj: destinatario.cnpj, legal_name: destinatario.razaoSocial, state_registration: destinatario.inscricaoEstadual || '', address_street: destinatario.logradouro || '', address_number: destinatario.numero || '', address_district: destinatario.bairro || '', address_city: destinatario.cidade || '', address_state: destinatario.estado || '', address_postal_code: destinatario.cep || '', address_municipality_code: destinatario.codigoMunicipio || '',
        });
        if (!fiscalError) fiscalUpdated = true;
      }
    }

    let description = '';
    const parts = [];
    if (successCount > 0) parts.push(`${successCount} importados`);
    if (updateCount > 0) parts.push(`${updateCount} atualizados`);
    if (skipCount > 0) parts.push(`${skipCount} já ${skipCount === 1 ? 'cadastrado e ignorado' : 'cadastrados e ignorados'}`);
    if (estoqueNaGrade > 0) parts.push(`${estoqueNaGrade} com variações: lance a quantidade na grade`);
    if (errorCount > 0) parts.push(`${errorCount} erros`);
    if (fornecedorId) parts.push('fornecedor vinculado');
    if (fiscalUpdated) parts.push('dados fiscais atualizados');
    description = parts.join(', ');
    toast({ title: "Importação XML concluída", description });
  };

  // Filtros
  const nomeFornecedor = (p: Produto) => (p as any).supplier?.name ?? p.fornecedores?.name ?? null;
  const filteredProdutos = produtos.filter(produto => {
    const searchLower = searchTerm.trim().toLowerCase();
    const matchSearch = !searchLower ||
      (produto.name || '').toLowerCase().includes(searchLower) ||
      produto.code?.toLowerCase().includes(searchLower) ||
      (produto.ean || '').includes(searchLower);
    const matchFornecedor = !filtroFornecedores.length || filtroFornecedores.includes(produto.supplier_id || '');
    const matchCategoria = !filtroCategorias.length || filtroCategorias.includes(produto.categoria || '');
    const matchEstoque = !filtroEstoque.length || filtroEstoque.includes(getEstoqueStatus(estoqueDe(produto), produto.minimum_stock));
    const matchAtivo = !filtroAtivo.length || filtroAtivo.includes(produto.active ? 'ativo' : 'inativo');
    return matchSearch && matchFornecedor && matchCategoria && matchEstoque && matchAtivo;
  });

  type ColunaProduto = 'ativo' | 'codigo' | 'nome' | 'fornecedor' | 'categoria' | 'estoque' | 'preco';
  const { ordenados, ordem, alternar } = useOrdenacao<Produto, ColunaProduto>(filteredProdutos, (p, c) => {
    switch (c) {
      case 'ativo': return p.active ? 0 : 1;
      case 'codigo': return p.code;
      case 'nome': return p.name;
      case 'fornecedor': return nomeFornecedor(p);
      case 'categoria': return p.categoria;
      case 'estoque': return estoqueDe(p);
      case 'preco': return Number(p.preco);
    }
  }, { coluna: 'nome', direcao: 'asc' });

  const categoriasUnicas = [...new Set(produtos.map(p => p.categoria).filter(Boolean))].sort() as string[];

  // Faixa de aviso: zerados primeiro (vermelha); só abaixo do mínimo, amarela.
  const produtosSemEstoque = produtos.filter(p => p.active && getEstoqueStatus(estoqueDe(p), p.minimum_stock) === 'zerado').length;
  const produtosEstoqueBaixo = produtos.filter(p => p.active && getEstoqueStatus(estoqueDe(p), p.minimum_stock) === 'baixo').length;
  const avisoAtivo = filtroEstoque.length === 2 && filtroEstoque.includes('zerado') && filtroEstoque.includes('baixo');
  const alternarAviso = () => setFiltroEstoque(avisoAtivo ? [] : ['zerado', 'baixo']);
  const plural = (n: number, um: string, varios: string) => `${n} ${n === 1 ? um : varios}`;

  const filtrosAtivos = filtroFornecedores.length + filtroCategorias.length + filtroEstoque.length + filtroAtivo.length;
  const limparFiltros = () => { setFiltroFornecedores([]); setFiltroCategorias([]); setFiltroEstoque([]); setFiltroAtivo([]); };

  // O modal é o mesmo para cadastrar e editar.
  const editando = !!editingProduto;
  const form = editando ? editProduto : novoProduto;
  const setForm = (campos: Partial<typeof novoProduto>) =>
    editando ? setEditProduto({ ...editProduto, ...campos }) : setNovoProduto({ ...novoProduto, ...campos });
  const comVariacoes = editando ? !!editingProduto?.has_variants : novoComVariacoes;
  const margemForm = calcMargem(form.preco, form.custo);
  const fecharForm = () => {
    setFormAberto(false);
    if (editando) setEditingProduto(null);
    else resetCreateDialog();
  };

  if (authLoading) {
    return <div className="ot-pagina" style={{ display: 'grid', placeItems: 'center', minHeight: '60vh' }}>Carregando...</div>;
  }

  return (
    <TelaPagina
      titulo="Produtos"
      subtitulo="Catálogo, estoque e preços dos itens que você vende"
      acoes={
        <>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button type="button" className="ot-btn">
                <Download aria-hidden="true" />
                Importar e exportar
                <ChevronDown aria-hidden="true" style={{ width: 14, height: 14 }} />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-64">
              {pode('produtos', 'create') && pode('produtos', 'edit') && (
                <>
                  <DropdownMenuItem onClick={() => setXmlImportDialogOpen(true)}>
                    <FileCode className="h-4 w-4 mr-2" /> Importar XML da nota fiscal
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={() => setImportDialogOpen(true)}>
                    <FileSpreadsheet className="h-4 w-4 mr-2" /> Importar planilha (Excel ou CSV)
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                </>
              )}
              <DropdownMenuItem onClick={() => { setEtiquetaDe(null); setModalEtiqueta(true); }}>
                <Tag className="h-4 w-4 mr-2" /> Gerar etiquetas da lista
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => setChartDialogOpen(true)}>
                <BarChart3 className="h-4 w-4 mr-2" /> Relatório por fornecedor
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
          {pode('produtos', 'edit') && (
            <button type="button" className="ot-btn" onClick={() => setCategoriasDialogOpen(true)}>
              <FolderPlus aria-hidden="true" />
              Categorias
            </button>
          )}
          {pode('produtos', 'create') && (
            <button type="button" className="ot-btn ot-btn-pri" onClick={() => { resetCreateDialog(); setDialogOpen(true); }}>
              <Plus aria-hidden="true" />
              Novo produto
            </button>
          )}
        </>
      }
    >
      {!loading && produtosSemEstoque > 0 && (
        <FaixaAviso tom="erro" icone={AlertCircle} ativo={avisoAtivo} onClick={alternarAviso} rotulo="Filtrar a lista: produtos sem estoque e abaixo do mínimo">
          <b>{plural(produtosSemEstoque, 'produto sem estoque', 'produtos sem estoque')}</b>
          {produtosEstoqueBaixo > 0 && ` e ${produtosEstoqueBaixo} abaixo do mínimo`}
        </FaixaAviso>
      )}
      {!loading && produtosSemEstoque === 0 && produtosEstoqueBaixo > 0 && (
        <FaixaAviso tom="sol" icone={AlertTriangle} ativo={avisoAtivo} onClick={alternarAviso} rotulo="Filtrar a lista: produtos abaixo do estoque mínimo">
          <b>{plural(produtosEstoqueBaixo, 'produto abaixo do mínimo', 'produtos abaixo do mínimo')}</b> de estoque
        </FaixaAviso>
      )}

      <section className="ot-cartao" aria-label="Lista de produtos">
        <div className="ot-barra-lista">
          <CampoBusca valor={searchTerm} onChange={setSearchTerm} placeholder="Buscar por ID ou nome de produto..." rotulo="Buscar produto" />
          <BotaoFiltros ativos={filtrosAtivos} onLimpar={limparFiltros}>
            <GrupoFiltro titulo="Situação do estoque" marcados={filtroEstoque} onChange={setFiltroEstoque}
              opcoes={[{ valor: 'zerado', rotulo: 'Sem estoque' }, { valor: 'baixo', rotulo: 'Abaixo do mínimo' }, { valor: 'ok', rotulo: 'Em estoque' }]} />
            <GrupoFiltro titulo="Ativo ou inativo" marcados={filtroAtivo} onChange={setFiltroAtivo}
              opcoes={[{ valor: 'ativo', rotulo: 'Ativos' }, { valor: 'inativo', rotulo: 'Inativos' }]} />
            <GrupoFiltro titulo="Fornecedor" marcados={filtroFornecedores} onChange={setFiltroFornecedores}
              opcoes={[{ valor: '', rotulo: 'Sem fornecedor' }, ...fornecedores.map(f => ({ valor: f.id, rotulo: f.name }))]} />
            <GrupoFiltro titulo="Categoria" marcados={filtroCategorias} onChange={setFiltroCategorias}
              opcoes={categoriasUnicas.map(c => ({ valor: c, rotulo: c }))} />
          </BotaoFiltros>
          <span className="ot-contagem">{plural(filteredProdutos.length, 'produto', 'produtos')}</span>
        </div>
        {loading ? (
          <div className="ot-rolagem"><TableSkeleton columns={7} rows={5} /></div>
        ) : filteredProdutos.length === 0 ? (
          <div className="ot-vazio">
            <strong>{produtos.length === 0 ? 'Nenhum produto cadastrado' : 'Nenhum produto encontrado'}</strong>
            {produtos.length === 0 ? 'Cadastre o primeiro produto ou importe o XML de uma nota.' : 'Tente ajustar a busca ou os filtros.'}
          </div>
        ) : (
          <div className="ot-rolagem">
            <table className="ot-tabela" style={{ minWidth: 820 }}>
              <thead>
                <tr>
                  <Th coluna="ativo" ordem={ordem} alternar={alternar} alinhar="centro" largura={52} rotulo="ativo ou inativo" soIcone />
                  <Th coluna="codigo" ordem={ordem} alternar={alternar} largura={90}>ID</Th>
                  <Th coluna="nome" ordem={ordem} alternar={alternar}>Produto</Th>
                  <Th coluna="fornecedor" ordem={ordem} alternar={alternar} largura={190}>Fornecedor</Th>
                  <Th coluna="categoria" ordem={ordem} alternar={alternar} largura={120}>Categoria</Th>
                  <Th coluna="estoque" ordem={ordem} alternar={alternar} alinhar="dir" largura={120}>Estoque</Th>
                  <Th coluna="preco" ordem={ordem} alternar={alternar} alinhar="dir" largura={110}>Preço</Th>
                </tr>
              </thead>
              <tbody>
                {ordenados.map(produto => {
                  const qtd = estoqueDe(produto);
                  const situacao = getEstoqueStatus(qtd, produto.minimum_stock);
                  const fornecedor = nomeFornecedor(produto);
                  const clicavel = pode('produtos', 'edit');
                  return (
                    <tr
                      key={produto.id}
                      {...(clicavel ? linhaClicavel(() => handleEdit(produto), `Abrir ${produto.name}`) : {})}
                      className={cn(clicavel && 'clicavel', situacao === 'zerado' && 'zero', situacao === 'baixo' && 'baixa')}
                    >
                      <td className="centro"><Bolinha ativo={!!produto.active} /></td>
                      <td><span className="ot-codigo">{produto.code || '—'}</span></td>
                      <th scope="row">
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                          <span className="ot-nome">{produto.name}</span>
                          {produto.has_variants && <span className="ot-etiqueta"><Layers aria-hidden="true" />Variações</span>}
                        </div>
                      </th>
                      <td>
                        {fornecedor
                          ? <span className="ot-celula suave">{fornecedor}</span>
                          : <span className="ot-celula ot-txt-sol">Sem fornecedor</span>}
                      </td>
                      <td><span className="ot-celula">{produto.categoria || '—'}</span></td>
                      <td className="dir">
                        <span className={cn('ot-num', situacao === 'zerado' && 'ot-txt-vermelho', situacao === 'baixo' && 'ot-txt-sol')} style={{ fontWeight: situacao === 'ok' ? 600 : 700 }}>
                          {qtd}
                        </span>
                        {(produto.minimum_stock ?? 0) > 0 && <span className="ot-de"> / mín. {produto.minimum_stock}</span>}
                      </td>
                      <td className="dir"><span className="ot-valor">{formatCurrency(Number(produto.preco))}</span></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Passo 1 do cadastro: procurar pelo EAN ou nome antes de criar um repetido. */}
      <Dialog open={dialogOpen} onOpenChange={(open) => { setDialogOpen(open); if (!open) resetCreateDialog(); }}>
        <DialogContent className="sm:max-w-[500px] max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Buscar antes de cadastrar</DialogTitle>
          </DialogHeader>
          <div className="grid gap-4 py-2">
            <div className="grid gap-2">
              <Label htmlFor="ean-search">Código de barras (EAN)</Label>
              <Input id="ean-search" placeholder="Leia ou digite o EAN" value={eanSearch} onChange={e => setEanSearch(e.target.value.replace(/\D/g, ''))} onKeyDown={e => { if (e.key === 'Enter') handleBuscarProduto(); }} autoFocus />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="name-search">ou nome do produto</Label>
              <Input id="name-search" placeholder="Ex.: Vestido floral" value={novoProduto.name} onChange={e => setNovoProduto({ ...novoProduto, name: e.target.value })} onKeyDown={e => { if (e.key === 'Enter') handleBuscarProduto(); }} />
            </div>
            {produtoEncontrado && (
              <div className="rounded-md border border-primary/30 bg-primary/5 p-4 space-y-2">
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="h-5 w-5 text-primary" />
                  <span className="font-medium">Produto já cadastrado!</span>
                </div>
                <div className="text-sm space-y-1">
                  <p><span className="text-muted-foreground">Nome:</span> {produtoEncontrado.name}</p>
                  <p><span className="text-muted-foreground">Código:</span> {produtoEncontrado.code}</p>
                  <p><span className="text-muted-foreground">Preço:</span> {formatCurrency(produtoEncontrado.preco)}</p>
                  <p><span className="text-muted-foreground">Estoque:</span> {estoqueDe(produtoEncontrado)}</p>
                </div>
                {pode('produtos', 'edit') && (
                  <Button size="sm" variant="outline" className="mt-2" onClick={() => { const p = produtoEncontrado; setDialogOpen(false); resetCreateDialog(); handleEdit(p); }}>
                    <Edit className="h-4 w-4 mr-2" />
                    Editar produto
                  </Button>
                )}
              </div>
            )}
            <div className="flex flex-wrap justify-end gap-2 pt-2">
              <Button variant="ghost" onClick={irParaCadastro}>Pular busca</Button>
              <Button variant="outline" onClick={() => { setDialogOpen(false); resetCreateDialog(); }}>Cancelar</Button>
              <Button onClick={handleBuscarProduto} disabled={eanSearching || (!eanSearch.trim() && !novoProduto.name.trim())}>
                <Search className="h-4 w-4 mr-2" />
                {eanSearching ? 'Buscando...' : 'Buscar'}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Cadastro e edição: modal largo com o essencial no topo e duas abas. */}
      <ModalCadastro
        open={formAberto}
        onOpenChange={(v) => { if (!v) fecharForm(); }}
        titulo={editando ? 'Editar produto' : 'Cadastrar produto'}
        largura={1320}
      >
        <form onSubmit={(e) => { e.preventDefault(); if (editando) handleSalvarEdicao(); else handleSalvar(); }}>
          <div className="ot-modal-corpo">
            <label className="ot-campo">
              <span>Nome do produto <b className="ot-obrig" aria-hidden="true">*</b></span>
              <input className="ot-in" required placeholder="Ex.: Vestido floral" value={form.name} onChange={e => setForm({ name: e.target.value })} />
            </label>
            <div className="ot-g2" style={{ gridTemplateColumns: 'minmax(0,1fr) minmax(0,2fr)' }}>
              <CampoCodigo
                id="prod-codigo"
                automatico={codigoAuto}
                onAutomatico={(v) => { setCodigoAuto(v); if (v && !proximoCodigo) gerarProximoCodigo().then(setProximoCodigo); }}
                valor={form.code}
                onChange={(v) => setForm({ code: v })}
                proximo={proximoCodigo || 'Gerado ao salvar'}
              />
              <label className="ot-campo">
                <span>EAN (código de barras)</span>
                <input className="ot-in" inputMode="numeric" placeholder="Ex.: 7891234567890" value={form.ean} onChange={e => setForm({ ean: e.target.value.replace(/\D/g, '') })} />
              </label>
            </div>
            <div className="ot-g-auto">
              <div className="ot-campo">
                <label htmlFor="prod-fornecedor" className="ot-rotulo">Fornecedor</label>
                <SelectNativo id="prod-fornecedor" value={form.supplier_id} onChange={(v) => setForm({ supplier_id: v })}>
                  <option value="">Selecione o fornecedor</option>
                  {fornecedores.map(f => <option key={f.id} value={f.id}>{f.name}</option>)}
                </SelectNativo>
              </div>
              <div className="ot-campo">
                <label htmlFor="prod-categoria" className="ot-rotulo">Categoria</label>
                <SelectNativo id="prod-categoria" value={form.categoria} onChange={(v) => setForm({ categoria: v })}>
                  <option value="">Selecione</option>
                  {categoriasDB.filter(c => c.active || c.name === form.categoria).map(c => <option key={c.id} value={c.name}>{c.name}</option>)}
                </SelectNativo>
              </div>
              <Chave checked={form.active} onChange={(v) => setForm({ active: v })}>Ativo</Chave>
            </div>
          </div>

          <Abas
            rotulo="Mais informações do produto"
            abas={[{ id: 'preco', rotulo: 'Preço e estoque' }, { id: 'fiscal', rotulo: 'Dados fiscais (NFC-e)' }]}
            atual={aba}
            onChange={(id) => setAba(id as 'preco' | 'fiscal')}
          />
          <div role="tabpanel" className="ot-painel-aba">
            {aba === 'preco' && (
              <>
                <div className="ot-separa">
                  <Chave
                    checked={comVariacoes}
                    disabled={editando && !!editingProduto?.has_variants}
                    title={editando && editingProduto?.has_variants ? 'Este produto já tem a grade de variações' : undefined}
                    onChange={(v) => {
                      if (editando) { if (v && editingProduto) handleAtivarVariacoes(editingProduto); }
                      else setNovoComVariacoes(v);
                    }}
                  >
                    Este produto tem variações
                  </Chave>
                </div>
                <div className="ot-g-auto topo">
                  <div className="ot-campo">
                    <label htmlFor="prod-preco" className="ot-rotulo">
                      {comVariacoes ? 'Preço de venda base' : 'Preço de venda'} <b className="ot-obrig" aria-hidden="true">*</b>
                    </label>
                    <CampoReais id="prod-preco" valor={form.preco} onChange={(v) => setForm({ preco: v })} rotulo="Preço de venda em reais" />
                  </div>
                  <div className="ot-campo">
                    <label htmlFor="prod-custo" className="ot-rotulo">{comVariacoes ? 'Custo base' : 'Custo'}</label>
                    <CampoReais id="prod-custo" valor={form.custo} onChange={(v) => setForm({ custo: v })} rotulo="Custo em reais" />
                  </div>
                  {!comVariacoes && (
                    <>
                      <label className="ot-campo">
                        <span>Estoque</span>
                        <input className="ot-in" type="number" inputMode="numeric" placeholder="0" value={form.estoque || ''} onChange={e => setForm({ estoque: parseInt(e.target.value) || 0 })} />
                      </label>
                      <label className="ot-campo">
                        <span>Estoque mínimo</span>
                        <input className="ot-in" type="number" inputMode="numeric" placeholder="0" value={form.minimum_stock || ''} onChange={e => setForm({ minimum_stock: parseInt(e.target.value) || 0 })} />
                      </label>
                    </>
                  )}
                </div>
                {!comVariacoes && (
                  <div role="status" className="ot-resumo" style={{ marginTop: 20 }}>
                    <div><small>Margem</small><strong>{margemForm ? `${(margemForm.percentual * 100).toLocaleString('pt-BR', { maximumFractionDigits: 1 })}%` : '—'}</strong></div>
                    <div><small>Lucro por unidade</small><strong>{margemForm ? formatCurrency(margemForm.valor) : '—'}</strong></div>
                    {!margemForm && <p className="ot-dica">Calculados quando você preencher preço e custo.</p>}
                  </div>
                )}
                {comVariacoes && (
                  <div className="ot-caixa-tracejada" style={{ marginTop: 20 }}>
                    {editando && editingProduto ? (
                      <GradeVariacoes
                        productId={editingProduto.id}
                        precoBase={editingProduto.preco}
                        precoCustoBase={editingProduto.custo ?? 0}
                        onAlterado={fetchProdutos}
                      />
                    ) : (
                      <p className="ot-dica" style={{ fontSize: 15 }}>
                        <b style={{ color: 'var(--ot-forte)' }}>Salve o produto para montar a grade.</b> Cada variação ganha código, preço, custo, estoque e estoque mínimo. Preço e custo começam iguais aos de cima, e o estoque do produto passa a ser a soma das variações.
                      </p>
                    )}
                  </div>
                )}
              </>
            )}
            {aba === 'fiscal' && (
              <div className="ot-g-auto topo">
                <label className="ot-campo">
                  <span>NCM</span>
                  <input className="ot-in" inputMode="numeric" placeholder="00000000" maxLength={8} value={form.ncm} onChange={e => setForm({ ncm: e.target.value.replace(/\D/g, '') })} />
                </label>
                <div className="ot-campo">
                  <label htmlFor="prod-cfop" className="ot-rotulo">CFOP</label>
                  <SelectNativo id="prod-cfop" value={form.cfop} onChange={(v) => setForm({ cfop: v })}>
                    <option value="5102">5102 · Venda de mercadoria adquirida</option>
                    <option value="5101">5101 · Venda de produção própria</option>
                    <option value="5405">5405 · Venda de mercadoria com ST</option>
                    <option value="5403">5403 · Venda de produção com ST</option>
                  </SelectNativo>
                </div>
                <div className="ot-campo">
                  <label htmlFor="prod-origem" className="ot-rotulo">Origem</label>
                  <SelectNativo id="prod-origem" value={form.origem} onChange={(v) => setForm({ origem: v })}>
                    <option value="0">0 · Nacional</option>
                    <option value="1">1 · Estrangeira, importação direta</option>
                    <option value="2">2 · Estrangeira, mercado interno</option>
                    <option value="3">3 · Nacional, mais de 40% de conteúdo estrangeiro</option>
                    <option value="5">5 · Nacional, menos de 40% de conteúdo importado</option>
                    <option value="8">8 · Nacional, mais de 70% de conteúdo importado</option>
                  </SelectNativo>
                </div>
                <div className="ot-campo">
                  <label htmlFor="prod-unidade" className="ot-rotulo">Unidade</label>
                  <SelectNativo id="prod-unidade" value={form.commercial_unit} onChange={(v) => setForm({ commercial_unit: v })}>
                    <option value="UN">UN · Unidade</option>
                    <option value="PC">PC · Peça</option>
                    <option value="CX">CX · Caixa</option>
                    <option value="KG">KG · Quilo</option>
                    <option value="M">M · Metro</option>
                    <option value="PAR">PAR · Par</option>
                  </SelectNativo>
                </div>
              </div>
            )}
          </div>

          <footer className="ot-modal-rodape">
            <div>
              {!editando && (
                <button type="button" className="ot-btn ot-btn-fantasma" onClick={() => { setFormAberto(false); setDialogOpen(true); }}>
                  <ArrowLeft aria-hidden="true" /> Voltar
                </button>
              )}
              {editando && editingProduto && (
                <>
                  {pode('produtos', 'create') && (
                    <button type="button" className="ot-btn ot-btn-fantasma" onClick={() => { const p = editingProduto; fecharForm(); handleDuplicar(p); }}>
                      <Copy aria-hidden="true" /> Duplicar
                    </button>
                  )}
                  <button type="button" className="ot-btn ot-btn-fantasma" onClick={() => { setEtiquetaDe([editingProduto]); setModalEtiqueta(true); }}>
                    <Tag aria-hidden="true" /> Gerar etiqueta
                  </button>
                  {pode('produtos', 'delete') && (
                    <button type="button" className="ot-btn ot-btn-fantasma ot-txt-vermelho" onClick={() => { const id = editingProduto.id; fecharForm(); setProdutoToDelete(id); }}>
                      <Trash2 aria-hidden="true" /> Excluir
                    </button>
                  )}
                </>
              )}
            </div>
            <div>
              <button type="button" className="ot-btn" onClick={fecharForm}>Cancelar</button>
              <button type="submit" className="ot-btn ot-btn-pri" disabled={salvando}>{salvando ? 'Salvando...' : 'Salvar'}</button>
            </div>
          </footer>
        </form>
      </ModalCadastro>

      {/* Dialog de Relatório/Gráfico */}
      <Dialog open={chartDialogOpen} onOpenChange={setChartDialogOpen}>
        <DialogContent className="sm:max-w-[700px]">
          <DialogHeader>
            <DialogTitle>Produtos por Fornecedor</DialogTitle>
          </DialogHeader>
          <div className="py-4">
            {produtosPorFornecedor.length > 0 ? <div className="grid gap-6">
              <div>
                <DonutChart
                  data={produtosPorFornecedor}
                  valueFormatter={(v) => `${v} produto${v !== 1 ? 's' : ''}`}
                />
              </div>
              <div className="h-[250px]">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={produtosPorFornecedor}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="name" tick={{ fontSize: 12 }} />
                    <YAxis />
                    <Tooltip />
                    <Bar dataKey="value" name="Produtos">
                      {produtosPorFornecedor.map((entry, index) => <Cell key={`cell-${index}`} fill={entry.color} />)}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
              <div className="grid gap-2">
                <h4 className="font-medium">Resumo</h4>
                <div className="grid gap-1 text-sm">
                  {produtosPorFornecedor.map((item, index) => <div key={index} className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <div className="w-3 h-3 rounded-full" style={{ backgroundColor: item.color }} />
                      <span>{item.name}</span>
                    </div>
                    <span className="font-medium">{item.value} produtos</span>
                  </div>)}
                </div>
              </div>
            </div> : <div className="text-center py-8 text-muted-foreground">Nenhum produto cadastrado ainda</div>}
          </div>
        </DialogContent>
      </Dialog>

      {/* Dialog de Importação */}
      <Dialog open={importDialogOpen} onOpenChange={open => { setImportDialogOpen(open); if (!open) { setImportedProdutos([]); setImportErrors([]); } }}>
        <DialogContent className="sm:max-w-[600px] max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Importar Produtos (Excel/CSV)</DialogTitle>
          </DialogHeader>
          <div className="py-4 space-y-4">
            <div className="border-2 border-dashed rounded-lg p-6 text-center">
              <input type="file" accept=".csv,.txt,.xls,.xlsx" onChange={handleFileUpload} className="hidden" id="file-upload" />
              <label htmlFor="file-upload" className="cursor-pointer">
                <FileSpreadsheet className="h-10 w-10 mx-auto text-muted-foreground mb-2" />
                <p className="text-sm text-muted-foreground">Clique para selecionar um arquivo Excel (.xlsx, .xls) ou CSV</p>
                <p className="text-xs text-muted-foreground mt-1">O arquivo deve conter as colunas: <strong>nome</strong> e <strong>preço</strong> (obrigatórias); custo, estoque, categoria, fornecedor e código (opcionais)</p>
              </label>
            </div>
            {importErrors.length > 0 && <div className="bg-destructive/10 border border-destructive/20 rounded-lg p-4">
              <div className="flex items-center gap-2 text-destructive mb-2">
                <AlertCircle className="h-4 w-4" />
                <span className="font-medium">Erros encontrados:</span>
              </div>
              <ul className="text-sm text-destructive space-y-1">
                {importErrors.slice(0, 5).map((error, index) => <li key={index}>{error}</li>)}
                {importErrors.length > 5 && <li>...e mais {importErrors.length - 5} erros</li>}
              </ul>
            </div>}
            {importedProdutos.length > 0 && <div className="space-y-4">
              <div className="flex items-center gap-2 text-success">
                <CheckCircle2 className="h-4 w-4" />
                <span className="font-medium">{importedProdutos.length} produtos prontos para importar</span>
              </div>
              <div className="max-h-[200px] overflow-y-auto border rounded-lg">
                <table className="w-full text-sm">
                  <thead className="bg-muted sticky top-0">
                    <tr>
                      <th className="text-left p-2">Nome</th>
                      <th className="text-left p-2">Preço</th>
                      <th className="text-left p-2">Estoque</th>
                      <th className="text-left p-2">Fornecedor</th>
                    </tr>
                  </thead>
                  <tbody>
                    {importedProdutos.slice(0, 10).map((produto, index) => <tr key={index} className="border-t">
                      <td className="p-2">{produto.name}</td>
                      <td className="p-2">{formatCurrency(produto.preco)}</td>
                      <td className="p-2">{produto.estoque}</td>
                      <td className="p-2">{produto.supplier_name || '-'}</td>
                    </tr>)}
                  </tbody>
                </table>
                {importedProdutos.length > 10 && <div className="p-2 text-center text-sm text-muted-foreground">...e mais {importedProdutos.length - 10} produtos</div>}
              </div>
            </div>}
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setImportDialogOpen(false)}>Cancelar</Button>
            <Button onClick={handleImportProdutos} disabled={importedProdutos.length === 0 || importLoading}>
              {importLoading ? 'Importando...' : `Importar ${importedProdutos.length} produtos`}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* XML Import Dialog */}
      <XmlImportDialog
        open={xmlImportDialogOpen}
        onOpenChange={setXmlImportDialogOpen}
        onImport={handleXmlImport}
        existingCodes={produtos.map(p => p.code).filter(Boolean) as string[]}
        existingProducts={produtos.map(p => ({ id: p.id, code: p.code, name: p.name, ean: p.ean ?? null, supplier_code: (p as any).supplier_code ?? null, estoque: estoqueDe(p), preco: p.preco ?? 0, has_variants: p.has_variants }))}
      />

      {/* Gerenciar Categorias Dialog */}
      {companyId && (
        <GerenciarCategoriasDialog
          open={categoriasDialogOpen}
          onOpenChange={setCategoriasDialogOpen}
          companyId={companyId}
          onCategoriasChange={() => { fetchCategoriasDB(); fetchProdutos(); }}
        />
      )}

    <ModalEtiquetas
      open={modalEtiqueta}
      onOpenChange={setModalEtiqueta}
      produtos={etiquetaDe ?? filteredProdutos}
    />

    {/* Confirmação de exclusão de produto */}
    <AlertDialog open={!!produtoToDelete} onOpenChange={(open) => !open && setProdutoToDelete(null)}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Excluir produto?</AlertDialogTitle>
          <AlertDialogDescription>
            Tem certeza que deseja excluir este produto? Essa ação não pode ser desfeita.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <Button variant="outline" onClick={() => { if (produtoToDelete) { handleDelete(produtoToDelete); setProdutoToDelete(null); } }} className="border-border bg-background text-foreground hover:bg-accent">
            Sim, excluir
          </Button>
          <Button onClick={() => setProdutoToDelete(null)}>
            Não, manter
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
    </TelaPagina>
  );
};
export default Produtos;
