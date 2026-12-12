import { useEffect, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Switch } from '@/components/ui/switch';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Button } from '@/components/ui/button';
import { useToast } from '@/hooks/use-toast';
import { api } from '@/lib/api';
import { handleApiError } from '@/utils/errorHandler';
import { estados, formatCEP, formatCPF, formatPhone, validateCPF } from '@/lib/clienteFormat';
import type { ClienteDetalhe } from '@/lib/clientes';

interface Props {
  cliente: ClienteDetalhe | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSaved: () => void;
}

type Form = {
  nome: string;
  cpf: string;
  telefone: string;
  telefoneAdicional: string;
  email: string;
  dataNascimento: string;
  cep: string;
  endereco: string;
  complemento: string;
  bairro: string;
  cidade: string;
  estado: string;
  observacoes: string;
  ativo: boolean;
};

const doCliente = (c: ClienteDetalhe): Form => ({
  nome: c.nome,
  cpf: c.cpfCnpj ?? '',
  telefone: c.telefone ?? '',
  telefoneAdicional: c.telefoneAdicional ?? '',
  email: c.email ?? '',
  dataNascimento: c.dataNascimento ?? '',
  cep: c.cep ?? '',
  endereco: c.endereco ?? '',
  complemento: c.complemento ?? '',
  bairro: c.bairro ?? '',
  cidade: c.cidade ?? '',
  estado: c.estado ?? '',
  observacoes: c.observacoes ?? '',
  ativo: c.ativo,
});

