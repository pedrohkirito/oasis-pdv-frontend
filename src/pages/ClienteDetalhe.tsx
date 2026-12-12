import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Edit, Loader2, UserRound } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { PageTransition } from '@/components/layout/PageTransition';
import { ClienteEditarDialog } from '@/components/clientes/ClienteEditarDialog';
import { AssinaturasSection } from '@/components/clientes/AssinaturasSection';
import { ComprasSection } from '@/components/clientes/ComprasSection';
import { SecaoCliente } from '@/components/clientes/SecaoCliente';
import {
  brl,
  clientesApi,
  dataBR,
  mostraAssinaturas,
  mostraCompras,
  type ClienteDetalhe as Cliente,
  type ClienteResposta,
} from '@/lib/clientes';

function Campo({ label, valor, largo }: { label: string; valor: string | null | undefined; largo?: boolean }) {
  return (
    <div className={largo ? 'sm:col-span-2 lg:col-span-3' : undefined}>
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="text-sm font-medium mt-0.5 break-words whitespace-pre-line">{valor?.trim() ? valor : '—'}</dd>
    </div>
  );
}

function Kpi({ label, valor }: { label: string; valor: string }) {
  return (
    <div className="rounded-xl border bg-background/60 px-4 py-3">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="text-lg font-bold mt-0.5" style={{ color: '#47118F', fontFamily: 'Gilroy' }}>{valor}</p>
    </div>
  );
}

function endereco(c: Cliente) {
  const linha1 = [c.endereco, c.complemento].filter(Boolean).join(' - ');
  return [linha1, c.bairro].filter(Boolean).join(', ') || null;
}

export default function ClienteDetalhe() {
  const { id } = useParams<{ id: string }>();
  const [dados, setDados] = useState<ClienteResposta | null>(null);
  const [erro, setErro] = useState<{ status?: number; message: string } | null>(null);
  const [editando, setEditando] = useState(false);

  const carregar = useCallback(async () => {
    if (!id) return;
    try {
      setDados(await clientesApi.obter(id));
      setErro(null);
    } catch (e) {
      const err = e as Error & { status?: number };
      setErro({ status: err.status, message: err.message });
    }
  }, [id]);

  useEffect(() => { carregar(); }, [carregar]);

  const c = dados?.cliente;

  return (
    <PageTransition>
      <div style={{ minHeight: '100vh', background: 'linear-gradient(135deg, #FAFAFC 0%, #F0EAFA 50%, #FAFAFC 100%)', position: 'relative' }}>
        <div style={{
          position: 'fixed', top: '-200px', left: '-200px', width: '600px', height: '600px', borderRadius: '50%',
          background: '#8E5FCF', opacity: 0.06, filter: 'blur(80px)', zIndex: 0, pointerEvents: 'none',
        }} />
        <div className="p-6 sm:p-8 space-y-6 max-w-6xl mx-auto" style={{ position: 'relative', zIndex: 1 }}>
          <div>
            <p style={{ fontSize: '0.75rem', color: '#9CA3AF', fontFamily: 'Gilroy', marginBottom: '6px' }}>
              Oasis › <Link to="/clientes" className="hover:underline">Clientes</Link>{c ? ` › ${c.nome}` : ''}
            </p>
            <Link to="/clientes" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
              <ArrowLeft className="h-4 w-4" /> Voltar para clientes
            </Link>
          </div>

          {erro ? (
            <div className="rounded-2xl border bg-card p-8 text-center">
              <p className="font-semibold">{erro.status === 404 ? 'Cliente não encontrado' : 'Não foi possível abrir o cliente'}</p>
              <p className="text-sm text-muted-foreground mt-1">{erro.status === 404 ? 'Ele pode ter sido excluído ou ser de outra empresa.' : erro.message}</p>
            </div>
          ) : !dados || !c ? (
            <div className="flex justify-center py-20"><Loader2 className="h-6 w-6 animate-spin text-muted-foreground" /></div>
          ) : (
            <>
              {/* Cabeçalho do cliente */}
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-4 min-w-0">
                  <div style={{
                    width: '56px', height: '56px', borderRadius: '16px', flexShrink: 0,
                    background: 'linear-gradient(135deg, #8E5FCF, #47118F)', color: 'white',
                    fontFamily: 'Gilroy', fontWeight: 700, fontSize: '1.5rem',
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                  }}>
                    {c.nome.charAt(0).toUpperCase()}
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h1 style={{
                        fontSize: '1.75rem', fontWeight: 700, fontFamily: 'Gilroy', lineHeight: 1.2,
                        background: 'linear-gradient(135deg, #47118F, #8E5FCF)',
                        WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent', backgroundClip: 'text',
                      }} className="truncate">
                        {c.nome}
                      </h1>
                      <span
                        className="rounded-full px-2 py-0.5 text-[11px] font-semibold"
                        style={c.ativo ? { color: '#10B981', background: 'rgba(16,185,129,0.1)' } : { color: '#6B7280', background: 'rgba(107,114,128,0.1)' }}
                      >
                        {c.ativo ? 'Ativo' : 'Inativo'}
                      </span>
                    </div>
                    <p className="text-sm text-muted-foreground mt-0.5">
                      {c.cpfCnpj ? `CPF/CNPJ ${c.cpfCnpj}` : 'Sem CPF/CNPJ'} · Cliente desde {new Date(c.criadoEm).toLocaleDateString('pt-BR')}
                    </p>
                  </div>
                </div>
                {dados.permissoes.editarCliente && (
                  <Button onClick={() => setEditando(true)} className="rounded-xl" style={{ background: 'linear-gradient(135deg, #47118F, #8E5FCF)' }}>
                    <Edit className="h-4 w-4 mr-2" /> Editar cliente
                  </Button>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <Kpi label="Compras" valor={String(dados.resumo.quantidadeCompras)} />
                <Kpi label="Total gasto" valor={brl(dados.resumo.valorTotal)} />
                <Kpi label="Última compra" valor={dataBR(dados.resumo.ultimaCompra)} />
              </div>

              <SecaoCliente icon={UserRound} titulo="Dados do cliente">
                <dl className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-6 gap-y-4">
                  <Campo label="Nome" valor={c.nome} />
                  <Campo label="CPF/CNPJ" valor={c.cpfCnpj} />
                  <Campo label="Data de nascimento" valor={c.dataNascimento ? dataBR(c.dataNascimento) : null} />
                  <Campo label="E-mail" valor={c.email} />
                  <Campo label="Telefone" valor={c.telefone} />
                  <Campo label="Telefone adicional" valor={c.telefoneAdicional} />
                  <Campo label="Endereço" valor={endereco(c)} />
                  <Campo label="CEP" valor={c.cep} />
                  <Campo label="Cidade" valor={c.cidade ? `${c.cidade}${c.estado ? ` - ${c.estado}` : ''}` : c.estado} />
                  <Campo label="Observações" valor={c.observacoes} largo />
                </dl>
              </SecaoCliente>

              {mostraAssinaturas(dados.ramo) && (
                <AssinaturasSection
                  clienteId={c.id}
                  permissoes={dados.permissoes}
                  clienteTemDocumento={!!c.cpfCnpj?.replace(/\D/g, '')}
                  asaasConfigurado={dados.asaasConfigurado}
                />
              )}
              {mostraCompras(dados.ramo) && <ComprasSection clienteId={c.id} />}

              <ClienteEditarDialog cliente={c} open={editando} onOpenChange={setEditando} onSaved={carregar} />
            </>
          )}
        </div>
      </div>
    </PageTransition>
  );
}
