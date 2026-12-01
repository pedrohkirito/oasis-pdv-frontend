import { useEffect, useState } from 'react';
import { Loader2, Plug } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { asaas, type AsaasAmbiente, type AsaasConfig } from '@/lib/asaas';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';

export default function ConfigAsaas() {
  const { toast } = useToast();
  const [config, setConfig] = useState<AsaasConfig | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [registrando, setRegistrando] = useState(false);
  const [ambiente, setAmbiente] = useState<AsaasAmbiente>('sandbox');
  const [apiKey, setApiKey] = useState('');

  const erro = (e: unknown) =>
    toast({ title: 'Erro', description: e instanceof Error ? e.message : 'Falha na operação', variant: 'destructive' });

  useEffect(() => {
    asaas.obterConfig()
      .then(c => { setConfig(c); if (c.ambiente) setAmbiente(c.ambiente); })
      .catch(erro)
      .finally(() => setLoading(false));
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const salvar = async () => {
    if (!apiKey.trim()) return;
    setSaving(true);
    try {
      setConfig(await asaas.salvarConfig(apiKey.trim(), ambiente));
      setApiKey(''); // a chave nunca é mantida nem exibida depois de enviada
      toast({ title: 'Integração Asaas salva' });
    } catch (e) { erro(e); } finally { setSaving(false); }
  };

  const registrarWebhook = async () => {
    setRegistrando(true);
    try {
      setConfig(await asaas.registrarWebhook());
      toast({ title: 'Webhook registrado' });
    } catch (e) { erro(e); } finally { setRegistrando(false); }
  };

  return (
    <div className="p-6 max-w-xl mx-auto flex flex-col gap-6">
      <div className="flex items-center gap-2">
        <Plug size={20} className="text-primary" />
        <h1 className="text-xl font-bold">Integração Asaas</h1>
      </div>

      {loading ? (
        <Loader2 className="animate-spin" />
      ) : (
        <>
          <p className="text-sm text-muted-foreground">
            Status: <strong>{config?.configurado ? `Configurada (${config.ambiente === 'producao' ? 'produção' : 'sandbox'})` : 'Não configurada'}</strong>
          </p>

          <div className="flex flex-col gap-4">
            <div className="flex flex-col gap-1.5">
              <Label>Ambiente</Label>
              <Select value={ambiente} onValueChange={v => setAmbiente(v as AsaasAmbiente)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="sandbox">Sandbox (testes)</SelectItem>
                  <SelectItem value="producao">Produção</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="flex flex-col gap-1.5">
              <Label>Chave de API</Label>
              <Input
                type="password"
                autoComplete="off"
                placeholder={config?.configurado ? 'Informe para substituir a chave atual' : '$aact_...'}
                value={apiKey}
                onChange={e => setApiKey(e.target.value)}
              />
              <span className="text-xs text-muted-foreground">A chave é validada no Asaas ao salvar e não é exibida novamente.</span>
            </div>
            <button
              onClick={salvar}
              disabled={saving || !apiKey.trim()}
              className="self-end px-5 py-2 rounded-xl text-sm font-bold text-white disabled:opacity-50"
              style={{ background: 'linear-gradient(135deg, #47118F, #8E5FCF)' }}
            >
              {saving ? 'Validando...' : 'Salvar'}
            </button>
          </div>

          {config?.configurado && (
            <div className="rounded-xl border p-4 flex flex-col gap-2">
              <h2 className="font-semibold text-sm">Webhook (baixa automática)</h2>
              {config.webhookUrl ? (
                <>
                  <p className="text-xs text-muted-foreground break-all">{config.webhookUrl}</p>
                  <p className="text-sm">{config.webhookRegistrado ? 'Registrado no Asaas.' : 'Ainda não registrado.'}</p>
                  <button
                    onClick={registrarWebhook}
                    disabled={registrando}
                    className="self-start px-4 py-2 rounded-xl text-sm font-semibold border disabled:opacity-50"
                  >
                    {registrando ? 'Registrando...' : config.webhookRegistrado ? 'Registrar novamente' : 'Registrar webhook'}
                  </button>
                </>
              ) : (
                <p className="text-sm text-amber-600">
                  O backend não tem PUBLIC_API_URL configurada, então o webhook não pode ser registrado. Sem ele, os pagamentos não dão baixa automática.
                </p>
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
}
