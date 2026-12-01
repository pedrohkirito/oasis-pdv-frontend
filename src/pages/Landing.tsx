import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion, useScroll, useTransform } from 'framer-motion';
import {
  ShoppingCart, FileText, Receipt, TrendingUp, Package, Users, BarChart3,
  Building2, Zap, Smartphone, UserPlus, Settings2, Wallet, FileCheck,
  Check, Minus, ArrowRight, Instagram, Linkedin, Twitter, Menu, X,
} from 'lucide-react';
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@/components/ui/accordion';
import { cn } from '@/lib/utils';

// ─── Direção ──────────────────────────────────────────────────────────────────
// Produto: PDV, NF e contas a pagar num lugar só, para o pequeno comércio.
// Caráter: direto, de balcão, confiável. Mundo: o balcão da loja, a gaveta do
// caixa e o cupom térmico. Neutros quentes cor de bobina, o roxo da marca como
// único destaque. Assinatura: a borda serrilhada do cupom, só onde há documento.

const C = {
  bg: '#f7f4ee',
  card: '#fdfbf7',
  raised: '#efe9df',
  paper: '#fffdf8',
  line: 'rgba(31,27,22,0.08)',
  lineStrong: 'rgba(31,27,22,0.14)',
  text: '#1f1b16',
  text2: '#5e554a',
  muted: '#7b7266',
  accent: '#6A39AD',
  brand: '#8E5FCF',
  positive: '#16a34a',
} as const;

const EASE = [0.22, 1, 0.36, 1] as const;

const scrollToId = (id: string) => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' });

// Números ainda não confirmados: placeholder único usado em toda a página.
const NUMEROS = [
  { valor: '50', rotulo: 'empresas ativas' },
  { valor: '10 mil', rotulo: 'notas fiscais emitidas' },
  { valor: 'R$ 2 mi', rotulo: 'em vendas processadas' },
];

// ─── Peças básicas ────────────────────────────────────────────────────────────

/** Borda serrilhada de cupom térmico (assinatura da página). */
function Serrilha({ cor, className }: { cor: string; className?: string }) {
  return (
    <div
      aria-hidden
      className={cn('h-2 w-full', className)}
      style={{
        background: `radial-gradient(circle at 6px 0, transparent 5px, ${cor} 5.5px) repeat-x`,
        backgroundSize: '12px 8px',
      }}
    />
  );
}

function BotaoPrimario({ children, onClick, to, className, escuro }: {
  children: React.ReactNode; onClick?: () => void; to?: string; className?: string; escuro?: boolean;
}) {
  const cls = cn(
    'inline-flex h-12 items-center justify-center gap-2 rounded-[10px] px-5 text-[15px] font-medium text-white',
    'transition-[background-color,transform] duration-150 active:scale-[0.98]',
    'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#6A39AD]',
    escuro ? 'bg-[#1f1b16] hover:bg-[#3a332b]' : 'bg-[#6A39AD] hover:bg-[#5B2F96]',
    className,
  );
  return to ? <Link to={to} className={cls}>{children}</Link> : <button onClick={onClick} className={cls}>{children}</button>;
}

function BotaoSecundario({ children, onClick, to, className }: {
  children: React.ReactNode; onClick?: () => void; to?: string; className?: string;
}) {
  const cls = cn(
    'inline-flex h-12 items-center justify-center gap-2 rounded-[10px] px-5 text-[15px] font-medium',
    'border transition-[background-color,transform] duration-150 active:scale-[0.98]',
    'bg-[#fdfbf7] hover:bg-[#efe9df] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#6A39AD]',
    className,
  );
  const style = { borderColor: C.lineStrong, color: C.text };
  return to
    ? <Link to={to} className={cls} style={style}>{children}</Link>
    : <button onClick={onClick} className={cls} style={style}>{children}</button>;
}

function CabecalhoSecao({ titulo, sub }: { titulo: string; sub?: string }) {
  return (
    <div className="mb-12 max-w-2xl">
      <h2 className="text-[32px] sm:text-[40px] font-medium leading-[1.1] tracking-[-0.02em]" style={{ color: C.text }}>
        {titulo}
      </h2>
      {sub && <p className="mt-3 text-lg leading-7" style={{ color: C.text2 }}>{sub}</p>}
    </div>
  );
}

// ─── Header ───────────────────────────────────────────────────────────────────

