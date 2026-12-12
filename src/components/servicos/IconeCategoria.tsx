import { Briefcase, Brush, Camera, Car, Dumbbell, Droplet, Flower2, GraduationCap, Hammer, HeartPulse, Monitor, PawPrint, Scissors, Shirt, Smartphone, Sparkles, Truck, Utensils, Wrench, Zap, type LucideIcon } from 'lucide-react';
import { ICONES_SERVICO, type IconeServico } from '@/lib/iconesServico';
import { cn } from '@/lib/utils';

export const COMPONENTES_ICONE: Record<IconeServico, LucideIcon> = {
  wrench: Wrench, scissors: Scissors, sparkles: Sparkles, brush: Brush, hammer: Hammer, zap: Zap,
  droplet: Droplet, car: Car, truck: Truck, monitor: Monitor, smartphone: Smartphone, camera: Camera,
  'graduation-cap': GraduationCap, 'heart-pulse': HeartPulse, dumbbell: Dumbbell, 'paw-print': PawPrint,
  utensils: Utensils, shirt: Shirt, flower: Flower2, briefcase: Briefcase,
};

export function SeletorIcone({ valor, onChange }: { valor: IconeServico | null; onChange: (icone: IconeServico | null) => void }) {
  const botao = (marcado: boolean) => cn(
    'flex h-9 items-center justify-center rounded-lg border text-muted-foreground transition-colors hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
    marcado && 'border-primary bg-primary/10 text-primary',
  );
  return (
    <div role="group" aria-label="Ícone da categoria" className="space-y-1.5">
      <p className="text-xs font-medium text-muted-foreground">Ícone</p>
      <div className="flex flex-wrap gap-1.5">
        <button type="button" aria-pressed={!valor} onClick={() => onChange(null)} className={cn(botao(!valor), 'px-2.5 text-xs font-medium')}>
          Padrão
        </button>
        {ICONES_SERVICO.map(({ id, nome }) => {
          const Icone = COMPONENTES_ICONE[id];
          return (
            <button key={id} type="button" title={nome} aria-label={nome} aria-pressed={valor === id} onClick={() => onChange(id)} className={cn(botao(valor === id), 'w-9')}>
              <Icone className="h-4 w-4" />
            </button>
          );
        })}
      </div>
    </div>
  );
}
