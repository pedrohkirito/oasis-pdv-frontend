import type { LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';

/** Cartão de seção da tela do cliente, no padrão visual do Oasis. */
export function SecaoCliente({
  icon: Icon,
  titulo,
  subtitulo,
  acoes,
  children,
}: {
  icon: LucideIcon;
  titulo: string;
  subtitulo?: string;
  acoes?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section
      className="rounded-2xl border bg-card/80 backdrop-blur-sm p-5 sm:p-6"
      style={{ boxShadow: '0 1px 2px rgba(71,17,143,0.04), 0 8px 24px rgba(71,17,143,0.06)' }}
    >
      <header className="flex items-start justify-between gap-3 mb-4">
        <div className="flex items-center gap-3">
          <span
            className="flex h-9 w-9 items-center justify-center rounded-xl text-white shrink-0"
            style={{ background: 'linear-gradient(135deg, #8E5FCF, #47118F)' }}
          >
            <Icon className="h-[18px] w-[18px]" />
          </span>
          <div>
            <h2 className="font-bold text-base" style={{ fontFamily: 'Gilroy' }}>{titulo}</h2>
            {subtitulo && <p className="text-xs text-muted-foreground">{subtitulo}</p>}
          </div>
        </div>
        {acoes}
      </header>
      {children}
    </section>
  );
}