export function ClienteEditarDialog({ cliente, open, onOpenChange, onSaved }: Props) {
  const { toast } = useToast();
  const [form, setForm] = useState<Form | null>(null);
  const [saving, setSaving] = useState(false);
  const [buscandoCep, setBuscandoCep] = useState(false);

  useEffect(() => {
    if (open && cliente) setForm(doCliente(cliente));
  }, [open, cliente]);

  const set = <K extends keyof Form>(campo: K, valor: Form[K]) => setForm(f => (f ? { ...f, [campo]: valor } : f));

  const buscarCep = async (cep: string) => {
    const limpo = cep.replace(/\D/g, '');
    if (limpo.length !== 8) return;
    setBuscandoCep(true);
    try {
      const resp = await fetch(`https://viacep.com.br/ws/${limpo}/json/`);
      const data = await resp.json();
      if (data.erro) {
        toast({ title: 'CEP não encontrado', description: 'Verifique o CEP informado', variant: 'destructive' });
        return;
      }
      setForm(f => f ? { ...f, endereco: data.logradouro || '', bairro: data.bairro || '', cidade: data.localidade || '', estado: data.uf || '' } : f);
    } catch {
      toast({ title: 'Erro ao buscar CEP', description: 'Não foi possível consultar o CEP', variant: 'destructive' });
    } finally {
      setBuscandoCep(false);
    }
  };

  const salvar = async () => {
    if (!cliente || !form) return;
    if (!form.nome.trim()) {
      toast({ title: 'Erro', description: 'O nome do cliente é obrigatório', variant: 'destructive' });
      return;
    }
    if (form.cpf && form.cpf.replace(/\D/g, '').length === 11 && !validateCPF(form.cpf)) {
      toast({ title: 'CPF inválido', description: 'O CPF informado não é válido. Verifique os dígitos.', variant: 'destructive' });
      return;
    }
    setSaving(true);
    const { error } = await api.from('customer').update({
      name: form.nome.trim(),
      tax_id: form.cpf || null,
      phone: form.telefone || null,
      additional_phone: form.telefoneAdicional || null,
      email: form.email || null,
      birth_date: form.dataNascimento || null,
      postal_code: form.cep || null,
      street: form.endereco || null,
      complement: form.complemento || null,
      district: form.bairro || null,
      city: form.cidade || null,
      state: form.estado || null,
      notes: form.observacoes || null,
      active: form.ativo,
    }).eq('id', cliente.id);
    setSaving(false);
    if (error) {
      handleApiError(error, 'Erro ao atualizar cliente');
      return;
    }
    toast({ title: 'Cliente atualizado' });
    onOpenChange(false);
    onSaved();
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[600px] max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Editar cliente</DialogTitle>
        </DialogHeader>
        {form && (
          <div className="grid gap-4 py-2">
            <div className="flex items-center justify-between rounded-xl border p-3">
              <div>
                <Label htmlFor="cliente_ativo">Cliente ativo</Label>
                <p className="text-xs text-muted-foreground">Clientes inativos continuam com o histórico.</p>
              </div>
              <Switch id="cliente_ativo" checked={form.ativo} onCheckedChange={v => set('ativo', v)} />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="cliente_nome">Nome *</Label>
              <Input id="cliente_nome" value={form.nome} onChange={e => set('nome', e.target.value)} />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="grid gap-2">
                <Label htmlFor="cliente_cpf">CPF</Label>
                <Input id="cliente_cpf" value={form.cpf} placeholder="000.000.000-00" onChange={e => set('cpf', formatCPF(e.target.value))} />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="cliente_nascimento">Data de nascimento</Label>
                <Input id="cliente_nascimento" type="date" value={form.dataNascimento} onChange={e => set('dataNascimento', e.target.value)} />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="cliente_telefone">Telefone</Label>
                <Input id="cliente_telefone" value={form.telefone} placeholder="(00) 00000-0000" onChange={e => set('telefone', formatPhone(e.target.value))} />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="cliente_telefone2">Telefone adicional</Label>
                <Input id="cliente_telefone2" value={form.telefoneAdicional} placeholder="(00) 00000-0000" onChange={e => set('telefoneAdicional', formatPhone(e.target.value))} />
              </div>
            </div>
            <div className="grid gap-2">
              <Label htmlFor="cliente_email">E-mail</Label>
              <Input id="cliente_email" type="email" value={form.email} onChange={e => set('email', e.target.value)} />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="grid gap-2">
                <Label htmlFor="cliente_cep">CEP</Label>
                <div className="relative">
                  <Input
                    id="cliente_cep"
                    value={form.cep}
                    placeholder="00000-000"
                    onChange={e => {
                      const cep = formatCEP(e.target.value);
                      set('cep', cep);
                      if (cep.replace(/\D/g, '').length === 8) buscarCep(cep);
                    }}
                  />
                  {buscandoCep && <Loader2 className="h-4 w-4 animate-spin absolute right-3 top-3 text-muted-foreground" />}
                </div>
              </div>
              <div className="grid gap-2 sm:col-span-2">
                <Label htmlFor="cliente_endereco">Endereço</Label>
                <Input id="cliente_endereco" value={form.endereco} onChange={e => set('endereco', e.target.value)} />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="cliente_complemento">Complemento</Label>
                <Input id="cliente_complemento" value={form.complemento} onChange={e => set('complemento', e.target.value)} />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="cliente_bairro">Bairro</Label>
                <Input id="cliente_bairro" value={form.bairro} onChange={e => set('bairro', e.target.value)} />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="cliente_cidade">Cidade</Label>
                <Input id="cliente_cidade" value={form.cidade} onChange={e => set('cidade', e.target.value)} />
              </div>
              <div className="grid gap-2">
                <Label>Estado</Label>
                <Select value={form.estado} onValueChange={v => set('estado', v)}>
                  <SelectTrigger><SelectValue placeholder="UF" /></SelectTrigger>
                  <SelectContent>
                    {estados.map(uf => <SelectItem key={uf} value={uf}>{uf}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="grid gap-2">
              <Label htmlFor="cliente_obs">Observações</Label>
              <Textarea id="cliente_obs" value={form.observacoes} onChange={e => set('observacoes', e.target.value)} />
            </div>
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => onOpenChange(false)}>Cancelar</Button>
              <Button onClick={salvar} disabled={saving}>{saving ? 'Salvando...' : 'Salvar'}</Button>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
