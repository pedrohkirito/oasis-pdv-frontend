/**
 * Cliente HTTP do backend. A origem vem de VITE_API_URL, sem barra no final.
 */

import { aliasResponse, remapQuery } from './compat-dados';

function backendUrl() {
  const raw = import.meta.env.VITE_API_URL;
  if (!raw) throw new Error("Defina VITE_API_URL com a URL do backend.");
  return String(raw).replace(/\/$/, "");
}

const EMPRESA_KEY = 'lafiore-empresa-ativa';

export type AuthChangeEvent = "INITIAL_SESSION" | "SIGNED_IN" | "SIGNED_OUT" | "TOKEN_REFRESHED" | "USER_UPDATED";

type Listener = (event: AuthChangeEvent, session: Session | null) => void;

export interface User {
  id: string;
  email: string;
  aud: string;
  created_at: string;
  user_metadata: { name?: string | null; avatar_url?: string | null };
  app_metadata: { company_id?: string | null; empresa_role?: string | null };
}

export interface Session {
  access_token: string;
  user: User;
}

interface EmpresaSessao {
  id: string;
  name: string;
  role: string;
  logoUrl?: string | null;
  active?: boolean;
}

export type EmpresaLista = {
  id: string;
  name: string;
  logo_url: string | null;
  active: boolean;
};

function mapEmpresaApi(empresa: {
  id?: string;
  name?: string;
  nome?: string;
  logoUrl?: string | null;
  logo_url?: string | null;
  active?: boolean;
  ativo?: boolean;
  role?: string;
}): EmpresaLista | null {
  const id = empresa.id;
  const name = empresa.name ?? empresa.nome;
  if (!id || !name) return null;
  return {
    id,
    name,
    logo_url: empresa.logoUrl ?? empresa.logo_url ?? null,
    active: empresa.active ?? empresa.ativo ?? true,
  };
}

let cachedUser: {
  id: string;
  name: string;
  email: string;
  avatarUrl?: string | null;
  createdAt?: string;
  empresas: EmpresaSessao[];
} | null = null;

const listeners = new Set<Listener>();

function empresaAtivaId() {
  const saved = localStorage.getItem(EMPRESA_KEY);
  if (!saved) return null;
  if (cachedUser && !cachedUser.empresas.some((empresa) => empresa.id === saved)) {
    localStorage.removeItem(EMPRESA_KEY);
    return null;
  }
  return saved;
}

function buildSession(): Session | null {
  if (!cachedUser) return null;
  const companyId = empresaAtivaId();
  const vinculo = cachedUser.empresas.find((e) => e.id === companyId);
  return {
    access_token: 'cookie',
    user: {
      id: cachedUser.id,
      email: cachedUser.email,
      aud: 'authenticated',
      created_at: cachedUser.createdAt ?? new Date().toISOString(),
      user_metadata: {
        name: cachedUser.name,
        avatar_url: cachedUser.avatarUrl ?? null,
      },
      app_metadata: {
        company_id: companyId,
        empresa_role: vinculo?.role ?? null,
      },
    },
  };
}

function emit(event: AuthChangeEvent) {
  const session = buildSession();
  for (const listener of listeners) listener(event, session);
}

export function syncEmpresaNaSessao(companyId: string) {
  localStorage.setItem(EMPRESA_KEY, companyId);
  emit('TOKEN_REFRESHED');
}

export const MAX_UPLOAD_BYTES = 8 * 1024 * 1024;
const MSG_ARQUIVO_GRANDE = 'Arquivo muito grande. Envie uma imagem de até 8 MB.';
const MSG_FORMATO_IMAGEM = 'Envie uma imagem estática em PNG, JPEG ou WebP.';

