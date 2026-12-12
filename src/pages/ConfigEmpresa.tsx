import { useEffect, useState } from 'react';
import { Building2, Loader2 } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { empresaApi, RAMO_OPCOES, type RamoEmpresa } from '@/lib/clientes';
import { cn } from '@/lib/utils';

export default function ConfigEmpresa() {
  const { toast } = useToast();
  const [ramo, setRamo] = useState<RamoEmpresa | null>(null);
  const [salvo, setSalvo] = useState<RamoEmpresa | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const erro = (e: unknown) =>
    toast({ title: 'Erro', description: e instanceof Error ? e.message : 'Falha na operação', variant: 'destructive' });

  useEffect(() => {
    empresaApi.obterRamo()
      .then(r => { setRamo(r.ramo); setSalvo(r.ramo); })
      .catch(erro)
      .finally(() => setLoading(false));
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const salvar = async () => {
    if (!ramo) return;
    setSaving(true);
    try {
      const r = await empresaApi.salvarRamo(ramo);
      setSalvo(r.ramo);
      toast({ title: 'Ramo da empresa salvo' });
    } catch (e) { erro(e); } finally { setSaving(false); }
  };

  return (
    <div className="p-6 max-w-xl mx-auto flex flex-col gap-6">
      <div className="flex items-center gap-2">
        <Building2 size={20} className="text-primary" />
        <h1 className="text-xl font-bold">Empresa</h1>
      </div>

      {loading ? (
        <Loader2 className="animate-spin" />
      ) : (
        <div className="flex flex-col gap-4">
          <div>
            <h2 className="font-semibold text-sm">Ramo da empresa</h2>
            <p className="text-sm text-muted-foreground">Define o que aparece na tela de cada cliente.</p>
          </div>
          <div role="radiogroup" aria-label="Ramo da empresa" className="flex flex-col gap-2">
            {RAMO_OPCOES.map(opcao => {
              const ativo = ramo === opcao.value;
              return (
                <button
                  key={opcao.value}
                  type="button"
                  role="radio"
                  aria-checked={ativo}
                  onClick={() => setRamo(opcao.value)}
                  className={cn(
                    'text-left rounded-xl border p-4 transition-colors',
                    ativo ? 'border-primary bg-primary/5' : 'hover:bg-accent',
                  )}
                >
                  <span className="flex items-center gap-2">
                    <span
                      className={cn('h-4 w-4 rounded-full border-2 shrink-0', ativo ? 'border-primary' : 'border-muted-foreground/40')}
                      style={ativo ? { boxShadow: 'inset 0 0 0 3px white', background: '#8E5FCF' } : undefined}
                    />
                    <span className="font-semibold text-sm">{opcao.label}</span>
                  </span>
                  <span className="block text-xs text-muted-foreground mt-1 pl-6">{opcao.descricao}</span>
                </button>
              );
            })}
          </div>
          <button
            onClick={salvar}
            disabled={saving || !ramo || ramo === salvo}
            className="self-end px-5 py-2 rounded-xl text-sm font-bold text-white disabled:opacity-50"
            style={{ background: 'linear-gradient(135deg, #47118F, #8E5FCF)' }}
          >
            {saving ? 'Salvando...' : 'Salvar'}
          </button>
        </div>
      )}
    </div>
  );
}
