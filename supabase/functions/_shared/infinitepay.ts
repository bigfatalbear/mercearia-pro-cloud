/**
 * BEARTEC COMERCIO PRO CLOUD — Edge Functions — integração InfinitePay
 * Assinatura do sistema: 2dfce9de-de4b-57ae-a291-a170c20195cd
 * Projeto Supabase: qjyhapffwdwagkpizlhc
 *
 * Ambiente: production (não existe sandbox na InfinitePay).
 * O webhook NÃO é cadastrado no painel: sua URL viaja no payload de cada
 * cobrança (campo `webhook_url`). Não existe assinatura/secret de webhook —
 * a validação é feita chamando `payment_check`.
 */

const DEFAULT_BASE_URL = 'https://api.checkout.infinitepay.io';
const REQUEST_TIMEOUT_MS = 20_000;

export interface CheckoutItem {
  /** Descrição exibida ao pagador. */
  description: string;
  /** Preço unitário em CENTAVOS. */
  price: number;
  quantity: number;
}

export interface CreatePaymentLinkInput {
  /** Handle da InfinitePay, sem o prefixo '$'. */
  handle: string;
  items: CheckoutItem[];
  orderNsu: string;
  redirectUrl: string;
  webhookUrl: string;
  /** API Key da conta do lojista; quando ausente, usa a chave da plataforma. */
  apiKey?: string;
}

export interface PaymentLink {
  url: string;
  slug: string | null;
  id: string | null;
  raw: unknown;
}

export interface PaymentCheckInput {
  handle: string;
  orderNsu: string;
  transactionNsu?: string;
  slug?: string;
  apiKey?: string;
}

export interface PaymentCheckResult {
  success: boolean;
  paid: boolean;
  /** Valor original da cobrança, em centavos. */
  amount: number;
  /** Valor efetivamente pago, em centavos. */
  paidAmount: number;
  installments: number;
  captureMethod: string;
  raw: unknown;
}

export class InfinitePayError extends Error {
  readonly status: number | null;

  constructor(message: string, status: number | null = null) {
    super(message);
    this.name = 'InfinitePayError';
    this.status = status;
  }
}

function baseUrl(): string {
  return (Deno.env.get('INFINITEPAY_BASE_URL') || DEFAULT_BASE_URL).replace(/\/+$/, '');
}

function apiToken(): string {
  const token = Deno.env.get('INFINITEPAY_API_TOKEN') || '';
  if (!token) {
    throw new InfinitePayError('INFINITEPAY_API_TOKEN não configurado nos Secrets do Supabase');
  }
  return token;
}

function record(value: unknown): Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

function pickString(obj: Record<string, unknown>, keys: string[]): string | null {
  for (const key of keys) {
    const value = obj[key];
    if (typeof value === 'string' && value.trim()) return value.trim();
    if (typeof value === 'number' && Number.isFinite(value)) return String(value);
  }
  return null;
}

function toNumber(value: unknown): number {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (typeof value === 'string' && value.trim() !== '') {
    const parsed = Number(value);
    if (Number.isFinite(parsed)) return parsed;
  }
  return 0;
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

async function postJson<T>(
  path: string,
  body: Record<string, unknown>,
  apiKeyOverride?: string,
): Promise<T> {
  const key = apiKeyOverride?.trim() || apiToken();
  let response: Response;
  try {
    response = await fetch(`${baseUrl()}${path}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
        'X-Api-Key': key,
      },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
  } catch (error) {
    throw new InfinitePayError(`Falha de rede ao chamar InfinitePay: ${errorMessage(error)}`);
  }

  const text = await response.text();
  let parsed: unknown = null;
  if (text.trim()) {
    try {
      parsed = JSON.parse(text);
    } catch {
      parsed = null;
    }
  }

  if (!response.ok) {
    const obj = record(parsed);
    const detail = pickString(obj, ['message', 'error', 'detail']) || text.slice(0, 300);
    throw new InfinitePayError(
      `InfinitePay respondeu ${response.status}: ${detail || 'sem detalhes'}`,
      response.status,
    );
  }

  const obj = record(parsed);
  if (obj.success === false) {
    const detail = pickString(obj, ['message', 'error', 'detail']) || 'falha na operação';
    throw new InfinitePayError(`InfinitePay retornou success=false: ${detail}`);
  }

  return parsed as T;
}

/**
 * Cria um link de pagamento (cobrança) na InfinitePay.
 * Preços devem ser enviados em centavos.
 */
export async function createPaymentLink(input: CreatePaymentLinkInput): Promise<PaymentLink> {
  const handle = input.handle.trim().replace(/^\$/, '');
  if (!handle) throw new InfinitePayError('Handle da InfinitePay não informado');
  if (!Array.isArray(input.items) || input.items.length === 0) {
    throw new InfinitePayError('A cobrança precisa de pelo menos um item');
  }
  if (!input.orderNsu?.trim()) throw new InfinitePayError('order_nsu não informado');

  const items = input.items.map((item) => {
    const price = toNumber(item.price);
    const quantity = toNumber(item.quantity);
    if (price <= 0 || quantity <= 0) {
      throw new InfinitePayError('Itens da cobrança exigem price e quantity maiores que zero');
    }
    return {
      description: String(item.description || 'Item').slice(0, 200),
      price: Math.round(price),
      quantity: Math.round(quantity),
    };
  });

  const raw = await postJson<unknown>('/links', {
    handle,
    items,
    order_nsu: input.orderNsu.trim(),
    redirect_url: input.redirectUrl,
    webhook_url: input.webhookUrl,
  }, input.apiKey);

  const obj = record(raw);
  const url =
    pickString(obj, ['url', 'checkout_url', 'payment_url', 'link', 'short_url']) ??
    (typeof raw === 'string' && raw.trim() ? raw.trim() : null);

  if (!url) {
    throw new InfinitePayError('A InfinitePay não retornou a URL do link de pagamento');
  }

  return {
    url,
    slug: pickString(obj, ['slug', 'invoice_slug']),
    id: pickString(obj, ['id', 'link_id']),
    raw,
  };
}

/**
 * Confere o status real de um pagamento diretamente na InfinitePay.
 * É a única forma confiável de validar o webhook (não há secret de assinatura).
 */
export async function paymentCheck(input: PaymentCheckInput): Promise<PaymentCheckResult> {
  const handle = input.handle.trim().replace(/^\$/, '');
  if (!handle) throw new InfinitePayError('Handle da InfinitePay não informado');
  if (!input.orderNsu?.trim()) throw new InfinitePayError('order_nsu não informado');

  const body: Record<string, string> = {
    handle,
    order_nsu: input.orderNsu.trim(),
  };
  if (input.transactionNsu?.trim()) body.transaction_nsu = input.transactionNsu.trim();
  if (input.slug?.trim()) body.slug = input.slug.trim();

  const raw = await postJson<unknown>('/payment_check', body, input.apiKey);
  const outer = record(raw);
  const data = record(outer.data);
  const result = Object.keys(data).length > 0 ? data : outer;

  const paidFlag = result.paid;
  const paid =
    paidFlag === true ||
    paidFlag === 'true' ||
    (typeof paidFlag === 'number' && paidFlag === 1) ||
    (typeof result.status === 'string' && result.status.toLowerCase() === 'paid');

  return {
    success: result.success !== false,
    paid,
    amount: toNumber(result.amount),
    paidAmount: toNumber(result.paid_amount),
    installments: toNumber(result.installments),
    captureMethod: typeof result.capture_method === 'string' ? result.capture_method : '',
    raw,
  };
}
