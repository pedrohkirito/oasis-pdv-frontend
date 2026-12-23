import { useState, useEffect, useMemo } from 'react';
import { Button } from '@/components/ui/button';
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogDescription,
  AlertDialogFooter,
} from '@/components/ui/alert-dialog';
import { Plus, FolderPlus, Copy, Trash2 } from 'lucide-react';
import { TableSkeleton } from '@/components/ui/table-skeleton';
import { useToast } from '@/hooks/use-toast';
import { useAuth } from '@/hooks/useAuth';
import { useEmpresa } from '@/hooks/useEmpresa';
import { useUserRole } from '@/hooks/useUserRole';
import { api } from '@/lib/api';
import { GerenciarCategoriasDialog, CategoriaDB } from '@/components/produtos/GerenciarCategoriasDialog';
import { RECORRENCIA_OPCOES, RecorrenciaTipo, type OpcaoServico } from '@/lib/servicos';
import { buscarOpcoes, salvarOpcoes } from '@/lib/opcoes-servico';
import { RecorrenciaEditor } from '@/components/recorrencia/RecorrenciaEditor';
import { regraDoTipo, validarRegra, type RegraRecorrencia } from '@/lib/recorrencia';
import { EditorOpcoes } from '@/components/servicos/EditorOpcoes';
import {
  Abas, Bolinha, BotaoFiltros, CampoBusca, CampoCodigo, CampoReais, Chave, GrupoFiltro, ModalCadastro,
  SelectNativo, TelaPagina, Th, linhaClicavel, useOrdenacao,
} from '@/components/telas/Tela';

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

type ColunaServico = 'ativo' | 'codigo' | 'nome' | 'categoria';
type Situacao = 'ativo' | 'inativo';
type Cobranca = 'avulso' | 'recorrente';

const valorDaColuna = (s: Servico, coluna: ColunaServico): string | number | null => {
  switch (coluna) {
    case 'ativo': return s.ativo ? 0 : 1;
    case 'codigo': return s.codigo;
    case 'nome': return s.nome;
    case 'categoria': return s.categoria;
  }
};