function Header() {
  const [scrolled, setScrolled] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const links = [
    { id: 'funcionalidades', label: 'Funcionalidades' },
    { id: 'como-funciona', label: 'Como funciona' },
    { id: 'planos', label: 'Planos' },
    { id: 'faq', label: 'FAQ' },
  ];

  const ir = (id: string) => { setMobileOpen(false); scrollToId(id); };

  return (
    <header
      className="fixed inset-x-0 top-0 z-50 border-b transition-[background-color,border-color] duration-200"
      style={{
        background: scrolled || mobileOpen ? C.bg : 'transparent',
        borderColor: scrolled || mobileOpen ? C.line : 'transparent',
      }}
    >
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-6">
        <a
          href="#"
          className="select-none"
          onClick={(e) => { e.preventDefault(); window.scrollTo({ top: 0, behavior: 'smooth' }); }}
        >
          <img src="/images/oasis-logo-white.svg" alt="Oasis" className="h-9 w-auto" />
        </a>

        <nav className="hidden items-center gap-8 md:flex">
          {links.map((l) => (
            <button
              key={l.id}
              onClick={() => ir(l.id)}
              className="text-sm transition-colors duration-150 hover:text-[#1f1b16]"
              style={{ color: C.text2 }}
            >
              {l.label}
            </button>
          ))}
        </nav>

        <div className="hidden items-center gap-6 md:flex">
          <Link to="/login" className="text-sm transition-colors duration-150 hover:text-[#1f1b16]" style={{ color: C.text2 }}>
            Entrar
          </Link>
          <button
            onClick={() => scrollToId('planos')}
            className="inline-flex h-9 items-center rounded-lg bg-[#6A39AD] px-4 text-sm font-medium text-white transition-colors duration-150 hover:bg-[#5B2F96]"
          >
            Começar grátis
          </button>
        </div>

        <button
          className="flex h-9 w-9 items-center justify-center rounded-lg md:hidden"
          style={{ color: C.text }}
          onClick={() => setMobileOpen((o) => !o)}
          aria-label={mobileOpen ? 'Fechar menu' : 'Abrir menu'}
        >
          {mobileOpen ? <X size={18} strokeWidth={1.5} /> : <Menu size={18} strokeWidth={1.5} />}
        </button>
      </div>

      {mobileOpen && (
        <div className="border-t px-6 pb-6 pt-2 md:hidden" style={{ borderColor: C.line }}>
          {links.map((l) => (
            <button
              key={l.id}
              onClick={() => ir(l.id)}
              className="block h-11 w-full text-left text-[15px]"
              style={{ color: C.text }}
            >
              {l.label}
            </button>
          ))}
          <div className="mt-4 flex flex-col gap-2">
            <BotaoPrimario onClick={() => ir('planos')}>Começar grátis</BotaoPrimario>
            <BotaoSecundario to="/login">Entrar</BotaoSecundario>
          </div>
        </div>
      )}
    </header>
  );
}

// ─── Hero ─────────────────────────────────────────────────────────────────────

function MockupDashboard() {
  const { scrollYProgress } = useScroll();
  const y = useTransform(scrollYProgress, [0, 0.3], [0, -60]);
  return (
    <motion.div style={{ perspective: '1200px', y }}>
      <motion.div
        initial={{ opacity: 0, y: 60, rotateX: 15 }}
        animate={{ opacity: 1, y: 0, rotateX: 6 }}
        transition={{ duration: 1, delay: 0.3, ease: 'easeOut' }}
        style={{
          background: 'rgba(255,255,255,0.55)',
          border: '1px solid rgba(255,255,255,0.8)',
          borderRadius: 20,
          padding: 10,
          transformStyle: 'preserve-3d',
          boxShadow: '0 50px 100px rgba(10,0,16,0.12), 0 4px 24px rgba(31,27,22,0.06)',
        }}
      >
        <div style={{ borderRadius: 12, overflow: 'hidden' }}>
          <div className="flex items-center gap-2 border-b px-4 py-3" style={{ background: '#F3F4F6', borderColor: '#E5E7EB' }}>
            <div className="flex gap-1.5">
              {['#FF5F57', '#FFBD2E', '#28C840'].map((c) => (
                <span key={c} className="h-3 w-3 rounded-full" style={{ background: c }} />
              ))}
            </div>
            <div
              className="flex-1 rounded-md border px-3 py-1 text-center text-xs"
              style={{ background: '#fff', borderColor: '#E5E7EB', color: '#9CA3AF' }}
            >
              app.oasis.com.br/dashboard
            </div>
          </div>
          <img src="/images/dashboard-v2.png" alt="Dashboard do Oasis" className="block w-full" />
        </div>
      </motion.div>
    </motion.div>
  );
}

