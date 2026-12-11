import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { flushSync } from 'react-dom';
import { useTheme } from '@/components/ThemeProvider';
import '@/styles/landing.css';

// Landing no desenho do mockup "Oasis · Landing page". O CSS fica em
// src/styles/landing.css, todo sob .lp; as telas do produto são desenhadas em
// HTML (não são prints) e usam dados ilustrativos.

type Cor = React.CSSProperties & Record<`--${string}`, string>;

const INSTAGRAM = 'https://www.instagram.com/solutions.oasis/';

const rolarAte = (id: string) => {
  const reduzir = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  document.getElementById(id)?.scrollIntoView({ behavior: reduzir ? 'auto' : 'smooth' });
};

const brl = (v: number) =>
  'R$ ' + v.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

// ─── Símbolo e ícones (sprite do mockup) ──────────────────────────────────────

function Sprite() {
  return (
    <svg width="0" height="0" style={{ position: 'absolute' }} aria-hidden="true">
      <defs>
        <clipPath id="lp-k"><rect x="33" y="33" width="158" height="158" rx="40" transform="rotate(-45 112 112)" /></clipPath>
        <symbol id="lp-sym" viewBox="-7 -7 348 238">
          <rect x="143" y="33" width="158" height="158" rx="40" transform="rotate(-45 222 112)" style={{ fill: 'var(--s1,#C5A95B)' }} />
          <rect x="33" y="33" width="158" height="158" rx="40" transform="rotate(-45 112 112)" style={{ fill: 'var(--s1,#C5A95B)' }} />
          <g clipPath="url(#lp-k)"><rect x="143" y="33" width="158" height="158" rx="40" transform="rotate(-45 222 112)" style={{ fill: 'var(--s2,#F2E56B)' }} /></g>
        </symbol>
        <symbol id="lp-i-check" viewBox="0 0 24 24"><circle cx="12" cy="12" r="9" /><path d="m8 12.5 2.7 2.7L16 9.8" /></symbol>
        <symbol id="lp-i-x" viewBox="0 0 24 24"><path d="M7 7l10 10M17 7 7 17" /></symbol>
        <symbol id="lp-i-mais" viewBox="0 0 24 24"><path d="M12 5v14M5 12h14" /></symbol>
        <symbol id="lp-i-inicio" viewBox="0 0 24 24"><path d="M4 10.5 12 4l8 6.5V19a1.5 1.5 0 0 1-1.5 1.5H15v-6H9v6H5.5A1.5 1.5 0 0 1 4 19z" /></symbol>
        <symbol id="lp-i-caixa" viewBox="0 0 24 24"><rect x="3" y="11" width="18" height="9" rx="2.5" /><path d="M7 11V6.5A1.5 1.5 0 0 1 8.5 5h7A1.5 1.5 0 0 1 17 6.5V11M10 8h4M7 15.5h.01M11 15.5h.01M15 15.5h2" /></symbol>
        <symbol id="lp-i-venda" viewBox="0 0 24 24"><path d="M3 4h2.5l2.2 10.2a1.5 1.5 0 0 0 1.5 1.2h7.9a1.5 1.5 0 0 0 1.5-1.1L20.5 8H6.4" /><circle cx="9.5" cy="19.5" r="1.5" /><circle cx="17" cy="19.5" r="1.5" /></symbol>
        <symbol id="lp-i-produto" viewBox="0 0 24 24"><path d="M3 12.2V4.5A1.5 1.5 0 0 1 4.5 3h7.7a1.5 1.5 0 0 1 1.06.44l7.3 7.3a1.5 1.5 0 0 1 0 2.12l-7.7 7.7a1.5 1.5 0 0 1-2.12 0l-7.3-7.3A1.5 1.5 0 0 1 3 12.2z" /><circle cx="8" cy="8" r="1.5" /></symbol>
        <symbol id="lp-i-estoque" viewBox="0 0 24 24"><path d="M3.5 7.5 12 3l8.5 4.5v9L12 21l-8.5-4.5z" /><path d="M3.5 7.5 12 12l8.5-4.5M12 12v9" /></symbol>
        <symbol id="lp-i-cliente" viewBox="0 0 24 24"><circle cx="12" cy="8" r="4" /><path d="M4.5 20.5a7.5 7.5 0 0 1 15 0" /></symbol>
        <symbol id="lp-i-pagar" viewBox="0 0 24 24"><circle cx="12" cy="12" r="9" /><path d="m9 15 6-6M10 9h5v5" /></symbol>
        <symbol id="lp-i-receber" viewBox="0 0 24 24"><circle cx="12" cy="12" r="9" /><path d="m15 9-6 6M14 15H9v-5" /></symbol>
        <symbol id="lp-i-fornecedor" viewBox="0 0 24 24"><path d="M14.5 16V6.5A1.5 1.5 0 0 0 13 5H4a1.5 1.5 0 0 0-1.5 1.5V16H5M14.5 9h3.6l3.4 4v3h-2.5M9 16h3.5" /><circle cx="7" cy="17" r="2" /><circle cx="17" cy="17" r="2" /></symbol>
        <symbol id="lp-i-financeiro" viewBox="0 0 24 24"><path d="M19 7.5V5.5A1.5 1.5 0 0 0 17.5 4h-12A2.5 2.5 0 0 0 3 6.5v11A2.5 2.5 0 0 0 5.5 20h13a1.5 1.5 0 0 0 1.5-1.5V9a1.5 1.5 0 0 0-1.5-1.5H5.5A2.5 2.5 0 0 1 3 6.5" /><path d="M16 14h.01" /></symbol>
        <symbol id="lp-i-cal" viewBox="0 0 24 24"><rect x="3.5" y="5" width="17" height="16" rx="2.5" /><path d="M3.5 10h17M8 3v4M16 3v4" /></symbol>
      </defs>
    </svg>
  );
}

