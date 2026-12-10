import React, { useEffect, useLayoutEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { flushSync } from 'react-dom';
import {
  ArrowRight, Building2, Check, FileText, Lock, Menu, Minus, ShieldCheck, Users, X,
} from 'lucide-react';
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@/components/ui/accordion';
import { cn } from '@/lib/utils';
import '@/styles/marca.css';
import { useTheme } from '@/components/ThemeProvider';

// Landing no padrão do manual da marca (skill oasis-marca): Comfortaa só nos
// títulos, Manrope no resto, paleta fechada (classes marca-*) e o Sol uma vez
// só, no botão do plano em destaque.

const scrollToId = (id: string) => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' });

const titulo2 = 'font-marca text-[30px] font-bold leading-[1.15] tracking-[-0.02em] text-marca-noite sm:text-[40px]';
const sobretitulo = 'text-[11px] font-extrabold uppercase tracking-[0.2em] text-marca-oasis';
// Anel de foco para quem navega pelo teclado (o Preflight remove o contorno padrão).
const foco = 'rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-marca-oasis focus-visible:ring-offset-2';
const sombraCartao = 'shadow-[0_16px_40px_-16px_rgba(50,6,109,0.28)]';

// ─── Botões ───────────────────────────────────────────────────────────────────

function Botao({ to, children, variante = 'primario', className }: {
  to: string; children: React.ReactNode; variante?: 'primario' | 'secundario' | 'claro' | 'contorno-claro'; className?: string;
}) {
  const estilos = {
    primario: 'bg-marca-noite text-marca-lavanda hover:bg-marca-800',
    secundario: 'border border-marca-oasis text-marca-noite hover:bg-marca-lavanda',
    claro: 'bg-marca-lavanda text-marca-noite hover:bg-white',
    'contorno-claro': 'border border-marca-400 text-marca-lavanda hover:bg-marca-800',
  }[variante];
  return (
    <Link
      to={to}
      className={cn(
        'inline-flex min-h-12 items-center justify-center gap-2 rounded-xl px-5 text-base font-semibold transition-colors duration-150',
        foco, estilos, className,
      )}
    >
      {children}
    </Link>
  );
}

// ─── Cabeçalho ────────────────────────────────────────────────────────────────

const navItems = [
  { label: 'Produto', id: 'produto' },
  { label: 'Segurança', id: 'seguranca' },
  { label: 'Planos', id: 'planos' },
  { label: 'Dúvidas', id: 'faq' },
];

function Header() {
  const [aberto, setAberto] = useState(false);

  // O cabeçalho é sticky: com o menu móvel aberto ele ocupa ~350px a mais. Fecha o
  // menu (no DOM, já) antes de medir o destino; senão a página encolhe depois e o
  // título da seção fica escondido atrás do cabeçalho.
  const ir = (id: string) => {
    flushSync(() => setAberto(false));
    scrollToId(id);
  };

  return (
    <header className="sticky top-0 z-50 border-b border-marca-nevoa bg-white/90 backdrop-blur-md">
      <div className="mx-auto flex h-[68px] max-w-6xl items-center justify-between gap-6 px-4 sm:px-6">
        <a
          href="#topo"
          aria-label="Oasis, início"
          className={cn(foco, 'flex min-h-11 items-center')}
          onClick={(e) => { e.preventDefault(); window.scrollTo({ top: 0, behavior: 'smooth' }); }}
        >
          <img src="/images/oasis-logo-fundo-claro.svg" alt="Oasis" className="h-8 w-auto" />
        </a>

        <nav aria-label="Principal" className="hidden items-center gap-7 text-[15px] font-medium md:flex">
          {navItems.map((n) => (
            <button key={n.id} type="button" onClick={() => ir(n.id)} className={cn(foco, 'inline-flex min-h-11 items-center text-marca-ardosia transition-colors hover:text-marca-noite')}>
              {n.label}
            </button>
          ))}
        </nav>

        <div className="hidden items-center gap-5 md:flex">
          <Link to="/login" className={cn(foco, 'inline-flex min-h-11 items-center text-[15px] font-medium text-marca-tinta hover:text-marca-oasis')}>Entrar</Link>
          <Botao to="/login" className="min-h-11 px-4 text-[15px]">Começar grátis</Botao>
        </div>

        <button
          type="button"
          className={cn(foco, 'flex h-11 w-11 items-center justify-center rounded-xl text-marca-noite md:hidden')}
          aria-label={aberto ? 'Fechar menu' : 'Abrir menu'}
          aria-expanded={aberto}
          onClick={() => setAberto((v) => !v)}
        >
          {aberto ? <X size={22} /> : <Menu size={22} />}
        </button>
      </div>

      {aberto && (
        <div className="border-t border-marca-nevoa bg-white px-4 pb-6 pt-2 md:hidden">
          <nav aria-label="Principal (celular)" className="flex flex-col">
            {navItems.map((n) => (
              <button key={n.id} type="button" onClick={() => ir(n.id)} className={cn(foco, 'min-h-12 text-left text-base font-medium text-marca-tinta')}>
                {n.label}
              </button>
            ))}
          </nav>
          <div className="mt-4 flex flex-col gap-3">
            <Botao to="/login" variante="secundario">Entrar</Botao>
            <Botao to="/login">Começar grátis</Botao>
          </div>
        </div>
      )}
    </header>
  );
}

// ─── Hero ─────────────────────────────────────────────────────────────────────

function Hero() {
  return (
    <section id="topo" className="bg-marca-lavanda px-4 pt-16 text-center sm:px-6 sm:pt-[88px]">
      <div className="mx-auto max-w-[820px]">
        <button
          type="button"
          onClick={() => scrollToId('produto')}
          className={cn(foco, 'inline-flex min-h-11 items-center gap-2 rounded-full border border-marca-nevoa bg-white px-3.5 text-sm font-medium text-marca-ardosia')}
        >
          <span className="h-1.5 w-1.5 rounded-full bg-marca-oasis" />
          Novo: cobranças por boleto e Pix
          <ArrowRight size={14} />
        </button>

        <h1 className="mt-7 font-marca text-[40px] font-bold leading-[1.05] tracking-[-0.02em] text-marca-noite sm:text-[56px] lg:text-[64px]">
          Seu negócio no<br /><span className="text-marca-oasis">controle total</span>
        </h1>
        <p className="mx-auto mt-6 max-w-[600px] text-[17px] leading-[1.5] text-marca-ardosia sm:text-[19px]">
          Vendas, notas fiscais, contas a pagar e a receber e cobranças numa plataforma só.
          Você vende, emite e recebe sem trocar de tela.
        </p>

        <div className="mt-9 flex flex-wrap justify-center gap-3">
          <Botao to="/login">Começar grátis por 14 dias</Botao>
          <Botao to="/demo/contas-a-pagar" variante="secundario" className="bg-white">Ver demonstração</Botao>
        </div>
        <ul className="mt-4 flex flex-wrap justify-center gap-5 text-sm text-marca-ardosia">
          {['Sem cartão de crédito', 'Cancele quando quiser'].map((t) => (
            <li key={t} className="inline-flex items-center gap-1.5"><Check size={16} className="text-marca-oasis" />{t}</li>
          ))}
        </ul>
      </div>

      <TelaDoPainel />
    </section>
  );
}

function TelaDoPainel() {
  return (
    <div className="relative mx-auto mt-14 max-w-[1080px] sm:mt-16">
      <div className="rounded-t-[20px] border border-b-0 border-marca-nevoa bg-white px-2.5 pt-2.5">
        <div className="overflow-hidden rounded-t-xl border border-b-0 border-marca-nevoa">
          <div className="flex h-10 items-center gap-4 border-b border-marca-nevoa bg-marca-lavanda px-3.5">
            <div className="flex gap-1.5" aria-hidden="true">
              {[0, 1, 2].map((i) => <span key={i} className="h-2.5 w-2.5 rounded-full bg-marca-200" />)}
            </div>
            <div className="flex flex-1 justify-center">
              <div className="flex h-6 w-full max-w-[360px] items-center justify-center rounded-md bg-white text-xs text-marca-ardosia">
                oasises.com.br/painel
              </div>
            </div>
            <div className="w-10" />
          </div>
          <img
            src="/images/dashboard-v2.png"
            alt="Painel da Oasis com vendas, contas e fluxo de caixa"
            width={2542}
            height={1450}
            className="block h-auto w-full"
          />
        </div>
      </div>

      <div className={cn('absolute -left-8 bottom-[72px] hidden w-[252px] rounded-2xl border border-marca-nevoa bg-white p-4 text-left lg:block', sombraCartao)}>
        <div className="flex items-center justify-between text-[13px] text-marca-ardosia">
          <span>Cobrança via Pix</span>
          <span className="inline-flex items-center gap-1.5 font-semibold text-marca-sucesso">
            <span className="h-1.5 w-1.5 rounded-full bg-marca-sucesso" />Paga
          </span>
        </div>
        <p className="mt-2 text-[26px] font-extrabold tabular-nums text-marca-tinta">R$ 1.280,00</p>
        <p className="mt-1 text-[13px] text-marca-ardosia">Moda Centro · hoje, 14:32</p>
      </div>

      <div className={cn('absolute -right-7 top-[120px] hidden w-[232px] items-center gap-3 rounded-2xl border border-marca-nevoa bg-white px-4 py-3.5 text-left lg:flex', sombraCartao)}>
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] bg-marca-100 text-marca-oasis">
          <FileText size={18} />
        </span>
        <div>
          <p className="text-sm font-semibold text-marca-tinta">NFC-e autorizada</p>
          <p className="mt-0.5 text-[13px] tabular-nums text-marca-ardosia">Nº 004.218 · SEFAZ</p>
        </div>
      </div>
    </div>
  );
}