function Hero() {
  return (
    <section className="relative px-6 pb-24 pt-32 sm:pt-40">
      <motion.div
        className="mx-auto max-w-4xl text-center"
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4, ease: EASE }}
      >
        <h1
          className="text-[44px] sm:text-[64px] lg:text-[80px] font-medium leading-[1.02] tracking-[-0.03em]"
          style={{ color: C.text }}
        >
          Seu negócio no
          <span className="block" style={{ color: C.brand }}>controle total</span>
        </h1>
        <p className="mx-auto mt-6 max-w-[36rem] text-lg leading-7 sm:text-xl sm:leading-[30px]" style={{ color: C.text2 }}>
          Venda, emita notas e gerencie suas contas a pagar em uma plataforma
          simples, rápida e feita para pequenos comércios
        </p>
        <div className="mt-10 flex flex-wrap justify-center gap-3">
          <BotaoPrimario escuro onClick={() => scrollToId('planos')}>Começar grátis por 14 dias</BotaoPrimario>
          <BotaoSecundario to="/demo/contas-a-pagar">Ver demonstração</BotaoSecundario>
        </div>
      </motion.div>

      <motion.div
        className="relative mx-auto mt-20 max-w-5xl"
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4, delay: 0.06, ease: EASE }}
      >
        <MockupDashboard />
      </motion.div>
    </section>
  );
}

// ─── Faixa de módulos ─────────────────────────────────────────────────────────