function Ic({ n, className, style }: { n: string; className?: string; style?: React.CSSProperties }) {
  return (
    <svg className={'ic' + (className ? ' ' + className : '')} style={style} aria-hidden="true">
      <use href={`#lp-i-${n}`} />
    </svg>
  );
}

function Deco({ s1, s2 }: { s1: string; s2: string }) {
  return (
    <svg className="deco" viewBox="-7 -7 348 238" aria-hidden="true" style={{ '--s1': s1, '--s2': s2 } as Cor}>
      <use href="#lp-sym" />
    </svg>
  );
}

type Status = 'aviso' | 'sucesso' | 'erro' | 'info';
function St({ s, k }: { s: string; k: Status }) {
  return <span className="st"><i className="dot" style={{ background: `var(--${k})` }} />{s}</span>;
}

/** Link de âncora: rola até a seção sem pôr o # na URL. */
function Ancora({ id, className, onIr, children }: {
  id: string; className?: string; onIr?: () => void; children: React.ReactNode;
}) {
  return (
    <a
      href={`#${id}`}
      className={className}
      onClick={(e) => { e.preventDefault(); onIr?.(); rolarAte(id); }}
    >
      {children}
    </a>
  );
}

// ─── Cabeçalho ────────────────────────────────────────────────────────────────

const navItems = [
  { label: 'Produto', id: 'produto' },
  { label: 'Como funciona', id: 'parceria' },
  { label: 'Planos', id: 'planos' },
  { label: 'Dúvidas', id: 'duvidas' },
];

function Cabecalho({ solido }: { solido: boolean }) {
  const [aberto, setAberto] = useState(false);
  // Fecha o menu (no DOM, já) antes de rolar: com ele aberto o cabeçalho sticky
  // é mais alto, e o título da seção ficaria escondido atrás dele.
  const fechar = () => flushSync(() => setAberto(false));

  return (
    <header className={'top' + (solido ? ' solid' : '') + (aberto ? ' aberto' : '')}>
      <div className="wrap">
        <Ancora id="topo" onIr={fechar}>
          <img className="logo" src="/images/oasis-logo-principal.svg" alt="Oasis, início" />
        </Ancora>
        <nav aria-label="Principal">
          {navItems.map((n) => <Ancora key={n.id} id={n.id}>{n.label}</Ancora>)}
        </nav>
        <div className="act">
          <Link className="ent" to="/login">Entrar</Link>
          <Ancora id="planos" className="btn b-cla" onIr={fechar}>Começar teste grátis</Ancora>
          <button
            type="button"
            className="mbtn"
            aria-label={aberto ? 'Fechar menu' : 'Abrir menu'}
            aria-expanded={aberto}
            aria-controls="lp-menu"
            onClick={() => setAberto((v) => !v)}
          >
            <svg viewBox="0 0 24 24" aria-hidden="true">
              {aberto ? <path d="M6 6l12 12M18 6 6 18" /> : <path d="M4 7h16M4 12h16M4 17h16" />}
            </svg>
          </button>
        </div>
      </div>
      {aberto && (
        <div id="lp-menu" className="mnav" role="navigation" aria-label="Menu">
          {navItems.map((n) => <Ancora key={n.id} id={n.id} onIr={fechar}>{n.label}</Ancora>)}
          <Link to="/login">Entrar</Link>
          <Ancora id="planos" className="btn b-cla" onIr={fechar}>Começar teste grátis</Ancora>
        </div>
      )}
    </header>
  );
}

