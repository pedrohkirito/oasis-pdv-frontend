import type { ReactNode } from 'react';

interface PageHeaderProps {
  title: ReactNode;
  subtitle?: ReactNode;
}

/** Cabeçalho único das telas: título e subtítulo. Os botões ficam ao lado, na própria tela. */
export function PageHeader({ title, subtitle }: PageHeaderProps) {
  return (
    <header className="min-w-0">
      <h1 className="text-[1.875rem] font-extrabold leading-tight text-[color:var(--titulo)]">{title}</h1>
      {subtitle && <p className="mt-1 text-sm font-medium text-text-secondary">{subtitle}</p>}
    </header>
  );
}