// ─── Faixa de telas ───────────────────────────────────────────────────────────

const telas = [
  'Caixa (PDV)', 'Vendas', 'Orçamentos', 'Metas', 'Produtos', 'Clientes',
  'Notas fiscais', 'Contas a pagar', 'Contas a receber', 'Conciliação', 'Plano de contas', 'Balancete',
];

function FaixaDeTelas() {
  return (
    <section aria-label="Telas da Oasis" className="border-t border-marca-nevoa bg-white px-4 py-12 sm:px-6">
      <p className="text-center text-sm text-marca-ardosia">Tudo o que a sua loja usa no dia a dia</p>
      <ul className="mx-auto mt-5 flex max-w-[1080px] flex-wrap justify-center gap-2.5">
        {telas.map((t) => (
          <li key={t} className="flex h-10 items-center rounded-full bg-marca-lavanda px-4 text-sm font-medium text-marca-noite">{t}</li>
        ))}
      </ul>
    </section>
  );
}

// ─── Antes e com a Oasis ──────────────────────────────────────────────────────

const transformacoes = [
  { antes: 'Papel, planilha e sistema para cada coisa', depois: 'Tudo num lugar só' },
  { antes: 'Não sabe quanto a loja fatura', depois: 'Sabe quanto entrou, saiu e sobrou' },
  { antes: 'Horas fechando o caixa no caderno', depois: 'Horas no que você sabe fazer' },
  { antes: 'Limitado pelo próprio controle', depois: 'Com base para crescer' },
];