// ─── Hero com a tela do Painel ───────────────────────────────────────────────

const barras: [string, number][] = [['seg', 52], ['ter', 61], ['qua', 48], ['qui', 70], ['sex', 88], ['sáb', 100], ['dom', 34]];
const vencimentos: [string, string, number, string, Status][] = [
  ['Fornecedor Malhas Sul', 'Hoje', 1240, 'Vence hoje', 'aviso'],
  ['Aluguel da loja', 'Ontem', 3500, 'Pago', 'sucesso'],
  ['Energia elétrica', '6 de dezembro', 418.9, 'Vencida', 'erro'],
  ['Tecidos Primavera', '12 de dezembro', 702, 'Agendado', 'info'],
];

const Hero = React.forwardRef<HTMLElement>(function Hero(_, ref) {
  return (
    <section className="hero" ref={ref}>
      <Deco s1="#3D1280" s2="#4A1D8C" />
      <div className="wrap">
        <div className="msg">
          <h1>Sua loja organizada, do <em>caixa</em> ao <em>financeiro</em>.</h1>
          <p className="lead">Venda no balcão, emita a nota e acompanhe as contas da loja num lugar só. No fim do dia, você sabe exatamente quanto sobrou.</p>
          <div className="go">
            <Ancora id="planos" className="btn b-cla">Começar teste grátis</Ancora>
            <div className="gar"><span><i className="dot" />14 dias grátis</span><span><i className="dot" />Cancele quando quiser</span></div>
          </div>
        </div>
        <div className="shell" role="img" aria-label="Tela do Painel da Oasis com dados de exemplo">
          <div className="app" aria-hidden="true">
            <div className="side">
              <img className="logo" src="/images/oasis-logo-fundo-claro.svg" alt="" />
              <span className="lnk on"><Ic n="inicio" />Painel</span>
              <span className="g">Comercial</span>
              <span className="lnk"><Ic n="caixa" />Caixa</span>
              <span className="lnk"><Ic n="venda" />Vendas</span>
              <span className="lnk"><Ic n="produto" />Produtos</span>
              <span className="lnk"><Ic n="estoque" />Estoque</span>
              <span className="lnk"><Ic n="cliente" />Clientes</span>
              <span className="g">Financeiro</span>
              <span className="lnk"><Ic n="pagar" />Contas a pagar</span>
              <span className="lnk"><Ic n="receber" />Contas a receber</span>
              <span className="lnk"><Ic n="fornecedor" />Fornecedores</span>
            </div>
            <div className="body">
              <div className="bh">
                <div><div className="crumb">Painel</div><h3>Boa tarde, Ana</h3></div>
                <span className="chip"><Ic n="cal" style={{ width: 16, height: 16 }} />Hoje, 8 de dezembro</span>
              </div>
              <div className="kpis">
                <div className="kpi"><small>A receber esta semana</small><b className="num">R$ 1.915,40</b><i>6 parcelas</i></div>
                <div className="kpi"><small>A pagar esta semana</small><b className="num">R$ 2.360,00</b><i>4 contas</i></div>
                <div className="kpi"><small>Contas vencidas</small><b className="num">1</b><i style={{ color: 'var(--erro)' }}>1 conta vencida há 2 dias</i></div>
                <div className="kpi cx"><small>Caixa de hoje</small><b className="num">R$ 4.280,00</b><i>32 vendas · aberto às 9h</i></div>
              </div>
              <div className="low">
                <div className="box">
                  <div className="t"><span>Vendas da semana</span><span className="num">R$ 21.640,00</span></div>
                  <div className="bars">
                    {barras.map(([d, v]) => <div key={d}><span style={{ height: `${v * 0.8}%` }} />{d}</div>)}
                  </div>
                </div>
                <div className="box lst">
                  <div className="t" style={{ marginBottom: 6 }}><span>Próximos vencimentos</span></div>
                  <div style={{ display: 'block', padding: 0, border: 0 }}>
                    {vencimentos.map(([n, d, v, s, k]) => (
                      <div key={n}>
                        <span><b>{n}</b><span className="st">{d}</span></span>
                        <span style={{ textAlign: 'right' }}><em className="num">{brl(v)}</em><br /><St s={s} k={k} /></span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
});

// ─── Áreas ────────────────────────────────────────────────────────────────────

function Areas() {
  return (
    <section className="areas" aria-label="Áreas da plataforma">
      <div className="wrap">
        <div className="intro"><p className="rot">A plataforma</p><b>Tudo numa plataforma só.</b><p>Do balcão ao fechamento do mês, sem pular de sistema.</p></div>
        {/* O ícone (.gi) só aparece no celular, onde cada área vira um cartão. */}
        <div className="grp"><h3><span className="gi"><Ic n="venda" /></span>Vendas</h3><ul><li>Caixa (PDV)</li><li>Vendas</li><li>Orçamentos</li><li>Clientes</li></ul></div>
        <div className="grp"><h3><span className="gi"><Ic n="estoque" /></span>Estoque e fiscal</h3><ul><li>Produtos</li><li>Estoque</li><li>Notas fiscais</li><li>Fornecedores</li></ul></div>
        <div className="grp"><h3><span className="gi"><Ic n="financeiro" /></span>Financeiro</h3><ul><li>Contas a pagar</li><li>Contas a receber</li><li>Relatórios</li><li>Conciliação<em>Em breve</em></li></ul></div>
      </div>
    </section>
  );
}

// ─── Antes e depois ──────────────────────────────────────────────────────────

function AntesEDepois() {
  return (
    <section className="band">
      <div className="wrap">
        <div className="head">
          <p className="rot">O que muda</p>
          <h2 className="h2">O fim do dia, antes e depois da Oasis.</h2>
          <p className="lead">Para quem vende bem, mas ainda controla o financeiro no caderno, na planilha ou de cabeça.</p>
        </div>
        <div className="cmp">
          <div className="sa"><h3>Sem a Oasis</h3><ul><li>Contas no caderno e na planilha</li><li>Boleto esquecido na gaveta</li><li>Caixa que não bate no fim do dia</li></ul></div>
          <div className="sd"><Deco s1="#3D1280" s2="#4A1D8C" /><h3>Com a Oasis</h3><ul><li>Tudo num lugar só</li><li>Aviso antes de cada vencimento</li><li>Caixa fechado em uma tela</li></ul></div>
        </div>
      </div>
    </section>
  );
}

// ─── Produto ─────────────────────────────────────────────────────────────────

const pagamentos: [string, number, string][] = [['Dinheiro', 812.4, '9 vendas'], ['Pix', 1394, '12 vendas'], ['Débito', 906.9, '6 vendas'], ['Crédito', 1166.7, '5 vendas']];
const notas: [string, number][] = [['NFC-e 004.218', 189.9], ['NFC-e 004.217', 74.5], ['NF-e 000.931', 1240]];
const contas: [string, number, string, Status][] = [['Malhas Sul', 1240, 'Vence hoje', 'aviso'], ['Cliente Joana Lima', 320, 'Recebido', 'sucesso'], ['Energia elétrica', 418.9, 'Vencida', 'erro']];
const categorias: [string, number, string, number][] = [['Vestidos', 100, '--g1', 8420], ['Calças', 72, '--g2', 6050], ['Blusas', 58, '--g3', 4870], ['Acessórios', 31, '--g4', 2610]];

function Produto() {
  return (
    <section className="band prod" id="produto">
      <div className="wrap">
        <div className="head">
          <p className="rot">Produto</p>
          <h2 className="h2">Tudo o que a sua loja usa no dia a dia.</h2>
          <p className="lead">Da venda no balcão às contas do mês, tudo no mesmo lugar e com a nota fiscal saindo junto com a venda.</p>
        </div>
        <div className="grid">
          <article className="card big">
            <div>
              <h3>Caixa (PDV) rápido no balcão</h3>
              <p>Leitor de código de barras, desconto, várias formas de pagamento e troco calculado. Abra e feche o caixa com tudo conferido.</p>
              <ul><li>Dinheiro, Pix, débito e crédito na mesma venda</li><li>Sangria e suprimento registrados</li><li>Fechamento com conferência por forma de pagamento</li></ul>
            </div>
            <div className="mini" role="img" aria-label="Exemplo de fechamento de caixa">
              <div className="h" aria-hidden="true">
                <div><div className="crumb" style={{ fontSize: 12 }}>Comercial › Caixa</div><b style={{ fontSize: 18 }}>Fechamento do caixa</b></div>
                <span className="st" style={{ background: '#fff', padding: '4px 10px', borderRadius: 8, color: 'var(--tinta)' }}><i className="dot" style={{ background: 'var(--sucesso)' }} />Conferido</span>
              </div>
              <div className="pay" aria-hidden="true">
                {pagamentos.map(([k, v, n]) => <div key={k}><small>{k}</small><b className="num">{brl(v)}</b><i>{n}</i></div>)}
              </div>
              <div className="tot" aria-hidden="true"><span>Total do dia · 32 vendas</span><b className="num">R$ 4.280,00</b></div>
            </div>
          </article>
          <div className="three">
            <article className="card">
              <div><h3>Notas fiscais na hora da venda</h3><p>NF-e e NFC-e emitidas direto do caixa, com XML e DANFE guardados para o contador.</p></div>
              <div className="rows" aria-hidden="true">
                {notas.map(([n, v]) => <div key={n}><span><code>{n}</code><br /><St s="Autorizada" k="sucesso" /></span><em className="num">{brl(v)}</em></div>)}
              </div>
            </article>
            <article className="card">
              <div><h3>Contas a pagar e a receber</h3><p>Vencimentos do dia, atrasados e previstos numa lista só. A Oasis avisa antes de vencer.</p></div>
              <div className="rows" aria-hidden="true">
                {contas.map(([n, v, s, k]) => <div key={n}><span><b>{n}</b><St s={s} k={k} /></span><em className="num">{brl(v)}</em></div>)}
              </div>
            </article>
            <article className="card">
              <div><h3>Saiba quanto sua loja fatura, todo dia</h3><p>Vendas por categoria, lucro do mês e fluxo de caixa em relatórios que você entende de primeira.</p></div>
              <div className="hbar" aria-hidden="true">
                {categorias.map(([n, w, c, v]) => (
                  <div key={n}><span>{n}</span><span><i style={{ width: `${w}%`, background: `var(${c})` }} /></span><b className="num">R$ {v.toLocaleString('pt-BR')}</b></div>
                ))}
              </div>
            </article>
          </div>
          <p className="note">Nomes e valores das telas são ilustrativos.</p>
        </div>
      </div>
    </section>
  );
}

// ─── Parceria ────────────────────────────────────────────────────────────────

function Parceria() {
  return (
    <section className="band parc" id="parceria">
      <Deco s1="#5A2A9C" s2="#4A1D8C" />
      <div className="wrap">
        <div className="impl" role="img" aria-label="Exemplo de implantação acompanhada">
          <div className="h" aria-hidden="true"><div><b>Implantação da sua loja</b><small>Acompanhada pela equipe Oasis</small></div><em>3 de 4</em></div>
          <div className="prog" aria-hidden="true"><i /></div>
          <div className="step" aria-hidden="true"><Ic n="check" /><div><b>Conta criada</b><small>Hoje, 9h</small></div></div>
          <div className="step" aria-hidden="true"><Ic n="check" /><div><b>Produtos cadastrados</b><small>148 produtos importados</small></div></div>
          <div className="step" aria-hidden="true"><Ic n="check" /><div><b>Notas fiscais configuradas</b><small>NFC-e pronta para emitir</small></div></div>
          <div className="step off" aria-hidden="true"><span className="anel" /><div><b>Primeiro caixa aberto</b><small>Agendado com a equipe</small></div></div>
        </div>
        <div>
          <div className="head" style={{ margin: 0 }}>
            <p className="rot">Parceria</p>
            <h2 className="h2">A gente acompanha você de perto.</h2>
            <p className="lead">A Oasis não é só um sistema entregue. Tem gente do nosso time ajudando sua loja a começar e a crescer.</p>
          </div>
          <ol className="pts">
            <li><span className="n">01</span><div><b>Implantação acompanhada</b><p>Ajudamos a cadastrar produtos, configurar as notas fiscais e abrir o primeiro caixa.</p></div></li>
            <li><span className="n">02</span><div><b>Ajustada à sua operação</b><p>A Oasis se adapta ao jeito que sua loja vende, e não o contrário.</p></div></li>
            <li><span className="n">03</span><div><b>Seus dados protegidos</b><p>Cada pessoa da equipe vê só o que precisa. Cada empresa fica separada da outra.</p></div></li>
          </ol>
        </div>
      </div>
    </section>
  );
}

// ─── Planos ──────────────────────────────────────────────────────────────────

type Plano = {
  n: string; d: string; m: number; a: number; dk?: boolean; it: string[];
  /** O Essencial leva ao cadastro (teste grátis); os outros, ao contato. */
  essencial?: boolean;
};

const planos: Plano[] = [
  { n: 'Essencial', d: 'Para quem está começando', m: 109, a: 99, essencial: true, it: ['PDV completo', 'Contas a pagar', '1 usuário', '1 empresa', 'Relatórios financeiros', 'Suporte por e-mail'] },
  { n: 'Profissional', d: 'O mais escolhido pelos nossos clientes', m: 219, a: 198, dk: true, it: ['Tudo do plano Essencial', 'Emissão de NF-e e NFC-e', 'Pagamento por boleto e Pix', 'Até 5 usuários', 'Implantação personalizada'] },
  { n: 'Premium', d: 'Para quem tem mais de uma loja', m: 319, a: 288, it: ['Tudo dos planos anteriores', 'Usuários ilimitados', 'Até 2 empresas', 'Suporte por e-mail e WhatsApp'] },
];

type Valor = number | string;
type Linha = [string] | [string, Valor, Valor, Valor];
const tabela: Linha[] = [
  ['Vendas'], ['PDV completo', 1, 1, 1], ['Emissão de NF-e e NFC-e', 0, 1, 1], ['Pagamento por boleto e Pix', 0, 1, 1],
  ['Financeiro'], ['Contas a pagar', 1, 1, 1], ['Relatórios financeiros', 1, 1, 1],
  ['Equipe e empresas'], ['Usuários', '1', 'Até 5', 'Ilimitados'], ['Empresas', '1', '1', 'Até 2'],
  ['Atendimento'], ['Suporte', 'E-mail', 'E-mail', 'E-mail e WhatsApp'], ['Implantação personalizada', 0, 1, 1],
];

function BotaoPlano({ p, naTabela }: { p: Plano; naTabela?: boolean }) {
  if (p.essencial) {
    return <Link className={'btn ' + (naTabela ? 'b-sec' : 'b-pri')} to="/login">{naTabela ? 'Testar grátis' : 'Começar teste grátis'}</Link>;
  }
  const cls = naTabela ? (p.dk ? 'b-pri' : 'b-sec') : (p.dk ? 'b-cla' : 'b-pri');
  return <Ancora id="contato" className={'btn ' + cls}>Falar com a equipe</Ancora>;
}

function Celula({ v }: { v: Valor }) {
  if (v === 1) return <><Ic n="check" /><span className="sr">Incluso</span></>;
  if (v === 0) return <><Ic n="x" className="no" /><span className="sr">Não incluso</span></>;
  return <>{v}</>;
}

function Planos() {
  const [anual, setAnual] = useState(false);
  const preco = (p: Plano) => (anual ? p.a : p.m);
  let zebra = 0;

  return (
    <section className="band" id="planos">
      <div className="wrap">
        <div className="ptop">
          <div className="head">
            <p className="rot">Planos</p>
            <h2 className="h2">Um plano para cada fase da sua loja.</h2>
            <p className="lead">Comece pelo Essencial com 14 dias grátis. Para o Profissional e o Premium, a nossa equipe monta a implantação com você.</p>
          </div>
          <div className="seg" role="group" aria-label="Período de pagamento">
            <button type="button" aria-pressed={!anual} onClick={() => setAnual(false)}>Mensal</button>
            <button type="button" aria-pressed={anual} onClick={() => setAnual(true)}>Anual</button>
          </div>
        </div>

        <div className="plans">
          {planos.map((p) => (
            <article key={p.n} className={'plan' + (p.dk ? ' dk' : '')}>
              <div className="t">{p.n}{p.dk && <em>Mais escolhido</em>}</div>
              <p className="d">{p.d}</p>
              <div className="price">
                <div className="v"><b className="num">R$ {preco(p)}</b><span>/mês</span></div>
                <small>{anual ? `no plano anual · R$ ${p.m}/mês no mensal` : `ou R$ ${p.a}/mês no plano anual`}</small>
              </div>
              <BotaoPlano p={p} />
              <hr />
              <ul>{p.it.map((i) => <li key={i}><Ic n="check" />{i}</li>)}</ul>
            </article>
          ))}
        </div>

        <div className="tbl">
          <table>
            <caption className="sr">
              Comparação dos planos Essencial, Profissional e Premium, com preço {anual ? 'no plano anual' : 'mensal'}
            </caption>
            <thead>
              <tr>
                <th scope="col">Compare os planos</th>
                {planos.map((p) => (
                  <th scope="col" key={p.n}>
                    <span className="pn">{p.n}</span>
                    <span className="pv num">R$ {preco(p)}<span>/mês</span></span>
                    <BotaoPlano p={p} naTabela />
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {tabela.map((r) => {
                if (r.length === 1) {
                  zebra = 0;
                  return <tr key={r[0]}><th colSpan={4} scope="colgroup">{r[0]}</th></tr>;
                }
                const [recurso, ...valores] = r;
                return (
                  <tr key={recurso} className={zebra++ % 2 === 0 ? 'z' : undefined}>
                    <th scope="row" className="rec">{recurso}</th>
                    {valores.map((v, i) => <td key={i}><Celula v={v} /></td>)}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <p className="pnote">
          {anual ? 'Valor mensal equivalente no plano anual. Teste grátis de 14 dias no Essencial.' : 'Valores por mês. Teste grátis de 14 dias no Essencial.'}
        </p>
      </div>
    </section>
  );
}

// ─── Dúvidas ─────────────────────────────────────────────────────────────────

const faqs: [string, string][] = [
  ['Posso cancelar quando quiser?', 'Sim. Não há fidelidade nem taxa de cancelamento.'],
  ['A Oasis funciona no celular?', 'Sim. A Oasis roda no navegador, no computador ou no celular, sem instalar nada.'],
  ['A emissão de nota fiscal está inclusa no plano?', 'A emissão de NF-e e NFC-e está nos planos Profissional e Premium. A nota sai direto do caixa, junto com a venda.'],
  ['Meus dados ficam seguros?', 'Sim. Cada pessoa da equipe vê só o que precisa, cada empresa fica separada da outra e tudo trafega por conexão criptografada.'],
  ['Consigo trazer os dados de outro sistema?', 'Fale com a gente antes de começar. A equipe de implantação avalia o que dá para importar, como a lista de produtos.'],
  ['Funciona para mais de uma loja?', 'Sim. O plano Premium inclui até 2 empresas, com os dados de cada uma separados.'],
  ['O suporte é em português?', 'Sim. O atendimento é feito pela nossa equipe, por e-mail em todos os planos e também por WhatsApp no Premium.'],
];

function Duvidas() {
  return (
    <section className="band faq" id="duvidas">
      <div className="wrap">
        <div className="side2">
          <p className="rot">Dúvidas</p>
          <h2 className="h2">Dúvidas frequentes</h2>
          <p>Não achou o que procura? <Ancora id="contato">Fale com a gente.</Ancora></p>
        </div>
        <div>
          {faqs.map(([q, a], i) => (
            <details key={q} open={i === 0}>
              <summary>{q}<Ic n="mais" /></summary>
              <p>{a}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}

// ─── Chamada final e rodapé ──────────────────────────────────────────────────

function ChamadaFinal() {
  return (
    <section className="cta">
      <div className="wrap ctac">
        <Deco s1="#3D1280" s2="#4A1D8C" />
        <h2>Menos planilha. Mais tempo para vender.</h2>
        <p>Comece hoje com 14 dias grátis. A gente ajuda a configurar sua loja.</p>
        <Ancora id="planos" className="btn b-cla">Começar teste grátis</Ancora>
      </div>
    </section>
  );
}

function Rodape() {
  return (
    <footer id="contato">
      <div className="wrap">
        <div className="cols">
          <div className="b">
            <img className="logo" src="/images/oasis-logo-fundo-claro.svg" alt="Oasis" />
            <p>Vendas e financeiro numa plataforma só, para micro e pequenas empresas.</p>
            <a className="ig" href={INSTAGRAM} target="_blank" rel="noopener noreferrer" aria-label="Instagram da Oasis (abre em nova aba)" title="@solutions.oasis">
              <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="5" /><circle cx="12" cy="12" r="4" /><circle cx="17.3" cy="6.7" r="1" fill="currentColor" stroke="none" /></svg>
            </a>
          </div>
          <div className="c">
            <div><b>Produto</b><Ancora id="produto">Funcionalidades</Ancora><Ancora id="planos">Planos</Ancora><Ancora id="duvidas">Dúvidas</Ancora></div>
            <div>
              <b>Empresa</b>
              <Ancora id="contato">Contato</Ancora>
              {/* Páginas ainda não existem: âncoras do mockup até a tela de termos e privacidade sair. */}
              <a href="#termos">Termos de uso</a>
              <a href="#privacidade">Privacidade</a>
            </div>
          </div>
        </div>
        <div className="bot"><span>© {new Date().getFullYear()} Oasis Enterprise Solutions</span><span>Feito para quem empreende</span></div>
      </div>
    </footer>
  );
}

// ─── Página ──────────────────────────────────────────────────────────────────

export default function Landing() {
  // A LP tem cores fixas: não segue o tema do app nem o do sistema.
  const { forcarTema } = useTheme();
  useLayoutEffect(() => {
    forcarTema('light');
    return () => forcarTema(null);
  }, [forcarTema]);

  // O cabeçalho sticky tem 76px (68px no celular): a âncora para logo abaixo dele.
  useEffect(() => {
    const html = document.documentElement;
    html.style.scrollPaddingTop = '84px';
    return () => { html.style.scrollPaddingTop = ''; };
  }, []);

  // Cabeçalho translúcido sobre o hero; sólido depois dele. No celular o hero é
  // alto e a tela do Painel passaria por trás do cabeçalho translúcido, então ele
  // fica sólido assim que começa a cobrir essa tela.
  const heroRef = useRef<HTMLElement>(null);
  const [solido, setSolido] = useState(false);
  useEffect(() => {
    const atualizar = () => {
      const hero = heroRef.current;
      if (!hero) return;
      const tela = hero.querySelector<HTMLElement>('.shell');
      const celular = window.matchMedia('(max-width: 760px)').matches;
      const limite = celular && tela
        ? tela.getBoundingClientRect().top + window.scrollY - 68
        : hero.offsetHeight - 80;
      setSolido(window.scrollY > limite);
    };
    atualizar();
    window.addEventListener('scroll', atualizar, { passive: true });
    window.addEventListener('resize', atualizar);
    return () => {
      window.removeEventListener('scroll', atualizar);
      window.removeEventListener('resize', atualizar);
    };
  }, []);

  return (
    <div className="lp">
      <Sprite />
      <Cabecalho solido={solido} />
      <main id="topo">
        <Hero ref={heroRef} />
        <Areas />
        <AntesEDepois />
        <Produto />
        <Parceria />
        <Planos />
        <Duvidas />
        <ChamadaFinal />
      </main>
      <Rodape />
    </div>
  );
}