const Servicos = () => {
  const { toast } = useToast();
  const { user } = useAuth();
  const { companyId } = useEmpresa();
  const { hasPermission } = useUserRole();
  const podeGerenciar = hasPermission('canManageServicos');

  const [servicos, setServicos] = useState<Servico[]>([]);
  const [categoriasDB, setCategoriasDB] = useState<CategoriaDB[]>([]);
  const [vendidos, setVendidos] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);

  const [busca, setBusca] = useState('');
  const [filtroCategorias, setFiltroCategorias] = useState<string[]>([]);
  const [filtroCobranca, setFiltroCobranca] = useState<Cobranca[]>([]);
  const [filtroSituacao, setFiltroSituacao] = useState<Situacao[]>([]);
  // Código: "Automático" mostra o próximo código, que é gerado de novo ao salvar.
  const [codigoAuto, setCodigoAuto] = useState(true);
  const [proximoCodigo, setProximoCodigo] = useState('');

  const [formOpen, setFormOpen] = useState(false);
  const [editando, setEditando] = useState<Servico | null>(null);
  const [form, setForm] = useState<FormServico>(FORM_VAZIO);
  const [salvando, setSalvando] = useState(false);
  const [nomeRepetido, setNomeRepetido] = useState<Servico | null>(null);
  const [opcoes, setOpcoes] = useState<OpcaoServico[]>([]);
  // null enquanto as opções do serviço em edição não carregaram: salvar não pode apagá-las.
  const [opcoesSalvas, setOpcoesSalvas] = useState<OpcaoServico[] | null>([]);
  const [categoriasOpen, setCategoriasOpen] = useState(false);
  const [paraExcluir, setParaExcluir] = useState<Servico | null>(null);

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
    setCodigoAuto(true);
    setProximoCodigo('');
    gerarProximoCodigo().then(setProximoCodigo).catch(() => setProximoCodigo(''));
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
    setCodigoAuto(!s.codigo);
    if (!s.codigo) gerarProximoCodigo().then(setProximoCodigo).catch(() => setProximoCodigo(''));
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
      const codigo = (!codigoAuto && form.codigo.trim()) || (await gerarProximoCodigo());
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
      if (filtroCategorias.length && !filtroCategorias.includes(s.categoria || '')) return false;
      if (filtroCobranca.length && !filtroCobranca.includes(s.recorrente ? 'recorrente' : 'avulso')) return false;
      if (filtroSituacao.length && !filtroSituacao.includes(s.ativo ? 'ativo' : 'inativo')) return false;
      return true;
    });
  }, [servicos, busca, filtroCategorias, filtroCobranca, filtroSituacao]);

  const { ordenados, ordem, alternar } = useOrdenacao<Servico, ColunaServico>(filtrados, valorDaColuna, { coluna: 'nome', direcao: 'asc' });

  const categoriasUsadas = useMemo(
    () => [...new Set([...categoriasDB.filter((c) => c.active !== false).map((c) => c.name), ...servicos.map((s) => s.categoria).filter(Boolean) as string[]])].sort(),
    [categoriasDB, servicos],
  );

  const filtrosAtivos = filtroCategorias.length + filtroCobranca.length + filtroSituacao.length;
  const limparFiltros = () => { setFiltroCategorias([]); setFiltroCobranca([]); setFiltroSituacao([]); };

  return (
    <TelaPagina
      titulo="Serviços"
      subtitulo="Serviços avulsos e recorrentes vendidos pela loja"
      acoes={podeGerenciar && (
        <>
          <button type="button" className="ot-btn" onClick={() => setCategoriasOpen(true)}>
            <FolderPlus aria-hidden="true" />
            Categorias
          </button>
          <button type="button" className="ot-btn ot-btn-pri" onClick={abrirNovo}>
            <Plus aria-hidden="true" />
            Novo serviço
          </button>
        </>
      )}
    >
      <section className="ot-cartao" aria-label="Lista de serviços">
        <div className="ot-barra-lista">
          <CampoBusca valor={busca} onChange={setBusca} placeholder="Buscar por ID ou nome de serviço..." rotulo="Buscar serviço" />
          <BotaoFiltros ativos={filtrosAtivos} onLimpar={limparFiltros}>
            <GrupoFiltro titulo="Situação" marcados={filtroSituacao} onChange={setFiltroSituacao}
              opcoes={[{ valor: 'ativo', rotulo: 'Ativos' }, { valor: 'inativo', rotulo: 'Inativos' }]} />
            <GrupoFiltro titulo="Cobrança" marcados={filtroCobranca} onChange={setFiltroCobranca}
              opcoes={[{ valor: 'avulso', rotulo: 'Avulsos' }, { valor: 'recorrente', rotulo: 'Recorrentes' }]} />
            <GrupoFiltro titulo="Categoria" marcados={filtroCategorias} onChange={setFiltroCategorias}
              opcoes={[{ valor: '', rotulo: 'Sem categoria' }, ...categoriasUsadas.map((c) => ({ valor: c, rotulo: c }))]} />
          </BotaoFiltros>
          <span className="ot-contagem">{filtrados.length} {filtrados.length === 1 ? 'serviço' : 'serviços'}</span>
        </div>
        {loading ? (
          <div className="ot-rolagem"><TableSkeleton columns={4} rows={5} /></div>
        ) : filtrados.length === 0 ? (
          <div className="ot-vazio">
            <strong>{servicos.length === 0 ? 'Nenhum serviço cadastrado' : 'Nenhum serviço encontrado'}</strong>
            {servicos.length === 0 ? 'Cadastre serviços como montagem, instalação ou manutenção.' : 'Tente ajustar a busca ou os filtros.'}
          </div>
        ) : (
          <div className="ot-rolagem">
            <table className="ot-tabela" style={{ minWidth: 560 }}>
              <thead>
                <tr>
                  <Th coluna="ativo" ordem={ordem} alternar={alternar} alinhar="centro" largura={52} rotulo="ativo ou inativo" soIcone />
                  <Th coluna="codigo" ordem={ordem} alternar={alternar} largura={80}>ID</Th>
                  <Th coluna="nome" ordem={ordem} alternar={alternar}>Serviço</Th>
                  <Th coluna="categoria" ordem={ordem} alternar={alternar} alinhar="dir" largura={200}>Categoria</Th>
                </tr>
              </thead>
              <tbody>
                {ordenados.map((s) => {
                  const props = podeGerenciar ? linhaClicavel(() => abrirEdicao(s), `Abrir ${s.nome}`) : {};
                  return (
                    <tr key={s.id} {...props}>
                      <td className="centro"><Bolinha ativo={!!s.ativo} /></td>
                      <td><span className="ot-codigo">{s.codigo || '—'}</span></td>
                      <th scope="row"><span className="ot-nome">{s.nome}</span></th>
                      <td className="dir">
                        {s.categoria
                          ? <span className="ot-celula">{s.categoria}</span>
                          : <span className="ot-vazio-tr" aria-label="Sem categoria">—</span>}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Cadastro / edição: modal largo, Ativo no cabeçalho. */}
      <ModalCadastro
        open={formOpen}
        onOpenChange={setFormOpen}
        titulo={editando ? 'Editar serviço' : 'Cadastrar serviço'}
        largura={1180}
        extraTopo={<Chave checked={form.ativo} onChange={(v) => setForm({ ...form, ativo: v })}>Ativo</Chave>}
      >
        <form onSubmit={(e) => { e.preventDefault(); handleSalvar(); }}>
          <div className="ot-modal-corpo">
            <div className="ot-g2">
              <label className="ot-campo">
                <span>Nome do serviço <b className="ot-obrig" aria-hidden="true">*</b></span>
                <input className="ot-in" required value={form.nome} onChange={(e) => setForm({ ...form, nome: e.target.value })} placeholder="Ex.: Montagem de berço" />
              </label>
              <CampoCodigo
                id="srv-codigo"
                automatico={codigoAuto}
                onAutomatico={(v) => {
                  setCodigoAuto(v);
                  if (v && !proximoCodigo) gerarProximoCodigo().then(setProximoCodigo).catch(() => undefined);
                }}
                valor={form.codigo}
                onChange={(v) => setForm({ ...form, codigo: v })}
                proximo={proximoCodigo || 'Gerado ao salvar'}
              />
            </div>
            <div className="ot-g2" style={{ alignItems: 'start' }}>
              <label className="ot-campo">
                <span>Descrição</span>
                <input className="ot-in" value={form.descricao} onChange={(e) => setForm({ ...form, descricao: e.target.value })} placeholder="O que está incluído no serviço" />
              </label>
              <div className="ot-campo">
                <label htmlFor="srv-categoria" className="ot-rotulo">Categoria</label>
                <SelectNativo id="srv-categoria" value={form.categoria} onChange={(v) => setForm({ ...form, categoria: v })}>
                  <option value="">Sem categoria</option>
                  {categoriasUsadas.map((c) => <option key={c} value={c}>{c}</option>)}
                </SelectNativo>
              </div>
            </div>
          </div>

          <Abas rotulo="Mais informações do serviço" abas={[{ id: 'preco', rotulo: 'Preço e cobrança' }]} atual="preco" onChange={() => undefined} />
          <div role="tabpanel" className="ot-painel-aba" style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
            <div className="ot-g-auto topo">
              <div className="ot-campo">
                <label htmlFor="srv-preco" className="ot-rotulo">Preço <b className="ot-obrig" aria-hidden="true">*</b></label>
                <CampoReais id="srv-preco" valor={form.preco} onChange={(v) => setForm({ ...form, preco: v })} rotulo="Preço em reais" />
                <p className="ot-dica">Tarifa fixa. Os itens abaixo somam a ela.</p>
              </div>
              <div className="ot-campo">
                <Chave
                  checked={form.recorrente}
                  onChange={(v) => setForm({ ...form, recorrente: v, recurrence_kind: v ? form.recurrence_kind || 'mensal' : '' })}
                >
                  Serviço recorrente
                </Chave>
                <p className="ot-dica">Ao vender, o sistema gera uma conta a receber por cobrança.</p>
              </div>
              {form.recorrente && (
                <div className="ot-campo">
                  <label htmlFor="srv-periodo" className="ot-rotulo">Periodicidade <b className="ot-obrig" aria-hidden="true">*</b></label>
                  <SelectNativo
                    id="srv-periodo"
                    value={form.recurrence_kind}
                    onChange={(v) => setForm({
                      ...form,
                      recurrence_kind: v as FormServico['recurrence_kind'],
                      recurrence_rule: v === 'personalizado' ? form.recurrence_rule ?? regraDoTipo(form.recurrence_kind, 12) : form.recurrence_rule,
                    })}
                  >
                    {RECORRENCIA_OPCOES.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                    <option value="personalizado">Personalizada…</option>
                  </SelectNativo>
                  <p className="ot-dica">O preço vale para cada cobrança.</p>
                </div>
              )}
            </div>
            {form.recorrente && form.recurrence_kind === 'personalizado' && form.recurrence_rule && (
              <RecorrenciaEditor value={form.recurrence_rule} onChange={(regra) => setForm({ ...form, recurrence_rule: regra })} />
            )}
            <div className="ot-secao">
              <p className="ot-secao-titulo">Itens e subserviços</p>
              {opcoesSalvas ? (
                <EditorOpcoes opcoes={opcoes} onChange={setOpcoes} />
              ) : (
                <p className="ot-dica">Carregando tarifas...</p>
              )}
            </div>
          </div>

          <footer className="ot-modal-rodape">
            <div>
              {editando && podeGerenciar && (
                <>
                  <button type="button" className="ot-btn ot-btn-fantasma" onClick={() => { setFormOpen(false); handleDuplicar(editando); }}>
                    <Copy aria-hidden="true" /> Duplicar
                  </button>
                  <button type="button" className="ot-btn ot-btn-fantasma ot-txt-vermelho" onClick={() => { setFormOpen(false); setParaExcluir(editando); }}>
                    <Trash2 aria-hidden="true" /> Excluir
                  </button>
                </>
              )}
            </div>
            <div>
              <button type="button" className="ot-btn" onClick={() => setFormOpen(false)}>Cancelar</button>
              <button type="submit" className="ot-btn ot-btn-pri" disabled={salvando}>{salvando ? 'Salvando...' : 'Salvar'}</button>
            </div>
          </footer>
        </form>
      </ModalCadastro>

      {companyId && (
        <GerenciarCategoriasDialog
          open={categoriasOpen}
          onOpenChange={setCategoriasOpen}
          companyId={companyId}
          tipo="servico"
          onCategoriasChange={() => { fetchCategorias(); fetchServicos(); }}
        />
      )}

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

      {/* Exclusão: serviço já vendido não é excluído, para não deixar vendas sem item. */}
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
    </TelaPagina>
  );
};

export default Servicos;
