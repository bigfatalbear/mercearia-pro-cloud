/**
 * BEARTEC COMERCIO PRO CLOUD — Edge Function: create-checkout
 * Assinatura do sistema: 2dfce9de-de4b-57ae-a291-a170c20195cd
 * Projeto Supabase: qjyhapffwdwagkpizlhc
 *
 * Cria cobranças InfinitePay para renovação de licença ou para pedidos da loja.
 */

import { corsNoContent, corsResponse } from '../_shared/cors.ts';
import { createPaymentLink, type CheckoutItem } from '../_shared/infinitepay.ts';
import { getAdminClient, getSupabaseUrl } from '../_shared/supabase.ts';

const DEFAULT_ORIGIN = 'https://bigfatalbear.github.io/mercearia-pro-cloud/';
const LICENSE_MONTHLY_CENTS = 3900;
const LICENSE_ANNUAL_CENTS = 39000;
const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

interface CheckoutRequestBody {
  action?: string;
  merchantId?: string;
  plan?: string;
  orderNsu?: string;
  origin?: string;
}

function normalizeOrigin(raw: string): string {
  const value = (raw || '').trim();
  const fallback = DEFAULT_ORIGIN.replace(/\/+$/, '');
  if (!value || !/^https?:\/\//i.test(value)) return fallback;
  return value.replace(/\/+$/, '');
}

/** Handle da plataforma: usa o handle configurado ou deriva do InfiniteTag (sem '$'). */
function platformHandle(): string {
  const configured = (Deno.env.get('PLATFORM_INFINITEPAY_HANDLE') || '').trim();
  if (configured) return configured.replace(/^\$/, '');
  const tag = (Deno.env.get('PLATFORM_INFINITETAG') || '$fabiosilvaanjos').trim();
  return tag.replace(/^\$/, '');
}

function webhookUrl(): string {
  return `${getSupabaseUrl()}/functions/v1/infinitepay-webhook`;
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

async function readBody(req: Request): Promise<CheckoutRequestBody> {
  const text = await req.text();
  if (!text.trim()) return {};
  try {
    const parsed = JSON.parse(text);
    if (parsed === null || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
    return parsed as CheckoutRequestBody;
  } catch {
    throw new Error('Corpo da requisição não é um JSON válido');
  }
}

async function handleLicense(
  supabase: ReturnType<typeof getAdminClient>,
  body: CheckoutRequestBody,
  origin: string,
): Promise<Response> {
  const merchantId = (body.merchantId || '').trim();
  if (!UUID_REGEX.test(merchantId)) {
    return corsResponse({ success: false, message: 'merchantId inválido' }, 400);
  }

  const plan = body.plan === 'annual' ? 'annual' : body.plan === 'monthly' ? 'monthly' : null;
  if (!plan) {
    return corsResponse({ success: false, message: "plan deve ser 'monthly' ou 'annual'" }, 400);
  }

  const { data: merchant, error: merchantError } = await supabase
    .from('merchants')
    .select('id, store_name, whatsapp, infinite_tag')
    .eq('id', merchantId)
    .maybeSingle();

  if (merchantError) throw merchantError;
  if (!merchant) {
    return corsResponse({ success: false, message: 'Lojista não encontrado' }, 404);
  }

  const amountCents = plan === 'annual' ? LICENSE_ANNUAL_CENTS : LICENSE_MONTHLY_CENTS;
  const description = plan === 'annual'
    ? 'Licença anual da plataforma BEARTEC COMERCIO PRO CLOUD'
    : 'Licença mensal da plataforma BEARTEC COMERCIO PRO CLOUD';
  const orderNsu = `LIC-${merchantId}-${Date.now()}`;

  const { error: insertError } = await supabase.from('license_payments').insert({
    merchant_id: merchantId,
    plan,
    amount_cents: amountCents,
    order_nsu: orderNsu,
    status: 'pending',
  });
  if (insertError) throw insertError;

  const items: CheckoutItem[] = [{ description, price: amountCents, quantity: 1 }];
  const link = await createPaymentLink({
    handle: platformHandle(),
    items,
    orderNsu,
    redirectUrl: `${origin}/#/renovar?order_nsu=${encodeURIComponent(orderNsu)}`,
    webhookUrl: webhookUrl(),
  });

  console.log(`[create-checkout] licença criada: ${orderNsu} para ${merchant.store_name}`);
  return corsResponse({ url: link.url, order_nsu: orderNsu });
}

async function handleOrder(
  supabase: ReturnType<typeof getAdminClient>,
  body: CheckoutRequestBody,
  origin: string,
): Promise<Response> {
  const orderNsu = (body.orderNsu || '').trim();
  if (!orderNsu) {
    return corsResponse({ success: false, message: 'orderNsu é obrigatório' }, 400);
  }

  const { data: order, error: orderError } = await supabase
    .from('orders')
    .select('id, merchant_id, order_nsu, total_cents, status')
    .eq('order_nsu', orderNsu)
    .maybeSingle();

  if (orderError) throw orderError;
  if (!order) {
    return corsResponse({ success: false, message: 'Pedido não encontrado' }, 404);
  }

  const merchantId = (body.merchantId || '').trim();
  if (merchantId && merchantId !== order.merchant_id) {
    return corsResponse({ success: false, message: 'Pedido não pertence a este lojista' }, 403);
  }

  const { data: orderItems, error: itemsError } = await supabase
    .from('order_items')
    .select('name, unit_price_cents, quantity')
    .eq('order_id', order.id);

  if (itemsError) throw itemsError;
  if (!orderItems || orderItems.length === 0) {
    return corsResponse({ success: false, message: 'Pedido sem itens para cobrar' }, 400);
  }

  const { data: merchant, error: merchantError } = await supabase
    .from('merchants')
    .select('id, infinite_tag, infinite_api_key')
    .eq('id', order.merchant_id)
    .maybeSingle();

  if (merchantError) throw merchantError;
  const handle = (merchant?.infinite_tag || '').trim().replace(/^\$/, '');
  if (!handle) {
    return corsResponse(
      { success: false, message: 'Lojista sem InfiniteTag configurado para receber' },
      400,
    );
  }

  const items: CheckoutItem[] = orderItems.map((item) => ({
    description: String(item.name || 'Item'),
    price: Number(item.unit_price_cents) || 0,
    quantity: Number(item.quantity) || 0,
  }));

  const merchantApiKey = (merchant?.infinite_api_key || '').trim();
  const link = await createPaymentLink({
    handle,
    items,
    orderNsu: order.order_nsu,
    redirectUrl: `${origin}/#/pedido/${encodeURIComponent(order.order_nsu)}`,
    webhookUrl: webhookUrl(),
    apiKey: merchantApiKey || undefined,
  });

  const { error: updateError } = await supabase
    .from('orders')
    .update({ checkout_url: link.url })
    .eq('id', order.id);

  if (updateError) throw updateError;

  console.log(`[create-checkout] pedido ${order.order_nsu} → checkout gerado`);
  return corsResponse({ url: link.url });
}

Deno.serve(async (req: Request): Promise<Response> => {
  if (req.method === 'OPTIONS') return corsNoContent();
  if (req.method !== 'POST') {
    return corsResponse({ success: false, message: 'Método não permitido' }, 405);
  }

  try {
    const body = await readBody(req);
    const action = (body.action || '').trim().toLowerCase();
    if (action !== 'license' && action !== 'order') {
      return corsResponse(
        { success: false, message: "action deve ser 'license' ou 'order'" },
        400,
      );
    }

    const origin = normalizeOrigin(req.headers.get('origin') || body.origin || '');
    const supabase = getAdminClient();

    if (action === 'license') return await handleLicense(supabase, body, origin);
    return await handleOrder(supabase, body, origin);
  } catch (error) {
    console.error('[create-checkout] erro:', error);
    return corsResponse(
      { success: false, message: errorMessage(error) || 'Erro interno ao criar checkout' },
      500,
    );
  }
});