function AntesEDepois() {
  return (
    <section className="bg-marca-lavanda px-4 py-20 sm:px-6 sm:py-28">
      <div className="mx-auto max-w-[1080px]">
        <h2 className={cn(titulo2, 'text-center')}>Menos planilha. Mais tempo para vender.</h2>
        <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {transformacoes.map((t) => (
            <div key={t.depois} className="rounded-[20px] bg-white p-7">
              <p className="text-sm text-marca-ardosia">Antes</p>
              <p className="mt-1 text-base text-marca-ardosia">{t.antes}</p>
              <p className="mt-5 text-sm font-semibold text-marca-oasis">Com a Oasis</p>
              <p className="mt-1 text-lg font-semibold text-marca-tinta">{t.depois}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

// ─── Produto ──────────────────────────────────────────────────────────────────

function Recorte({ src, alt, altura, className }: { src: string; alt: string; altura: string; className?: string }) {
  return (
    <img
      src={src}
      alt={alt}
      loading="lazy"
      className={cn('block w-full rounded-tl-xl border border-b-0 border-r-0 border-marca-nevoa object-cover object-left-top', altura, className)}
    />
  );
}

function Produto() {
  return (
    <section id="produto" className="scroll-mt-20 bg-white px-4 py-20 sm:px-6 sm:py-28">
      <div className="mx-auto max-w-6xl">
        <div className="max-w-[660px]">
          <p className={sobretitulo}>Produto</p>
          <h2 className={cn(titulo2, 'mt-3')}>Tudo que entra e sai do caixa, num só lugar</h2>
          <p className="mt-4 text-[17px] leading-[1.6] text-marca-ardosia">
            Da venda no balcão à conciliação do mês. Cada venda gera a nota, o recebível e o lançamento sem digitar duas vezes.
          </p>
        </div>

        <div className="mt-14 grid gap-4 lg:grid-cols-3">
          <article className="flex flex-wrap overflow-hidden rounded-[20px] bg-marca-lavanda lg:col-span-3">
            <div className="flex flex-[1_1_340px] flex-col justify-center p-7 sm:p-10">
              <h3 className="text-2xl font-bold leading-[1.3] text-marca-tinta">Contas a pagar e a receber</h3>
              <p className="mt-3 text-base leading-[1.6] text-marca-ardosia">
                Vencimentos do dia, atrasados e previstos numa lista só. A Oasis avisa antes de vencer e marca como vencido sozinha.
              </p>
              <ul className="mt-6 space-y-2.5 text-base leading-snug text-marca-tinta">
                {['Parcelas e recebimentos parciais', 'Aviso de vencimento nas notificações', 'Fornecedores e clientes vinculados'].map((t) => (
                  <li key={t} className="flex items-center gap-2.5"><Check size={18} className="shrink-0 text-marca-oasis" />{t}</li>
                ))}
              </ul>
            </div>
            <div className="flex flex-[1.4_1_480px] items-end pl-7 pt-2 sm:pl-0 sm:pt-10">
              <Recorte src="/images/contas-a-pagar.png" alt="Tela de contas a pagar da Oasis" altura="h-[260px] sm:h-[420px]" />
            </div>
          </article>

          <article className="flex flex-col overflow-hidden rounded-[20px] bg-marca-lavanda">
            <div className="px-8 pt-8">
              <h3 className="text-xl font-bold leading-[1.3] text-marca-tinta">NF-e e NFC-e na hora da venda</h3>
              <p className="mt-2 text-base leading-[1.6] text-marca-ardosia">Emissão direto do caixa, com XML e DANFE guardados e prontos para o contador.</p>
            </div>
            <div className="mt-6 flex flex-1 items-end pl-8">
              <Recorte src="/images/notas-fiscais.png" alt="Tela de notas fiscais da Oasis" altura="h-[220px]" className="rounded-tl-[10px]" />
            </div>
          </article>

          <article className="flex flex-col gap-6 rounded-[20px] bg-marca-lavanda p-8">
            <div>
              <h3 className="text-xl font-bold leading-[1.3] text-marca-tinta">Cobranças por boleto e Pix</h3>
              <p className="mt-2 text-base leading-[1.6] text-marca-ardosia">Gere a cobrança a partir da conta a receber. Quando o cliente paga, a baixa acontece sozinha.</p>
            </div>
            <div className="mt-auto flex flex-col gap-3 rounded-2xl bg-white p-4">
              <Fatura numero="0193" vence="10/12" cliente="Ateliê Flor de Lis" valor="R$ 640,00" pago />
              <div className="h-px bg-marca-nevoa" />
              <Fatura numero="0194" vence="15/12" cliente="Moda Centro" valor="R$ 1.150,00" />
            </div>
          </article>

          <article className="flex flex-col gap-6 rounded-[20px] bg-marca-lavanda p-8">
            <div>
              <h3 className="text-xl font-bold leading-[1.3] text-marca-tinta">Caixa rápido no balcão</h3>
              <p className="mt-2 text-base leading-[1.6] text-marca-ardosia">Leitor de código de barras, desconto, várias formas de pagamento e troco calculado.</p>
            </div>
            <dl className="mt-auto grid grid-cols-2 gap-2">
              {[['Dinheiro', 'R$ 812,40'], ['Pix', 'R$ 2.394,00'], ['Débito', 'R$ 1.106,90'], ['Crédito', 'R$ 3.480,15']].map(([forma, valor]) => (
                <div key={forma} className="rounded-xl bg-white p-3.5">
                  <dt className="text-[13px] font-medium text-marca-ardosia">{forma}</dt>
                  <dd className="mt-1 text-[17px] font-extrabold tabular-nums text-marca-tinta">{valor}</dd>
                </div>
              ))}
            </dl>
          </article>
        </div>
      </div>
    </section>
  );
}

function Fatura({ numero, vence, cliente, valor, pago }: { numero: string; vence: string; cliente: string; valor: string; pago?: boolean }) {
  return (
    <div>
      <div className="flex flex-wrap justify-between gap-x-3 gap-y-1 text-[13px] leading-snug text-marca-ardosia">
        <span className="tabular-nums">Fatura {numero} · vence {vence}</span>
        <span className={cn('inline-flex items-center gap-1.5 font-semibold', pago ? 'text-marca-sucesso' : 'text-marca-ardosia')}>
          <span className={cn('h-1.5 w-1.5 rounded-full', pago ? 'bg-marca-sucesso' : 'bg-marca-aviso')} />
          {pago ? 'Paga' : 'Aguardando'}
        </span>
      </div>
      <div className="mt-3 flex items-baseline justify-between gap-3">
        <span className="text-[15px] text-marca-tinta">{cliente}</span>
        <span className="text-xl font-extrabold tabular-nums text-marca-tinta">{valor}</span>
      </div>
    </div>
  );
}

// ─── Segurança ────────────────────────────────────────────────────────────────

const garantias = [
  { Icone: Users, titulo: 'Permissões por função', texto: 'Vendedor, financeiro e gerente com acessos diferentes.' },
  { Icone: Building2, titulo: 'Empresas separadas', texto: 'Os dados de cada CNPJ ficam à parte, com troca de empresa em um clique.' },
  { Icone: Lock, titulo: 'Conexão protegida', texto: 'Seus dados trafegam criptografados, do caixa ao painel.' },
  { Icone: ShieldCheck, titulo: 'Pagamentos regulados', texto: 'Boletos e Pix processados por instituição autorizada pelo Banco Central.' },
];

function Seguranca() {
  return (
    <section id="seguranca" className="scroll-mt-20 bg-marca-noite px-4 py-20 text-marca-lavanda sm:px-6 sm:py-28">
      <div className="mx-auto flex max-w-6xl flex-wrap items-start gap-12 lg:gap-16">
        <div className="flex-[1_1_360px]">
          <p className={cn(sobretitulo, 'text-marca-200')}>Segurança</p>
          <h2 className="mt-3 font-marca text-[30px] font-bold leading-[1.15] tracking-[-0.02em] sm:text-[40px]">Seu dinheiro e seus dados sob controle</h2>
          <p className="mt-4 text-[17px] leading-[1.6] text-marca-200">Cada pessoa da equipe vê só o que precisa. Cada empresa fica separada da outra.</p>
        </div>
        <div className="grid flex-[1.3_1_480px] gap-3 sm:grid-cols-2">
          {garantias.map(({ Icone, titulo, texto }) => (
            <div key={titulo} className="rounded-2xl bg-marca-800 p-7">
              <Icone size={22} aria-hidden="true" />
              <h3 className="mt-4 text-[17px] font-bold">{titulo}</h3>
              <p className="mt-1.5 text-[15px] leading-[1.6] text-marca-200">{texto}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

// ─── Como começar ─────────────────────────────────────────────────────────────

const passos = [
  { titulo: 'Crie sua conta', texto: 'Cadastro em poucos minutos, sem cartão de crédito.' },
  { titulo: 'Configure sua empresa', texto: 'Dados fiscais, produtos e usuários, com a nossa equipe ajudando.' },
  { titulo: 'Comece a vender', texto: 'Caixa pronto para usar no primeiro dia.' },
];

function ComoComecar() {
  return (
    <section className="bg-white px-4 py-20 sm:px-6 sm:py-28">
      <div className="mx-auto max-w-6xl">
        <h2 className={cn(titulo2, 'text-center')}>Comece a vender hoje</h2>
        <ol className="mt-14 grid gap-10 md:grid-cols-3">
          {passos.map((p, i) => (
            <li key={p.titulo} className="border-t border-marca-nevoa pt-6">
              <span className="text-[13px] font-extrabold tabular-nums text-marca-oasis">{String(i + 1).padStart(2, '0')}</span>
              <h3 className="mt-3 text-xl font-bold text-marca-tinta">{p.titulo}</h3>
              <p className="mt-2 text-base leading-[1.6] text-marca-ardosia">{p.texto}</p>
            </li>
          ))}
        </ol>

        <div className="mt-16 flex flex-wrap items-center justify-between gap-x-12 gap-y-6 rounded-[20px] bg-marca-lavanda p-7 sm:p-10">
          <div className="flex-[1_1_420px]">
            <h3 className="text-2xl font-bold leading-[1.3] text-marca-tinta">A gente acompanha você de perto</h3>
            <p className="mt-2 text-base leading-[1.6] text-marca-ardosia">
              Do cadastro ao primeiro fechamento do mês, a equipe da Oasis ajuda a configurar e tira suas dúvidas.
              Você não fica sozinho com o sistema.
            </p>
          </div>
          <Botao to="/demo/contas-a-pagar" variante="secundario" className="bg-white">Ver demonstração</Botao>
        </div>
      </div>
    </section>
  );
}

// ─── Planos ───────────────────────────────────────────────────────────────────
// Preços e recursos da tarefa PROD-18 (Jira). No celular os planos viram
// cartões; a partir de lg, uma tabela comparativa com as mesmas linhas.

type IdPlano = 'essencial' | 'profissional' | 'premium';

const planos: { id: IdPlano; nome: string; desc: string; mensal: number; anual: number; destaque: boolean }[] = [
  { id: 'essencial', nome: 'Essencial', desc: 'Para quem está começando', mensal: 109, anual: 99, destaque: false },
  { id: 'profissional', nome: 'Profissional', desc: 'Para quem emite nota e cobra clientes', mensal: 220, anual: 198, destaque: true },
  { id: 'premium', nome: 'Premium', desc: 'Para quem tem mais de uma empresa', mensal: 319, anual: 288, destaque: false },
];

// true = incluso, false = não incluso, texto = valor do limite
type Celula = boolean | string;

const grupos: { titulo: string; linhas: { recurso: string; valores: Record<IdPlano, Celula> }[] }[] = [
  {
    titulo: 'Vendas e financeiro',
    linhas: [
      { recurso: 'Caixa (PDV) completo', valores: { essencial: true, profissional: true, premium: true } },
      { recurso: 'Contas a pagar', valores: { essencial: true, profissional: true, premium: true } },
      { recurso: 'Relatórios financeiros', valores: { essencial: true, profissional: true, premium: true } },
      { recurso: 'Emissão de NF-e e NFC-e', valores: { essencial: false, profissional: true, premium: true } },
      { recurso: 'Pagamento por boleto e Pix', valores: { essencial: false, profissional: true, premium: true } },
    ],
  },
  {
    titulo: 'Equipe e suporte',
    linhas: [
      { recurso: 'Usuários', valores: { essencial: '1 usuário', profissional: 'Até 5', premium: 'Ilimitados' } },
      { recurso: 'Empresas', valores: { essencial: '1 empresa', profissional: '1 empresa', premium: 'Até 2' } },
      { recurso: 'Implantação personalizada', valores: { essencial: false, profissional: true, premium: true } },
      { recurso: 'Suporte', valores: { essencial: 'E-mail', profissional: 'E-mail', premium: 'E-mail e WhatsApp' } },
    ],
  },
];

function ValorCelula({ valor, escuro }: { valor: Celula; escuro?: boolean }) {
  if (valor === true) return <><Check size={18} aria-hidden="true" className={escuro ? 'text-marca-200' : 'text-marca-oasis'} /><span className="sr-only">Incluso</span></>;
  if (valor === false) return <><Minus size={18} aria-hidden="true" className={escuro ? 'text-marca-300' : 'text-marca-ardosia'} /><span className="sr-only">Não incluso</span></>;
  return <span className="text-[15px] font-medium">{valor}</span>;
}

function BotaoPlano({ destaque, className }: { destaque: boolean; className?: string }) {
  return (
    <Link
      to="/login"
      className={cn(
        foco, 'flex min-h-12 items-center justify-center whitespace-nowrap rounded-xl px-3 text-[15px] font-bold transition-colors',
        destaque ? 'bg-marca-sol text-marca-noite' : 'bg-marca-100 text-marca-noite hover:bg-marca-200',
        className,
      )}
    >
      Começar teste grátis
    </Link>
  );
}

function Preco({ valor, escuro }: { valor: number; escuro?: boolean }) {
  return (
    <p className="flex items-baseline gap-1.5 whitespace-nowrap">
      <span className="text-[40px] font-extrabold leading-none tracking-[-0.02em] tabular-nums">R$ {valor}</span>
      <span className={cn('text-[15px]', escuro ? 'text-marca-200' : 'text-marca-ardosia')}>/mês</span>
    </p>
  );
}

function Planos() {
  const [anual, setAnual] = useState(false);
  const aba = (ativa: boolean) => cn(
    foco, 'min-h-11 rounded-[9px] px-3.5 text-sm transition-colors',
    ativa ? 'bg-marca-noite font-semibold text-marca-lavanda' : 'font-medium text-marca-ardosia hover:text-marca-noite',
  );

  return (
    <section id="planos" className="scroll-mt-20 bg-marca-lavanda px-4 py-20 sm:px-6 sm:py-28">
      <div className="mx-auto max-w-6xl">
        <div className="flex flex-wrap items-end justify-between gap-6">
          <div className="max-w-[560px]">
            <p className={sobretitulo}>Planos</p>
            <h2 className={cn(titulo2, 'mt-3')}>Preço claro, sem taxa de adesão</h2>
          </div>
          <div role="group" aria-label="Período de cobrança" className="inline-flex rounded-xl border border-marca-nevoa bg-white p-1">
            <button type="button" aria-pressed={!anual} onClick={() => setAnual(false)} className={aba(!anual)}>Mensal</button>
            <button type="button" aria-pressed={anual} onClick={() => setAnual(true)} className={aba(anual)}>Anual · até 10% de desconto</button>
          </div>
        </div>

        {/* Celular e tablet: um cartão por plano */}
        <div className="mx-auto mt-10 grid max-w-xl gap-4 lg:hidden">
          {planos.map((p) => (
            <article
              key={p.id}
              className={cn('rounded-[20px] p-6', p.destaque ? 'bg-marca-noite text-marca-lavanda' : 'border border-marca-nevoa bg-white text-marca-tinta')}
            >
              <div className="flex items-center justify-between gap-3">
                <h3 className="text-xl font-bold">{p.nome}</h3>
                {p.destaque && <span className="rounded-lg border border-marca-dourado px-2.5 py-1 text-[13px] font-semibold">Mais escolhido</span>}
              </div>
              <p className={cn('mt-1.5 text-[15px]', p.destaque ? 'text-marca-200' : 'text-marca-ardosia')}>{p.desc}</p>
              <div className="mt-6"><Preco valor={anual ? p.anual : p.mensal} escuro={p.destaque} /></div>
              <BotaoPlano destaque={p.destaque} className="mt-6" />
              <dl className="mt-6 space-y-3 text-[15px] leading-snug">
                {grupos.flatMap((g) => g.linhas).map((l) => (
                  <div key={l.recurso} className="flex items-center justify-between gap-4">
                    <dt className={p.destaque ? 'text-marca-200' : 'text-marca-ardosia'}>{l.recurso}</dt>
                    <dd className="flex shrink-0 items-center text-right"><ValorCelula valor={l.valores[p.id]} escuro={p.destaque} /></dd>
                  </div>
                ))}
              </dl>
            </article>
          ))}
        </div>

        {/* Desktop: tabela comparativa */}
        <div className="mt-12 hidden overflow-hidden rounded-[20px] border border-marca-nevoa bg-white lg:block">
          <table className="w-full table-fixed border-collapse text-left">
            <caption className="sr-only">Comparação dos planos da Oasis</caption>
            <colgroup>
              <col className="w-[22%] xl:w-[28%]" />
              {planos.map((p) => <col key={p.id} />)}
            </colgroup>
            <thead>
              <tr>
                <td className="p-6 align-bottom text-sm text-marca-ardosia">Valores por mês, {anual ? 'no plano anual' : 'no plano mensal'}.</td>
                {planos.map((p) => (
                  <th
                    key={p.id}
                    scope="col"
                    className={cn('p-6 align-top font-normal', p.destaque ? 'bg-marca-noite text-marca-lavanda' : 'text-marca-tinta')}
                  >
                    {/* O selo fica numa linha própria, reservada nas três colunas, para os preços alinharem */}
                    <div className="mb-2 h-6">
                      {p.destaque && <span className="inline-block rounded-lg border border-marca-dourado px-2 py-0.5 text-xs font-semibold">Mais escolhido</span>}
                    </div>
                    <span className="text-xl font-bold">{p.nome}</span>
                    <p className={cn('mt-1 min-h-[42px] text-sm leading-snug', p.destaque ? 'text-marca-200' : 'text-marca-ardosia')}>{p.desc}</p>
                    <div className="mt-4"><Preco valor={anual ? p.anual : p.mensal} escuro={p.destaque} /></div>
                    <BotaoPlano destaque={p.destaque} className="mt-5" />
                  </th>
                ))}
              </tr>
            </thead>
            {grupos.map((g) => (
              <tbody key={g.titulo}>
                <tr>
                  <th scope="colgroup" colSpan={4} className="border-t border-marca-nevoa px-6 pb-3 pt-8">
                    <span className={sobretitulo}>{g.titulo}</span>
                  </th>
                </tr>
                {g.linhas.map((l, i) => (
                  <tr key={l.recurso} className={i % 2 === 0 ? 'bg-marca-lavanda' : 'bg-white'}>
                    <th scope="row" className="px-6 py-3.5 text-[15px] font-medium leading-snug text-marca-tinta">{l.recurso}</th>
                    {planos.map((p) => (
                      <td key={p.id} className="border-l border-marca-nevoa px-6 py-3.5 text-center text-marca-tinta">
                        <span className="inline-flex items-center justify-center"><ValorCelula valor={l.valores[p.id]} /></span>
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            ))}
          </table>
        </div>
      </div>
    </section>
  );
}

// ─── Dúvidas ──────────────────────────────────────────────────────────────────

const faqs = [
  { q: 'Preciso de cartão de crédito para testar?', a: 'Não. O teste de 14 dias libera todos os recursos e não pede cartão. Você só escolhe um plano se quiser continuar.' },
  { q: 'A Oasis emite NF-e e NFC-e?', a: 'Sim, nos planos Profissional e Premium. A nota sai direto do caixa e fica guardada com XML e DANFE.' },
  { q: 'Como funcionam as cobranças por boleto e Pix?', a: 'Você gera a cobrança a partir de uma conta a receber. Quando o cliente paga, a conta é baixada sozinha.' },
  { q: 'Posso usar em mais de uma empresa?', a: 'O plano Premium inclui até 2 empresas, com os dados de cada uma separados e troca em um clique.' },
  { q: 'A Oasis funciona no celular?', a: 'Sim. A Oasis funciona no navegador do computador, do tablet e do celular.' },
  { q: 'Consigo trazer os dados de outro sistema?', a: 'Sim. A nossa equipe ajuda na importação durante a implantação.' },
  { q: 'Posso cancelar quando quiser?', a: 'Sim. Não há fidelidade nem taxa de cancelamento, e o acesso continua até o fim do período pago.' },
];

function Duvidas() {
  return (
    <section id="faq" className="scroll-mt-20 bg-white px-4 py-20 sm:px-6 sm:py-28">
      <div className="mx-auto flex max-w-6xl flex-wrap gap-12 lg:gap-16">
        <div className="flex-[1_1_320px]">
          <h2 className={titulo2}>Dúvidas frequentes</h2>
          <p className="mt-4 text-base leading-[1.6] text-marca-ardosia">
            Não achou o que procura?{' '}
            <a href="https://instagram.com/oasises" target="_blank" rel="noopener noreferrer" className={cn(foco, 'font-semibold text-marca-oasis hover:text-marca-700')}>
              Fale com a gente no Instagram
            </a>
          </p>
        </div>
        <Accordion type="single" collapsible defaultValue="item-0" className="flex-[2_1_560px] border-t border-marca-nevoa">
          {faqs.map((f, i) => (
            <AccordionItem key={f.q} value={`item-${i}`} className="border-marca-nevoa">
              <AccordionTrigger className={cn(foco, 'min-h-16 py-5 text-left text-[17px] font-semibold leading-snug text-marca-tinta hover:no-underline [&>svg]:text-marca-oasis')}>
                {f.q}
              </AccordionTrigger>
              <AccordionContent className="pr-10 text-base leading-[1.6] text-marca-ardosia">{f.a}</AccordionContent>
            </AccordionItem>
          ))}
        </Accordion>
      </div>
    </section>
  );
}

// ─── Chamada final ────────────────────────────────────────────────────────────

function ChamadaFinal() {
  return (
    <section className="bg-white px-4 pb-20 sm:px-6 sm:pb-28">
      <div className="mx-auto max-w-6xl rounded-[28px] bg-marca-noite px-6 py-16 text-center text-marca-lavanda sm:px-10 sm:py-20">
        <h2 className="font-marca text-[32px] font-bold leading-[1.05] tracking-[-0.02em] sm:text-[52px]">Feche o mês sem planilha</h2>
        <p className="mx-auto mt-4 max-w-[520px] text-[17px] leading-[1.5] text-marca-200 sm:text-[19px]">
          14 dias grátis com todos os recursos. Sem cartão de crédito.
        </p>
        <div className="mt-9 flex flex-wrap justify-center gap-3">
          <Botao to="/login" variante="claro" className="min-h-[52px] px-6 font-bold">Começar grátis por 14 dias</Botao>
          <Botao to="/demo/contas-a-pagar" variante="contorno-claro" className="min-h-[52px] px-6">Ver demonstração</Botao>
        </div>
      </div>
    </section>
  );
}

// ─── Rodapé ───────────────────────────────────────────────────────────────────

function Rodape() {
  return (
    <footer className="border-t border-marca-nevoa bg-white px-4 pb-10 pt-14 sm:px-6">
      <div className="mx-auto flex max-w-6xl flex-wrap justify-between gap-10">
        <div className="max-w-[300px]">
          <img src="/images/oasis-logo-fundo-claro.svg" alt="Oasis" className="h-7 w-auto" />
          <p className="mt-4 text-[15px] leading-[1.6] text-marca-ardosia">Vendas e financeiro numa plataforma só, para pequenos negócios.</p>
        </div>
        <div className="flex flex-wrap gap-16 text-[15px]">
          <div className="flex flex-col items-start">
            <p className="mb-1 font-bold text-marca-tinta">Produto</p>
            {navItems.slice(0, 3).map((n) => (
              <button key={n.id} type="button" onClick={() => scrollToId(n.id)} className={cn(foco, 'inline-flex min-h-11 items-center text-marca-ardosia hover:text-marca-noite')}>
                {n.id === 'produto' ? 'Funcionalidades' : n.label}
              </button>
            ))}
          </div>
          <div className="flex flex-col items-start">
            <p className="mb-1 font-bold text-marca-tinta">Empresa</p>
            <a href="https://instagram.com/oasises" target="_blank" rel="noopener noreferrer" className={cn(foco, 'inline-flex min-h-11 items-center text-marca-ardosia hover:text-marca-noite')}>Instagram @oasises</a>
            <Link to="/login" className={cn(foco, 'inline-flex min-h-11 items-center text-marca-ardosia hover:text-marca-noite')}>Entrar</Link>
          </div>
        </div>
      </div>
      <p className="mx-auto mt-10 max-w-6xl border-t border-marca-nevoa pt-6 text-[13px] text-marca-ardosia">
        © {new Date().getFullYear()} Oasis Enterprise Solutions.
      </p>
    </footer>
  );
}

// ─── Página ───────────────────────────────────────────────────────────────────

export default function Landing() {
  // A LP tem cores fixas: não segue o tema do app nem o do sistema.
  // Sem isso, regras globais como `.dark .bg-white` escurecem os cards.
  const { forcarTema } = useTheme();
  useLayoutEffect(() => {
    forcarTema('light');
    return () => forcarTema(null);
  }, [forcarTema]);

  useEffect(() => {
    const html = document.documentElement;
    html.style.scrollBehavior = 'smooth';
    return () => { html.style.scrollBehavior = ''; };
  }, []);

  return (
    <div className="min-h-screen bg-white font-texto text-marca-tinta antialiased" style={{ overflowX: 'clip' }}>
      <Header />
      <main>
        <Hero />
        <FaixaDeTelas />
        <AntesEDepois />
        <Produto />
        <Seguranca />
        <ComoComecar />
        <Planos />
        <Duvidas />
        <ChamadaFinal />
      </main>
      <Rodape />
    </div>
  );
}