/** Reconhece PNG, JPEG e WebP pela assinatura dos primeiros bytes. */
export function detectarImagem(b: Uint8Array): { mime: string; ext: string } | null {
  const ini = (...sig: number[]) => sig.every((v, i) => b[i] === v);
  const ascii = (de: number, ate: number) => String.fromCharCode(...b.subarray(de, ate));
  if (ini(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a)) {
    // APNG: chunk acTL antes do primeiro IDAT. Mesmo critério do backend (só imagem estática).
    for (let i = 8; i + 8 <= b.length; ) {
      const tam = ((b[i] << 24) | (b[i + 1] << 16) | (b[i + 2] << 8) | b[i + 3]) >>> 0;
      const tipo = ascii(i + 4, i + 8);
      if (tipo === 'acTL') return null;
      if (tipo === 'IDAT' || tipo === 'IEND') break;
      i += 12 + tam;
    }
    return { mime: 'image/png', ext: 'png' };
  }
  if (ini(0xff, 0xd8, 0xff)) return { mime: 'image/jpeg', ext: 'jpg' };
  if (b.length >= 12 && ascii(0, 4) === 'RIFF' && ascii(8, 12) === 'WEBP') {
    // WebP animado: cabeçalho VP8X com o bit de animação (0x02).
    if (ascii(12, 16) === 'VP8X' && (b[20] & 0x02)) return null;
    return { mime: 'image/webp', ext: 'webp' };
  }
  return null;
}

async function request(path: string, init?: RequestInit) {
  const headers = new Headers(init?.headers);
  if (!headers.has('Content-Type') && init?.body && !(init.body instanceof FormData)) {
    headers.set('Content-Type', 'application/json');
  }
  const companyId = empresaAtivaId();
  if (companyId) headers.set('X-Company-Id', companyId);
  const response = await fetch(`${backendUrl()}${path}`, {
    ...init,
    headers,
    credentials: 'include',
  });
  const text = await response.text();
  let body = null;
  if (text) {
    try { body = JSON.parse(text); } catch { body = null; } // ex.: 413 de proxy com corpo não-JSON
  }
  if (response.status === 413 && !body?.error) body = { error: { code: 'ARQUIVO_GRANDE', message: MSG_ARQUIVO_GRANDE } };
  if (!response.ok) body = sanitizarErro(response.status, body);
  return { ok: response.ok, status: response.status, body };
}

const MSG_ERRO_SERVIDOR = 'Não foi possível concluir a operação. Tente novamente em instantes.';

/** Texto seguro para a interface: a mensagem do erro só aparece se não tiver cara de detalhe interno. */
export function mensagemParaUsuario(erro: unknown, padrao: string): string {
  const msg = erro instanceof Error ? erro.message : (erro as { message?: unknown } | null)?.message;
  return typeof msg === 'string' && msg.trim() && !pareceTecnica(msg) ? msg : padrao;
}