function Modulos() {
  const itens = [
    { Icon: ShoppingCart, text: 'PDV completo' },
    { Icon: FileText, text: 'Emissão de NF-e' },
    { Icon: Smartphone, text: 'NFC-e integrada' },
    { Icon: Receipt, text: 'Contas a pagar' },
    { Icon: TrendingUp, text: 'Fluxo de caixa' },
    { Icon: Package, text: 'Controle de estoque' },
    { Icon: Users, text: 'Gestão de clientes' },
    { Icon: BarChart3, text: 'Relatórios completos' },
    { Icon: Building2, text: 'Multi-empresa' },
    { Icon: Zap, text: 'Tempo real' },
  ];

  // A animação é CSS (só transform) e pausa quando a faixa sai da tela.
  const trackRef = useRef<HTMLUListElement>(null);
  useEffect(() => {
    const el = trackRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;
    const io = new IntersectionObserver(([e]) => {
      el.style.animationPlayState = e.isIntersecting ? 'running' : 'paused';
    });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  return (
    <div
      className="overflow-hidden py-4"
      style={{
        maskImage: 'linear-gradient(90deg, transparent, #000 120px, #000 calc(100% - 120px), transparent)',
        WebkitMaskImage: 'linear-gradient(90deg, transparent, #000 120px, #000 calc(100% - 120px), transparent)',
      }}
    >
      <ul ref={trackRef} className="lp-marquee-track flex w-max gap-3" aria-label="Funcionalidades">
        {[...itens, ...itens].map(({ Icon, text }, i) => (
          <li
            key={i}
            aria-hidden={i >= itens.length}
            className="flex h-9 items-center gap-2 whitespace-nowrap rounded-full px-4 text-sm"
            style={{ background: '#ffffff', color: C.text2, boxShadow: '0 1px 2px rgba(31,27,22,0.05)' }}
          >
            <Icon size={16} strokeWidth={1.5} style={{ color: C.brand }} />
            {text}
          </li>
        ))}
      </ul>
    </div>
  );
}

// ─── Problema e solução ───────────────────────────────────────────────────────

function ProblemaSolucao() {
  const stats = [
    { value: '73%', label: 'das PMEs usam planilha' },
    { value: '4h', label: 'perdidas por dia em processos manuais' },
    { value: 'R$ 0', label: 'de visibilidade financeira real' },
  ];
  const tags = ['PDV integrado', 'NF automática', 'Fluxo de caixa', 'Tempo real'];

  return (
    <section id="problema" className="scroll-mt-20 px-6 py-24 lg:py-32">
      <div className="mx-auto grid max-w-6xl gap-16 md:grid-cols-2">
        <dl>
          {stats.map((s, i) => (
            <div
              key={s.value}
              className={cn('flex items-baseline gap-6 py-6', i > 0 && 'border-t')}
              style={{ borderColor: C.line }}
            >
              <dt className="w-28 shrink-0 text-[40px] font-medium leading-none tabular-nums tracking-[-0.02em]" style={{ color: C.text }}>
                {s.value}
              </dt>
              <dd className="text-[15px] leading-[22px]" style={{ color: C.text2 }}>{s.label}</dd>
            </div>
          ))}
        </dl>

        <div className="md:pt-6">
          <h3 className="text-[28px] font-medium leading-tight" style={{ color: C.text }}>Solução</h3>
          <p className="mt-4 text-lg leading-7" style={{ color: C.text2 }}>
            O Oasis integra PDV, emissão de NF e gestão financeira numa plataforma
            única, eliminando planilhas, processos manuais e a falta de
            visibilidade do seu negócio.
          </p>
          <ul className="mt-6 flex flex-wrap gap-x-6 gap-y-2">
            {tags.map((t) => (
              <li key={t} className="flex items-center gap-2 text-sm" style={{ color: C.text }}>
                <Check size={16} strokeWidth={1.5} style={{ color: C.accent }} />
                {t}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}

// ─── Funcionalidades ──────────────────────────────────────────────────────────

function IconeModulo({ icon: Icon }: { icon: React.ElementType }) {
  return (
    <div className="mb-4 flex h-8 w-8 items-center justify-center rounded-lg" style={{ background: C.raised, color: C.text2 }}>
      <Icon size={16} strokeWidth={1.5} />
    </div>
  );
}

function Print({ src, alt, altura }: { src: string; alt: string; altura: number }) {
  return (
    <img
      src={src}
      alt={alt}
      className="w-full rounded-lg border object-cover object-top"
      style={{ height: altura, borderColor: C.line }}
    />
  );
}

const cardStyle: React.CSSProperties = { background: C.card, borderColor: C.line };

function Funcionalidades() {
  return (
    <section id="funcionalidades" className="scroll-mt-20 px-6 py-24">
      <div className="mx-auto max-w-6xl">
        <CabecalhoSecao titulo="Tudo que seu negócio precisa" sub="Três módulos, uma plataforma só" />

        <div className="grid gap-4 md:grid-cols-3">
          <div className="flex flex-col gap-6 rounded-2xl border p-6 md:col-span-2 md:flex-row" style={cardStyle}>
            <div className="flex-1">
              <IconeModulo icon={ShoppingCart} />
              <h3 className="text-xl font-medium" style={{ color: C.text }}>PDV rápido e intuitivo</h3>
              <p className="mt-2 text-[15px] leading-[22px]" style={{ color: C.text2 }}>
                Registre vendas em segundos, controle seu caixa diário e acompanhe cada transação em tempo real.
              </p>
              <ul className="mt-4 space-y-2">
                {['Abertura e fechamento de caixa', 'Múltiplas formas de pagamento', 'Histórico de vendas', 'Funciona no celular'].map((f) => (
                  <li key={f} className="flex items-center gap-2 text-sm" style={{ color: C.text }}>
                    <Check size={16} strokeWidth={1.5} style={{ color: C.muted }} />
                    {f}
                  </li>
                ))}
              </ul>
            </div>
            <div className="flex-1">
              <Print src="/images/dashboard.png" alt="PDV Oasis" altura={220} />
            </div>
          </div>

          <div className="rounded-2xl border p-6" style={cardStyle}>
            <Print src="/images/notas-fiscais.png" alt="Notas fiscais" altura={160} />
            <div className="mt-6">
              <IconeModulo icon={FileCheck} />
              <h3 className="text-xl font-medium" style={{ color: C.text }}>Emissão de NF e NFC-e</h3>
              <p className="mt-2 text-[15px] leading-[22px]" style={{ color: C.text2 }}>
                Emita notas fiscais diretamente pelo sistema, sem complicação, integrado ao seu PDV.
              </p>
            </div>
          </div>

          <div className="rounded-2xl border p-6" style={cardStyle}>
            <Print src="/images/contas-a-pagar.png" alt="Contas a pagar" altura={160} />
            <div className="mt-6">
              <IconeModulo icon={Wallet} />
              <h3 className="text-xl font-medium" style={{ color: C.text }}>Gestão de contas a pagar</h3>
              <p className="mt-2 text-[15px] leading-[22px]" style={{ color: C.text2 }}>
                Nunca mais perca um vencimento. Controle fornecedores e tenha visão total do financeiro.
              </p>
            </div>
          </div>

          <div className="flex flex-col justify-between gap-8 rounded-2xl border p-6 md:col-span-2" style={{ ...cardStyle, background: C.raised }}>
            <p className="text-sm" style={{ color: C.text2 }}>Números que falam por si</p>
            <dl className="grid grid-cols-3 gap-6">
              {NUMEROS.map((n) => (
                <div key={n.rotulo}>
                  <dt className="text-[32px] font-medium leading-none tabular-nums tracking-[-0.02em]" style={{ color: C.text }}>{n.valor}</dt>
                  <dd className="mt-2 text-sm" style={{ color: C.text2 }}>{n.rotulo}</dd>
                </div>
              ))}
            </dl>
            <button
              onClick={() => scrollToId('planos')}
              className="inline-flex items-center gap-2 self-start text-[15px] font-medium transition-colors duration-150 hover:text-[#5B2F96]"
              style={{ color: C.accent }}
            >
              Começar grátis <ArrowRight size={16} strokeWidth={1.5} />
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}

// ─── Como funciona ────────────────────────────────────────────────────────────

function ComoFunciona() {
  const passos = [
    { num: '01', icon: UserPlus, titulo: 'Crie sua conta', desc: 'Cadastro em menos de 2 minutos. Sem cartão de crédito necessário.' },
    { num: '02', icon: Settings2, titulo: 'Configure sua empresa', desc: 'Adicione dados fiscais, produtos e usuários em poucos cliques.' },
    { num: '03', icon: ShoppingCart, titulo: 'Comece a vender', desc: 'PDV pronto para uso. Resultados desde o primeiro dia.' },
  ];

  return (
    <section id="como-funciona" className="scroll-mt-20 border-t px-6 py-24" style={{ borderColor: C.line }}>
      <div className="mx-auto max-w-6xl">
        <CabecalhoSecao titulo="Comece em minutos" sub="Sem instalação, sem complicação" />

        <ol className="grid gap-px overflow-hidden rounded-2xl border md:grid-cols-3" style={{ borderColor: C.line, background: C.line }}>
          {passos.map((p) => {
            const Icon = p.icon;
            return (
              <li key={p.num} className="p-6" style={{ background: C.card }}>
                <div className="flex items-center justify-between">
                  <Icon size={18} strokeWidth={1.5} style={{ color: C.text2 }} />
                  <span className="font-mono text-xs tabular-nums" style={{ color: C.muted }}>{p.num}</span>
                </div>
                <h3 className="mt-8 text-lg font-medium" style={{ color: C.text }}>{p.titulo}</h3>
                <p className="mt-2 text-[15px] leading-[22px]" style={{ color: C.text2 }}>{p.desc}</p>
              </li>
            );
          })}
        </ol>

        <div className="mt-8">
          <BotaoPrimario to="/login">Criar conta grátis</BotaoPrimario>
        </div>
      </div>
    </section>
  );
}

// ─── Prova social ─────────────────────────────────────────────────────────────

function SocialProof() {
  const depoimentos = [
    { iniciais: 'MS', name: 'Maria S.', empresa: 'Loja de roupas, SP', texto: 'Antes eu usava planilha e perdia horas. Com o Oasis, fecho o caixa em segundos.' },
    { iniciais: 'CM', name: 'Carlos M.', empresa: 'Mercadinho, MG', texto: 'A emissão de NFC-e integrada ao PDV mudou completamente minha rotina.' },
    { iniciais: 'AL', name: 'Ana L.', empresa: 'Papelaria, PR', texto: 'Finalmente sei o que vence essa semana. Nunca mais paguei multa de fornecedor.' },
  ];

  return (
    <section className="border-t px-6 py-24" style={{ borderColor: C.line }}>
      <div className="mx-auto max-w-6xl">
        <dl className="grid gap-8 sm:grid-cols-3">
          {NUMEROS.map((n) => (
            <div key={n.rotulo}>
              <dt className="text-[48px] font-medium leading-none tabular-nums tracking-[-0.02em]" style={{ color: C.text }}>{n.valor}</dt>
              <dd className="mt-3 text-[15px]" style={{ color: C.text2 }}>{n.rotulo}</dd>
            </div>
          ))}
        </dl>

        <div className="mt-16 grid gap-4 md:grid-cols-3">
          {depoimentos.map((d) => (
            <figure key={d.name} className="flex flex-col justify-between gap-6 rounded-2xl border p-6" style={cardStyle}>
              <blockquote className="text-[15px] leading-6" style={{ color: C.text }}>“{d.texto}”</blockquote>
              <figcaption className="flex items-center gap-3">
                <span
                  className="flex h-9 w-9 shrink-0 select-none items-center justify-center rounded-full text-xs font-medium"
                  style={{ background: C.raised, color: C.text2 }}
                >
                  {d.iniciais}
                </span>
                <span>
                  <span className="block text-sm font-medium" style={{ color: C.text }}>{d.name}</span>
                  <span className="block text-[13px]" style={{ color: C.muted }}>{d.empresa}</span>
                </span>
              </figcaption>
            </figure>
          ))}
        </div>
      </div>
    </section>
  );
}

// ─── Planos ───────────────────────────────────────────────────────────────────

function Planos() {
  const [anual, setAnual] = useState(false);

  const planos = [
    {
      name: 'Essencial', desc: 'Para quem está começando', mensal: 110, anual: 99, destaque: false,
      features: [
        { ok: true, texto: 'PDV completo' },
        { ok: true, texto: 'Contas a pagar' },
        { ok: true, texto: 'Até 2 usuários' },
        { ok: true, texto: '1 empresa' },
        { ok: true, texto: 'Relatórios básicos' },
        { ok: true, texto: 'Suporte por email' },
        { ok: false, texto: 'Emissão de NF/NFC-e' },
      ],
    },
    {
      name: 'Profissional', desc: 'O favorito dos nossos clientes', mensal: 399, anual: 349, destaque: true,
      features: [
        { ok: true, texto: 'Tudo do Essencial' },
        { ok: true, texto: 'Emissão de NF e NFC-e' },
        { ok: true, texto: 'Até 5 usuários' },
        { ok: true, texto: '1 empresa' },
        { ok: true, texto: 'Relatórios completos' },
        { ok: true, texto: 'Suporte email e chat' },
      ],
    },
    {
      name: 'Premium', desc: 'Para quem quer o máximo', mensal: 599, anual: 549, destaque: false,
      features: [
        { ok: true, texto: 'Tudo do Profissional' },
        { ok: true, texto: 'Usuários ilimitados' },
        { ok: true, texto: 'Até 2 empresas' },
        { ok: true, texto: 'Relatórios + export CSV/PDF' },
        { ok: true, texto: 'Suporte prioritário' },
        { ok: true, texto: 'Onboarding personalizado' },
      ],
    },
  ];

  return (
    <section id="planos" className="scroll-mt-20 border-t px-6 py-24" style={{ borderColor: C.line }}>
      <div className="mx-auto max-w-6xl">
        <div className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
          <CabecalhoSecao titulo="Planos transparentes, sem surpresas" sub="Cancele quando quiser, sem fidelidade" />

          <div className="mb-12 inline-flex self-start rounded-[10px] border p-1 md:self-auto" style={{ borderColor: C.line, background: C.card }} role="group" aria-label="Período de cobrança">
            {[{ v: false, l: 'Mensal' }, { v: true, l: 'Anual' }].map((o) => (
              <button
                key={o.l}
                onClick={() => setAnual(o.v)}
                aria-pressed={anual === o.v}
                className="flex h-8 items-center gap-2 rounded-md px-3 text-sm transition-colors duration-150"
                style={{
                  background: anual === o.v ? C.raised : 'transparent',
                  color: anual === o.v ? C.text : C.text2,
                  fontWeight: anual === o.v ? 500 : 400,
                }}
              >
                {o.l}
                {o.v && <span className="text-xs" style={{ color: C.accent }}>economize 20%</span>}
              </button>
            ))}
          </div>
        </div>

        <div className="grid gap-4 md:grid-cols-3">
          {planos.map((p) => {
            const preco = anual ? p.anual : p.mensal;
            return (
              <div key={p.name} className="flex flex-col">
                <div
                  className="flex flex-1 flex-col gap-6 border border-b-0 p-6 pb-8"
                  style={{
                    background: C.card,
                    borderColor: p.destaque ? C.accent : C.line,
                    borderTopLeftRadius: 16,
                    borderTopRightRadius: 16,
                  }}
                >
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <p className="text-lg font-medium" style={{ color: C.text }}>{p.name}</p>
                      <p className="mt-1 text-sm" style={{ color: C.text2 }}>{p.desc}</p>
                    </div>
                    {p.destaque && <span className="shrink-0 text-xs font-medium" style={{ color: C.accent }}>Mais popular</span>}
                  </div>
                  <div className="flex items-baseline gap-1">
                    <span className="text-[40px] font-medium leading-none tabular-nums tracking-[-0.02em]" style={{ color: C.text }}>R$ {preco}</span>
                    <span className="text-sm" style={{ color: C.muted }}>/mês</span>
                  </div>
                  <ul className="flex-1 space-y-3 border-t pt-6" style={{ borderColor: C.line }}>
                    {p.features.map((f) => (
                      <li key={f.texto} className="flex items-center gap-2 text-sm" style={{ color: f.ok ? C.text : C.muted }}>
                        {f.ok
                          ? <Check size={16} strokeWidth={1.5} style={{ color: p.destaque ? C.accent : C.text2 }} className="shrink-0" />
                          : <Minus size={16} strokeWidth={1.5} className="shrink-0" />}
                        {f.texto}
                      </li>
                    ))}
                  </ul>
                  {p.destaque
                    ? <BotaoPrimario to="/login" className="w-full">Começar grátis</BotaoPrimario>
                    : <BotaoSecundario to="/login" className="w-full">Começar grátis</BotaoSecundario>}
                </div>
                {/* A borda lateral termina na serrilha, como um cupom destacado. */}
                <div className="border-x" style={{ borderColor: p.destaque ? C.accent : C.line, background: C.card, height: 4 }} />
                <Serrilha cor={C.card} />
              </div>
            );
          })}
        </div>

        <p className="mt-8 text-sm" style={{ color: C.text2 }}>
          14 dias grátis. Sem cartão de crédito. Cancele quando quiser.
        </p>
      </div>
    </section>
  );
}

// ─── FAQ ──────────────────────────────────────────────────────────────────────

const faqs = [
  { q: 'Preciso de cartão de crédito para testar?', a: 'Não. Os 14 dias grátis não exigem cartão. Só pedimos após o trial.' },
  { q: 'Posso cancelar quando quiser?', a: 'Sim, sem multa e sem burocracia. Seu acesso fica ativo até o fim do período pago.' },
  { q: 'O sistema funciona no celular?', a: 'Sim. O Oasis é responsivo e funciona em qualquer dispositivo.' },
  { q: 'A emissão de NF está inclusa no plano?', a: 'Nos planos Profissional e Premium, sim. O Essencial não inclui emissão fiscal.' },
  { q: 'Meus dados ficam seguros?', a: 'Sim. Criptografia e backups automáticos diários.' },
  { q: 'Consigo migrar dados de outro sistema?', a: 'Sim. Nossa equipe auxilia na importação no processo de onboarding.' },
  { q: 'Funciona para mais de uma loja?', a: 'Sim. O plano Premium suporta até 3 empresas.' },
  { q: 'O suporte é em português?', a: 'Sim. Suporte 100% em português, por chat e email em dias úteis.' },
];

function FAQ() {
  return (
    <section id="faq" className="scroll-mt-20 border-t px-6 py-24" style={{ borderColor: C.line }}>
      <div className="mx-auto grid max-w-6xl gap-12 md:grid-cols-[1fr_2fr]">
        <h2 className="text-[32px] sm:text-[40px] font-medium leading-[1.1] tracking-[-0.02em]" style={{ color: C.text }}>
          Dúvidas frequentes
        </h2>
        <Accordion type="single" collapsible className="border-t" style={{ borderColor: C.line }}>
          {faqs.map((item, i) => (
            <AccordionItem key={i} value={`faq-${i}`} className="border-b" style={{ borderColor: C.line }}>
              <AccordionTrigger className="py-5 text-left text-[15px] font-medium hover:no-underline" style={{ color: C.text }}>
                {item.q}
              </AccordionTrigger>
              <AccordionContent className="pb-5 text-[15px] leading-6" style={{ color: C.text2 }}>
                {item.a}
              </AccordionContent>
            </AccordionItem>
          ))}
        </Accordion>
      </div>
    </section>
  );
}

// ─── CTA final ────────────────────────────────────────────────────────────────

function CTAFinal() {
  return (
    <section className="px-6 pb-24">
      <div
        className="mx-auto flex max-w-6xl flex-col gap-8 rounded-2xl border p-8 md:flex-row md:items-center md:justify-between md:p-12"
        style={{ background: C.card, borderColor: C.line }}
      >
        <div className="max-w-xl">
          <h2 className="text-[32px] font-medium leading-[1.15] tracking-[-0.02em]" style={{ color: C.text }}>
            Pronto para organizar seu negócio?
          </h2>
          <p className="mt-3 text-lg leading-7" style={{ color: C.text2 }}>
            Junte-se a mais de 50 empresas que já usam o Oasis para vender mais e se preocupar menos.
          </p>
        </div>
        <div className="flex shrink-0 flex-wrap gap-3">
          <BotaoPrimario onClick={() => scrollToId('planos')}>Começar grátis por 14 dias</BotaoPrimario>
          <BotaoSecundario>Falar com especialista</BotaoSecundario>
        </div>
      </div>
    </section>
  );
}

// ─── Footer ───────────────────────────────────────────────────────────────────

const footerLinks: Record<string, string[]> = {
  Produto: ['Funcionalidades', 'Como funciona', 'Planos', 'FAQ'],
  Empresa: ['Sobre nós', 'Blog', 'Contato', 'Trabalhe conosco'],
  Legal: ['Termos de uso', 'Política de privacidade', 'LGPD'],
};

function Footer() {
  return (
    <footer className="border-t px-6 pb-8 pt-16" style={{ borderColor: C.line, background: C.card }}>
      <div className="mx-auto max-w-6xl">
        <div className="grid gap-10 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <span className="text-lg font-semibold" style={{ color: C.text }}>Oasis</span>
            <p className="mt-3 max-w-[220px] text-sm leading-5" style={{ color: C.text2 }}>
              PDV, NF e financeiro em uma plataforma feita para pequenos comércios
            </p>
            <div className="mt-4 flex items-center gap-1">
              {[
                { Icon: Instagram, label: 'Instagram' },
                { Icon: Linkedin, label: 'LinkedIn' },
                { Icon: Twitter, label: 'Twitter/X' },
              ].map(({ Icon, label }) => (
                <a
                  key={label}
                  href="#"
                  aria-label={label}
                  className="flex h-9 w-9 items-center justify-center rounded-lg transition-colors duration-150 hover:bg-[#efe9df]"
                  style={{ color: C.text2 }}
                >
                  <Icon size={16} strokeWidth={1.5} />
                </a>
              ))}
            </div>
          </div>

          {Object.entries(footerLinks).map(([titulo, links]) => (
            <div key={titulo}>
              <p className="text-sm font-medium" style={{ color: C.text }}>{titulo}</p>
              <ul className="mt-3 space-y-2">
                {links.map((l) => (
                  <li key={l}>
                    <a href="#" className="text-sm transition-colors duration-150 hover:text-[#1f1b16]" style={{ color: C.text2 }}>
                      {l}
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        <p className="mt-12 border-t pt-6 text-[13px]" style={{ borderColor: C.line, color: C.muted }}>
          © {new Date().getFullYear()} Oasis. Todos os direitos reservados.
        </p>
      </div>
    </footer>
  );
}

// ─── Página ───────────────────────────────────────────────────────────────────

export default function Landing() {
  useEffect(() => {
    const html = document.documentElement;
    html.style.scrollBehavior = 'smooth';
    return () => { html.style.scrollBehavior = ''; };
  }, []);

  return (
    <div className="min-h-screen font-sans antialiased" style={{ background: C.bg, color: C.text, overflowX: 'clip' }}>
      <Header />
      <main>
        <Hero />
        <Modulos />
        <ProblemaSolucao />
        <Funcionalidades />
        <ComoFunciona />
        <SocialProof />
        <Planos />
        <FAQ />
        <CTAFinal />
      </main>
      <Footer />
    </div>
  );
}
