/**
 * BEARTEC COMERCIO PRO CLOUD — Edge Function: infinitepay-webhook
 * Assinatura do sistema: 2dfce9de-de4b-57ae-a291-a170c20195cd
 * Projeto Supabase: qjyhapffwdwagkpizlhc
 *
 * O webhook NÃO é cadastrado no painel da InfinitePay: a URL é enviada no
 * payload de cada cobrança (`webhook_url`). Eventos: created, paid, settled,
 * canceled, refunded, payment_failed. Não há secret de assinatura — toda
 * notificação é validada chamando `payment_check` na InfinitePay.
 */

import { corsNoContent, corsResponse } from '../_shared/cors.ts';
import { paymentCheck } from '../_shared/infinitepay.ts';
import { getAdminClient } from '../_shared/supabase.ts';

function record(value: unknown): Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

function str(value: unknown): string {
  if (typeof value === 'string') return value.trim();
  if (typeof value === 'number' && Number.isFinite(value)) return String(value);
  return '';
}

function num(value: unknown): number {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (typeof value === 'string' && value.trim()) {
    const parsed = Number(value);
    if (Number.isFinite(parsed)) return parsed;
  }
  return 0;
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

function platformHandle(): string {
  const configured = (Deno.env.get('PLATFORM_INFINITEPAY_HANDLE') || '').trim();
  if (configured) return configured.replace(/^\$/, '');
  const tag = (Deno.env.get('PLATFORM_INFINITETAG') || '$fabiosilvaanjos').trim();
  return tag.replace(/^\$/, '');
}

/** Aceita JSON (formato {type,data} ou direto) e, como fallback, form-urlencoded. */
async function readPayload(req: Request): Promise<Record<string, unknown>> {
  const text = await req.text();
  if (!text.trim()) throw new Error('Payload do webhook vazio');

  try {
    const parsed = JSON.parse(text);
    if (parsed === null || typeof parsed !== 'object' || Array.isArray(parsed)) {
      throw new Error('Payload JSON inválido');
    }
    return parsed as Record<string, unknown>;
  } catch (jsonError) {
    try {
      const params = new URLSearchParams(text);
      const out: Record<string, unknown> = {};
      params.forEach((value, key) => {
        out[key] = value;
      });
      if (Object.keys(out).length > 0) return out;
    } catch {
      // Mantém o erro original do JSON abaixo.
    }
    throw jsonError instanceof Error ? jsonError : new Error('Payload do webhook inválido');
  }
}

Deno.serve(async (req: Request): Promise<Response> => {
  if (req.method === 'OPTIONS') return corsNoContent();
  if (req.method !== 'POST') {
    return corsResponse({ success: false, message: 'Método não permitido' }, 405);
  }

  try {
    const root = await readPayload(req);
    const data = record(root.data);
    const payload = { ...root, ...data };

    const orderNsu = str(payload.order_nsu);
    const transactionNsu = str(payload.transaction_nsu);
    const slug = str(payload.invoice_slug ?? payload.slug);
    const eventType = str(payload.type) || 'unknown';

    if (!orderNsu) {
      return corsResponse({ success: false, message: 'order_nsu ausente no payload' }, 400);
    }

    const isLicense = orderNsu.startsWith('LIC-');
    const supabase = getAdminClient();

    let handle = '';
    let merchantApiKey = '';
    let merchantId = '';
    let plan: 'monthly' | 'annual' = 'monthly';

    if (isLicense) {
      handle = platformHandle();

      const { data: license, error: licenseError } = await supabase
        .from('license_payments')
        .select('merchant_id, plan, status')
        .eq('order_nsu', orderNsu)
        .maybeSingle();

      if (licenseError) throw licenseError;

      if (license) {
        merchantId = str(license.merchant_id);
        plan = license.plan === 'annual' ? 'annual' : 'monthly';

        // A RPC activate_license() é idempotente por order_nsu e grava a linha
        // como 'paid'. Remove a linha 'pending' criada no checkout para que a
        // ativação de fato aconteça (reenvios já encontram a linha 'paid').
        if (license.status === 'pending') {
          const { error: deleteError } = await supabase
            .from('license_payments')
            .delete()
            .eq('order_nsu', orderNsu)
            .eq('status', 'pending');
          if (deleteError) throw deleteError;
        }
      } else {
        // Formato canônico: LIC-<merchantId>-<timestamp>
        merchantId = orderNsu.split('-')[1] || '';
      }
    } else {
      const { data: order, error: orderError } = await supabase
        .from('orders')
        .select('merchant_id')
        .eq('order_nsu', orderNsu)
        .maybeSingle();

      if (orderError) throw orderError;
      if (!order) throw new Error(`Pedido ${orderNsu} não encontrado`);
      merchantId = str(order.merchant_id);

      const { data: merchant, error: merchantError } = await supabase
        .from('merchants')
        .select('infinite_tag, infinite_api_key')
        .eq('id', merchantId)
        .maybeSingle();

      if (merchantError) throw merchantError;
      handle = str(merchant?.infinite_tag).replace(/^\$/, '');
      merchantApiKey = str(merchant?.infinite_api_key);
    }

    if (!handle) throw new Error('Handle InfinitePay indisponível para validar o pagamento');

    // Validação obrigatória: não existe assinatura de webhook na InfinitePay.
    const check = await paymentCheck({
      handle,
      orderNsu,
      transactionNsu: transactionNsu || undefined,
      slug: slug || undefined,
      apiKey: merchantApiKey || undefined,
    });

    console.log(`[webhook] ${eventType} order_nsu=${orderNsu} paid=${check.paid}`);

    // Eventos informativos (created, payment_failed, canceled...) são apenas confirmados.
    if (!check.paid) {
      return corsResponse({ success: true, message: null });
    }

    const paidAmountCents =
      check.paidAmount > 0
        ? check.paidAmount
        : num(payload.paid_amount ?? payload.amount ?? check.amount);

    if (isLicense) {
      if (!merchantId) throw new Error('Não foi possível identificar o lojista da licença');
      const { error: rpcError } = await supabase.rpc('activate_license', {
        p_merchant: merchantId,
        p_plan: plan,
        p_order_nsu: orderNsu,
        p_paid_amount_cents: Math.round(paidAmountCents),
      });
      if (rpcError) throw rpcError;
    } else {
      const { error: rpcError } = await supabase.rpc('confirm_order_payment', {
        p_order_nsu: orderNsu,
        p_transaction_nsu: transactionNsu || null,
        p_invoice_slug: slug || null,
        p_paid_amount_cents: Math.round(paidAmountCents),
      });
      if (rpcError) throw rpcError;
    }

    return corsResponse({ success: true, message: null });
  } catch (error) {
    console.error('[webhook] erro:', error);
    return corsResponse(
      { success: false, message: errorMessage(error) || 'Falha ao processar webhook' },
      400,
    );
  }
});
