/**
 * BEARTEC COMERCIO PRO CLOUD — Edge Function: verify-payment
 * Assinatura do sistema: 2dfce9de-de4b-57ae-a291-a170c20195cd
 *
 * Fallback de confirmação quando o webhook da InfinitePay não chega:
 * o retorno do checkout chama esta função com order_nsu/transaction_nsu/slug,
 * consulta payment_check e aplica a confirmação no banco.
 */

import { corsNoContent, corsResponse } from '../_shared/cors.ts';
import { paymentCheck } from '../_shared/infinitepay.ts';
import { getAdminClient } from '../_shared/supabase.ts';

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

function str(value: unknown): string {
  if (typeof value === 'string') return value.trim();
  if (typeof value === 'number' && Number.isFinite(value)) return String(value);
  return '';
}

function platformHandle(): string {
  const configured = (Deno.env.get('PLATFORM_INFINITEPAY_HANDLE') || '').trim();
  return (configured || (Deno.env.get('PLATFORM_INFINITETAG') || '$fabiosilvaanjos')).replace(/^\$/, '');
}

Deno.serve(async (req: Request): Promise<Response> => {
  if (req.method === 'OPTIONS') return corsNoContent();
  if (req.method !== 'POST') {
    return corsResponse({ success: false, message: 'Método não permitido' }, 405);
  }

  try {
    const text = await req.text();
    const body = text.trim() ? JSON.parse(text) as Record<string, unknown> : {};
    const orderNsu = str(body.orderNsu ?? body.order_nsu);
    const transactionNsu = str(body.transactionNsu ?? body.transaction_nsu);
    const slug = str(body.slug ?? body.invoice_slug);

    if (!orderNsu) {
      return corsResponse({ success: false, message: 'order_nsu ausente' }, 400);
    }

    const isLicense = orderNsu.startsWith('LIC-');
    const supabase = getAdminClient();
    let handle = platformHandle();
    let apiKey: string | undefined;
    let merchantId = '';
    let plan: 'monthly' | 'annual' = 'monthly';

    if (isLicense) {
      const { data: license, error: licenseError } = await supabase
        .from('license_payments')
        .select('merchant_id, plan, status')
        .eq('order_nsu', orderNsu)
        .maybeSingle();
      if (licenseError) throw licenseError;
      if (!license) return corsResponse({ success: false, message: 'Pagamento de licença não encontrado' }, 404);
      merchantId = str(license.merchant_id);
      plan = license.plan === 'annual' ? 'annual' : 'monthly';
      if (license.status === 'paid') {
        return corsResponse({ success: true, paid: true, already_confirmed: true });
      }
    } else {
      const { data: order, error: orderError } = await supabase
        .from('orders')
        .select('id, merchant_id, status')
        .eq('order_nsu', orderNsu)
        .maybeSingle();
      if (orderError) throw orderError;
      if (!order) return corsResponse({ success: false, message: 'Pedido não encontrado' }, 404);
      merchantId = str(order.merchant_id);

      const { data: merchant, error: merchantError } = await supabase
        .from('merchants')
        .select('infinite_tag, infinite_api_key')
        .eq('id', merchantId)
        .maybeSingle();
      if (merchantError) throw merchantError;
      handle = str(merchant?.infinite_tag).replace(/^\$/, '');
      apiKey = str(merchant?.infinite_api_key) || undefined;
      if (!handle) throw new Error('Lojista sem InfiniteTag configurada');
      if (order.status !== 'pending_payment') {
        return corsResponse({ success: true, paid: true, already_confirmed: true, status: order.status });
      }
    }

    const check = await paymentCheck({
      handle,
      orderNsu,
      transactionNsu: transactionNsu || undefined,
      slug: slug || undefined,
      apiKey,
    });

    if (!check.paid) {
      return corsResponse({ success: true, paid: false, message: 'Pagamento ainda não confirmado' });
    }

    const paidAmountCents = check.paidAmount > 0 ? check.paidAmount : check.amount;

    if (isLicense) {
      const { error: deleteError } = await supabase
        .from('license_payments')
        .delete()
        .eq('order_nsu', orderNsu)
        .eq('status', 'pending');
      if (deleteError) throw deleteError;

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

    return corsResponse({ success: true, paid: true, activated: true });
  } catch (error) {
    console.error('[verify-payment] erro:', error);
    return corsResponse(
      { success: false, message: errorMessage(error) || 'Falha ao verificar pagamento' },
      500,
    );
  }
});
