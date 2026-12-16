/** BEARTEC COMERCIO PRO CLOUD · camada de acesso a dados · 2dfce9de-de4b-57ae-a291-a170c20195cd */
import { DEMO_CATEGORIES, DEMO_SLUG, DEMO_STORE, DEMO_STORE_ID } from './staticCatalog';
import { SUPABASE_CONFIGURED, supabase } from './supabase';
import type {
  Category,
  LicensePayment,
  Merchant,
  Order,
  OrderItem,
  OrderWithItems,
  PlatformSecret,
  PlatformSettings,
  Product,
  ProductInput,
  PublicStore,
  ReserveOrderPayload,
  ReserveOrderResult,
} from './types';

export async function getMerchant(userId: string): Promise<Merchant | null> {
  const { data, error } = await supabase.from('merchants').select('*').eq('id', userId).maybeSingle();
  if (error) throw error;
  return (data as Merchant | null) ?? null;
}

export async function resolveStoreByHostname(hostname: string): Promise<string | null> {
  const { data, error } = await supabase.rpc('resolve_store_by_hostname', { p_hostname: hostname });
  if (error) throw error;
  return (data as string | null) ?? null;
}

export async function checkSlugAvailable(slug: string, merchantId: string): Promise<boolean> {
  const { data, error } = await supabase.rpc('check_slug_available', {
    p_slug: slug,
    p_merchant: merchantId,
  });
  if (error) throw error;
  return Boolean(data);
}

export async function updateMerchant(id: string, patch: Partial<Merchant>): Promise<Merchant> {
  const { data, error } = await supabase.from('merchants').update(patch).eq('id', id).select('*').single();
  if (error) throw error;
  return data as Merchant;
}

/** Timeout curto nas leituras públicas: Supabase pausado não trava a vitrine. */
const PUBLIC_READ_TIMEOUT_MS = 6000;

function withTimeout<T>(promise: PromiseLike<T>, ms = PUBLIC_READ_TIMEOUT_MS): Promise<T> {
  return Promise.race([
    Promise.resolve(promise),
    new Promise<never>((_resolve, reject) => {
      setTimeout(() => reject(new Error('Tempo esgotado ao consultar o servidor.')), ms);
    }),
  ]);
}

export async function listCategories(merchantId: string): Promise<Category[]> {
  if (merchantId === DEMO_STORE_ID) return DEMO_CATEGORIES;
  const { data, error } = await supabase
    .from('categories')
    .select('*')
    .eq('merchant_id', merchantId)
    .order('sort_order', { ascending: true });
  if (error) throw error;
  return (data as Category[]) ?? [];
}

export async function seedCategories(merchantId: string, niche: string): Promise<void> {
  const { error } = await supabase.rpc('seed_default_categories', {
    p_merchant: merchantId,
    p_niche: niche,
  });
  if (error) throw error;
}

export async function listProducts(merchantId: string, includeInactive = true): Promise<Product[]> {
  let query = supabase.from('products').select('*').eq('merchant_id', merchantId);
  if (!includeInactive) query = query.eq('is_active', true);
  const { data, error } = await query.order('name', { ascending: true });
  if (error) throw error;
  return (data as Product[]) ?? [];
}

/**
 * Leitura pública da vitrine — nunca lança.
 * Supabase pausado/sem rede/sem configuração: slug "demo" cai para a vitrine
 * de demonstração estática rotulada (staticCatalog.ts); qualquer outro slug
 * retorna null e a tela mostra estado honesto com WhatsApp de suporte,
 * em vez de quebrar. Se existir loja "demo" real no banco, ela tem prioridade.
 */
export async function getPublicStore(slug: string): Promise<PublicStore | null> {
  const fallback = slug === DEMO_SLUG ? DEMO_STORE : null;
  if (!SUPABASE_CONFIGURED) return fallback;
  try {
    const { data, error } = await withTimeout(
      supabase.from('public_stores').select('*').eq('slug', slug).maybeSingle(),
    );
    if (error) return fallback;
    return (data as PublicStore | null) ?? fallback;
  } catch {
    return fallback;
  }
}

/** Produtos públicos — nunca lança; sem banco, lista vazia (tela apresenta o sistema). */
export async function getPublicProducts(merchantId: string): Promise<Product[]> {
  if (merchantId === DEMO_STORE_ID || !SUPABASE_CONFIGURED) return [];
  try {
    const { data, error } = await withTimeout(
      supabase
        .from('products')
        .select('*')
        .eq('merchant_id', merchantId)
        .eq('is_active', true)
        .order('name', { ascending: true }),
    );
    if (error) return [];
    return (data as Product[]) ?? [];
  } catch {
    return [];
  }
}

export async function createProduct(merchantId: string, input: ProductInput): Promise<Product> {
  const { data, error } = await supabase
    .from('products')
    .insert({ ...input, merchant_id: merchantId })
    .select('*')
    .single();
  if (error) throw error;
  return data as Product;
}

export async function updateProduct(id: string, patch: Partial<Product>): Promise<Product> {
  const { data, error } = await supabase.from('products').update(patch).eq('id', id).select('*').single();
  if (error) throw error;
  return data as Product;
}

export async function deleteProduct(id: string): Promise<void> {
  const { error } = await supabase.from('products').delete().eq('id', id);
  if (error) throw error;
}