/** Mensagem que parece detalhe interno (stack, SQL, JSON, rede) em vez de texto para o usuário. */
function pareceTecnica(msg: string) {
  return (
    msg.length > 300 ||
    /\n\s*at\s|\bat\s+\S+\s+\(|Error:|Exception|stack|prisma|SELECT\s|INSERT\s|UPDATE\s|DELETE\s|ECONN|ETIMEDOUT|ENOTFOUND|https?:\/\/|[{}[\]]/i.test(msg)
  );
}

/**
 * Toda resposta de erro passa por aqui antes de chegar à interface: 5xx ou mensagem com
 * cara de detalhe interno vira texto genérico; o código (`code`) é mantido para a lógica.
 */
function sanitizarErro(status: number, body: any) {
  const bruto = body?.error?.message ?? body?.message ?? (typeof body?.error === 'string' ? body.error : undefined);
  const code = body?.error?.code;
  const message = status >= 500 || typeof bruto !== 'string' || pareceTecnica(bruto) ? MSG_ERRO_SERVIDOR : bruto;
  // Só campos conhecidos e inofensivos seguem adiante; stack, details etc. do corpo original são descartados.
  const seguro: { success?: boolean; message: string; error: { code?: string; message: string; retryAfter?: number } } = {
    message,
    error: { code: typeof code === 'string' ? code.slice(0, 60) : undefined, message },
  };
  if (typeof body?.success === 'boolean') seguro.success = body.success;
  const espera = body?.error?.retryAfter;
  if (status === 429 && typeof espera === 'number' && espera > 0) seguro.error.retryAfter = Math.ceil(espera);
  return seguro;
}

/**
 * Chamada direta a uma rota do backend (fora de /dados e /rpc).
 * Lança Error com a `message` do backend ({ error: { code, message } }).
 */
export async function apiFetch<T>(path: string, init?: RequestInit): Promise<T> {
  const { ok, status, body } = await request(path, init);
  if (!ok) {
    const err = new Error(body?.error?.message ?? 'Erro ao comunicar com o servidor') as Error & { status?: number; code?: string };
    err.status = status;
    err.code = body?.error?.code;
    throw err;
  }
  return body as T;
}

async function carregarSessao() {
  const { ok, body } = await request('/auth/session');
  if (!ok || !body?.usuario) {
    cachedUser = null;
    return null;
  }
  cachedUser = {
    id: body.usuario.id,
    name: body.usuario.name,
    email: body.usuario.email,
    avatarUrl: body.usuario.avatarUrl ?? null,
    createdAt: body.usuario.createdAt,
    empresas: (body.empresas ?? []).map((e: { id: string; role: string; name?: string; nome?: string; logoUrl?: string | null; active?: boolean }) => ({
      id: e.id,
      name: e.name ?? e.nome ?? '',
      role: e.role,
      logoUrl: e.logoUrl,
      active: e.active,
    })),
  };
  empresaAtivaId();
  return buildSession();
}

class Query {
  table: string;
  action: string | null = null;
  selectClause = '*';
  filters: { op: string; column: string; value: unknown }[] = [];
  nots: { op: string; column: string; value: unknown }[] = [];
  orders: { column: string; ascending: boolean }[] = [];
  limitN: number | null = null;
  rangePair: [number, number] | null = null;
  singleRow = false;
  maybeSingleRow = false;
  countMode: string | null = null;
  head = false;
  returning = false;
  values: unknown = null;
  onConflict: string | null = null;
  executed: Promise<{ data: unknown; error: { message: string; code?: string } | null; count?: number | null }> | null = null;

  constructor(table: string) {
    this.table = table;
  }

  select(columns = '*', options?: { count?: string; head?: boolean }) {
    this.selectClause = columns;
    this.returning = true;
    if (!this.action) this.action = 'select';
    if (options?.count) this.countMode = options.count;
    if (options?.head) this.head = true;
    return this;
  }

  insert(values: unknown) {
    this.action = 'insert';
    this.values = values;
    return this;
  }

  update(values: unknown) {
    this.action = 'update';
    this.values = values;
    return this;
  }

  delete() {
    this.action = 'delete';
    return this;
  }

  upsert(values: unknown, options?: { onConflict?: string }) {
    this.action = 'upsert';
    this.values = values;
    this.onConflict = options?.onConflict ?? null;
    return this;
  }

  eq(column: string, value: unknown) {
    this.filters.push({ op: 'eq', column, value });
    return this;
  }
  neq(column: string, value: unknown) {
    this.filters.push({ op: 'neq', column, value });
    return this;
  }
  gt(column: string, value: unknown) {
    this.filters.push({ op: 'gt', column, value });
    return this;
  }
  gte(column: string, value: unknown) {
    this.filters.push({ op: 'gte', column, value });
    return this;
  }
  lt(column: string, value: unknown) {
    this.filters.push({ op: 'lt', column, value });
    return this;
  }
  lte(column: string, value: unknown) {
    this.filters.push({ op: 'lte', column, value });
    return this;
  }
  like(column: string, value: unknown) {
    this.filters.push({ op: 'like', column, value });
    return this;
  }
  ilike(column: string, value: unknown) {
    this.filters.push({ op: 'ilike', column, value });
    return this;
  }
  is(column: string, value: unknown) {
    this.filters.push({ op: 'is', column, value });
    return this;
  }
  in(column: string, value: unknown) {
    this.filters.push({ op: 'in', column, value });
    return this;
  }
  not(column: string, op: string, value: unknown) {
    this.nots.push({ op, column, value });
    return this;
  }
  order(column: string, options?: { ascending?: boolean }) {
    this.orders.push({ column, ascending: options?.ascending !== false });
    return this;
  }
  limit(n: number) {
    this.limitN = n;
    return this;
  }
  range(from: number, to: number) {
    this.rangePair = [from, to];
    return this;
  }
  single() {
    this.singleRow = true;
    return this;
  }
  maybeSingle() {
    this.maybeSingleRow = true;
    return this;
  }

  then<TResult1 = { data: unknown; error: { message: string } | null; count?: number | null }, TResult2 = never>(
    onfulfilled?: ((value: { data: unknown; error: { message: string; code?: string } | null; count?: number | null }) => TResult1 | PromiseLike<TResult1>) | null,
    onrejected?: ((reason: unknown) => TResult2 | PromiseLike<TResult2>) | null,
  ): Promise<TResult1 | TResult2> {
    if (!this.executed) this.executed = this.run();
    return this.executed.then(onfulfilled, onrejected);
  }

  private async run() {
    try {
      const payload = remapQuery({
        table: this.table,
        select: this.selectClause,
        filters: this.filters,
        nots: this.nots,
        order: this.orders,
        values: this.values,
      });
      const { ok, body } = await request('/data', {
        method: 'POST',
        body: JSON.stringify({
          table: payload.table,
          action: this.action ?? 'select',
          select: payload.select,
          filters: payload.filters,
          nots: payload.nots,
          order: payload.order,
          limit: this.limitN,
          range: this.rangePair,
          single: this.singleRow,
          maybeSingle: this.maybeSingleRow,
          count: this.countMode,
          head: this.head,
          returning: this.returning,
          values: payload.values,
          onConflict: this.onConflict,
        }),
      });
      if (!ok) {
        const message = body?.error?.message ?? body?.message ?? 'Erro ao consultar dados';
        return { data: null, error: { message, code: body?.error?.code }, count: null };
      }
      return {
        data: aliasResponse(body?.data ?? null, this.table),
        error: body?.error ?? null,
        count: body?.count ?? null,
      };
    } catch (error) {
      const message = 'Falha de conexão com o servidor.';
      return { data: null, error: { message }, count: null };
    }
  }
}

async function invoke(name: string, options?: { body?: unknown; method?: string }) {
  try {
    const { ok, body } = await request(`/functions/${name}`, {
      method: options?.method ?? 'POST',
      body: JSON.stringify(options?.body ?? {}),
    });
    if (!ok) {
      return {
        data: body,
        error: { message: body?.error?.message ?? body?.message ?? body?.error ?? 'Erro na função' },
      };
    }
    return { data: body, error: null };
  } catch (error) {
    return { data: null, error: { message: 'Falha de conexão com o servidor.' } };
  }
}

export const api = {
  sessionCompanies(): EmpresaLista[] {
    return (cachedUser?.empresas ?? [])
      .map((empresa) => mapEmpresaApi(empresa))
      .filter((empresa): empresa is EmpresaLista => empresa != null && empresa.active !== false);
  },
  async companies() {
    const { ok, body } = await request('/companies');
    if (!ok) {
      return {
        data: api.sessionCompanies(),
        error: { message: body?.error?.message ?? 'Erro ao listar empresas' },
      };
    }
    const empresas = (body?.empresas ?? [])
      .map((empresa: Parameters<typeof mapEmpresaApi>[0]) => mapEmpresaApi(empresa))
      .filter((empresa): empresa is EmpresaLista => empresa != null);
    if (empresas.length === 0) {
      return { data: api.sessionCompanies(), error: null };
    }
    return { data: empresas, error: null };
  },
  from(table: string) {
    return new Query(table);
  },
  rpc(name: string, args?: Record<string, unknown>) {
    return request(`/rpc/${name}`, { method: 'POST', body: JSON.stringify(args ?? {}) }).then(({ ok, body }) => {
      if (!ok) {
        return { data: null, error: { message: body?.error?.message ?? body?.error ?? 'Erro ao executar operação' } };
      }
      if (body?.error) return { data: null, error: { message: String(body.error) } };
      return { data: body?.data ?? null, error: null };
    });
  },
  functions: {
    invoke(name: string, options?: { body?: unknown; method?: string }) {
      return invoke(name, options);
    },
  },
  channel(_name: string) {
    const handle = {
      on() {
        return handle;
      },
      subscribe() {
        return handle;
      },
    };
    return handle;
  },
  removeChannel() {
    return Promise.resolve('ok');
  },
  storage: {
    from(bucket: string) {
      return {
        async upload(path: string, file: Blob, _options?: { upsert?: boolean }) {
          // Mesmo limite do backend: evita gastar o upload de um arquivo que será recusado.
          if (file.size > MAX_UPLOAD_BYTES) return { data: null, error: { message: MSG_ARQUIVO_GRANDE } };
          const buffer = await file.arrayBuffer();
          const bytes = new Uint8Array(buffer);
          // O tipo vem do conteúdo, não do nome nem do MIME declarado: SVG/HTML nunca sobem.
          const imagem = detectarImagem(bytes);
          if (!imagem) return { data: null, error: { message: MSG_FORMATO_IMAGEM } };
          path = path.replace(/\.[^./]*$/, '') + `.${imagem.ext}`;
          let binary = '';
          for (let i = 0; i < bytes.length; i += 1) binary += String.fromCharCode(bytes[i] ?? 0);
          const { ok, body } = await request(`/storage/${bucket}`, {
            method: 'POST',
            body: JSON.stringify({
              path,
              contentType: imagem.mime,
              data: btoa(binary),
            }),
          });
          if (!ok) return { data: null, error: { message: body?.error?.message ?? 'Falha no upload' } };
          return { data: { path }, error: null };
        },
        getPublicUrl(path: string) {
          return { data: { publicUrl: `${backendUrl()}/files/${bucket}/${path}` } };
        },
      };
    },
  },
  auth: {
    async getSession() {
      try {
        const session = cachedUser ? buildSession() : await carregarSessao();
        return { data: { session }, error: null };
      } catch (error) {
        return { data: { session: null }, error };
      }
    },
    async getUser() {
      const session = cachedUser ? buildSession() : await carregarSessao();
      return { data: { user: session?.user ?? null }, error: null };
    },
    onAuthStateChange(callback: Listener) {
      listeners.add(callback);
      return { data: { subscription: { unsubscribe: () => listeners.delete(callback) } } };
    },
    async signInWithPassword({ email, password }: { email: string; password: string }) {
      const { ok, body } = await request('/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password }),
      });
      if (!ok) {
        return {
          data: null,
          error: { message: body?.error?.message ?? 'E-mail ou senha inválidos.', retryAfter: body?.error?.retryAfter as number | undefined },
        };
      }
      await carregarSessao();
      emit('SIGNED_IN');
      return { data: { user: buildSession()?.user ?? null }, error: null };
    },
    async signUp({ email, password, options }: { email: string; password: string; options?: { data?: { name?: string }; emailRedirectTo?: string } }) {
      const { ok, body } = await request('/auth/register', {
        method: 'POST',
        body: JSON.stringify({ email, password, name: options?.data?.name }),
      });
      if (!ok) return { data: null, error: { message: body?.error?.message ?? 'Não foi possível cadastrar.' } };
      await carregarSessao();
      emit('SIGNED_IN');
      return { data: { user: buildSession()?.user ?? null }, error: null };
    },
    async signOut() {
      await request('/auth/logout', { method: 'POST', body: '{}' });
      cachedUser = null;
      localStorage.removeItem(EMPRESA_KEY);
      emit('SIGNED_OUT');
      return { error: null };
    },
    async updateUser(payload: { password?: string; currentPassword?: string; data?: Record<string, unknown> }) {
      const { ok, body } = await request('/auth/profile', {
        method: 'PATCH',
        body: JSON.stringify(payload),
      });
      if (!ok) return { data: null, error: { message: body?.error?.message ?? 'Não foi possível atualizar o perfil.' } };
      await carregarSessao();
      emit('USER_UPDATED');
      return { data: { user: buildSession()?.user ?? null }, error: null };
    },
    async resetPasswordForEmail() {
      return {
        data: null,
        error: { message: 'A recuperação de senha por e-mail ainda não está configurada. Peça a um administrador.' },
      };
    },
  },
};