export async function adjustStock(productId: string, delta: number): Promise<void> {
  const { error } = await supabase.rpc('adjust_stock', { p_product: productId, p_delta: delta });
  if (error) throw error;
}

export async function listOrders(merchantId: string): Promise<OrderWithItems[]> {
  const { data, error } = await supabase
    .from('orders')
    .select('*, order_items(*)')
    .eq('merchant_id', merchantId)
    .order('created_at', { ascending: false });
  if (error) throw error;
  return (data as OrderWithItems[]) ?? [];
}

export async function getOrderItems(orderId: string): Promise<OrderItem[]> {
  const { data, error } = await supabase.from('order_items').select('*').eq('order_id', orderId);
  if (error) throw error;
  return (data as OrderItem[]) ?? [];
}

export async function getOrderStatus(nsu: string): Promise<Record<string, unknown> | null> {
  const { data, error } = await supabase.rpc('get_order_status', { p_order_nsu: nsu });
  if (error) throw error;
  return (data as Record<string, unknown> | null) ?? null;
}

export async function setOrderStatus(orderId: string, status: string): Promise<void> {
  const { error } = await supabase.rpc('mark_order_status', { p_order_id: orderId, p_status: status });
  if (error) throw error;
}

export async function reserveOrder(payload: ReserveOrderPayload): Promise<ReserveOrderResult> {
  const { data, error } = await supabase.rpc('reserve_order_stock', { payload });
  if (error) throw error;
  return data as ReserveOrderResult;
}

export interface CheckoutResult {
  url: string;
  order_nsu: string;
}

export async function verifyPayment(params: {
  orderNsu: string;
  transactionNsu?: string | null;
  slug?: string | null;
}): Promise<{ success: boolean; paid: boolean; activated?: boolean; already_confirmed?: boolean }> {
  const { data, error } = await supabase.functions.invoke('verify-payment', {
    body: {
      orderNsu: params.orderNsu,
      transactionNsu: params.transactionNsu ?? null,
      slug: params.slug ?? null,
    },
  });
  if (error) throw error;
  return data as { success: boolean; paid: boolean; activated?: boolean; already_confirmed?: boolean };
}

export async function provisionSubdomain(merchantId: string): Promise<{ url: string; message: string }> {
  const { data, error } = await supabase.functions.invoke('provision-subdomain', {
    body: { merchantId },
  });
  if (error) throw error;
  return data as { url: string; message: string };
}

export async function createCheckout(body: {
  action: 'license' | 'order';
  merchantId: string;
  plan?: 'monthly' | 'annual';
  orderNsu?: string;
  origin?: string;
}): Promise<CheckoutResult> {
  const { data, error } = await supabase.functions.invoke('create-checkout', { body });
  if (error) throw error;
  return data as CheckoutResult;
}

export async function listLicensePayments(merchantId: string): Promise<LicensePayment[]> {
  const { data, error } = await supabase
    .from('license_payments')
    .select('*')
    .eq('merchant_id', merchantId)
    .order('created_at', { ascending: false });
  if (error) throw error;
  return (data as LicensePayment[]) ?? [];
}

export async function isPlatformAdmin(userId: string): Promise<boolean> {
  const { data, error } = await supabase.from('platform_admins').select('user_id').eq('user_id', userId).maybeSingle();
  if (error) throw error;
  return Boolean(data);
}

export async function getPlatformSettings(): Promise<PlatformSettings | null> {
  const { data, error } = await supabase.from('platform_settings').select('*').maybeSingle();
  if (error) throw error;
  return (data as PlatformSettings | null) ?? null;
}

export async function listPlatformSecrets(): Promise<PlatformSecret[]> {
  const { data, error } = await supabase.from('platform_secrets').select('*').order('key');
  if (error) throw error;
  return (data as PlatformSecret[]) ?? [];
}

export async function savePlatformSecret(key: string, value: string): Promise<void> {
  const { error } = await supabase
    .from('platform_secrets')
    .upsert({ key, value, updated_at: new Date().toISOString() });
  if (error) throw error;
}

export async function getAdminMerchants(): Promise<Merchant[]> {
  const { data, error } = await supabase.from('merchants').select('*').order('created_at', { ascending: false });
  if (error) throw error;
  return (data as Merchant[]) ?? [];
}

export function subscribeToProducts(merchantId: string, onChange: (product: Product) => void) {
  if (merchantId === DEMO_STORE_ID || !SUPABASE_CONFIGURED) return () => undefined;
  const channel = supabase
    .channel(`products:${merchantId}`)
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'products', filter: `merchant_id=eq.${merchantId}` },
      (payload) => onChange(payload.new as Product),
    )
    .subscribe();
  return () => {
    void supabase.removeChannel(channel);
  };
}

export function subscribeToOrders(merchantId: string, onChange: (order: Order) => void) {
  const channel = supabase
    .channel(`orders:${merchantId}`)
    .on(
      'postgres_changes',
      { event: 'INSERT', schema: 'public', table: 'orders', filter: `merchant_id=eq.${merchantId}` },
      (payload) => onChange(payload.new as Order),
    )
    .on(
      'postgres_changes',
      { event: 'UPDATE', schema: 'public', table: 'orders', filter: `merchant_id=eq.${merchantId}` },
      (payload) => onChange(payload.new as Order),
    )
    .subscribe();
  return () => {
    void supabase.removeChannel(channel);
  };
}
