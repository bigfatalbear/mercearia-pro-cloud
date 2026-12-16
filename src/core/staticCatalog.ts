/**
 * BEARTEC COMERCIO PRO CLOUD · conteúdo estático versionado (fallback público)
 *
 * Blindagem da vitrine pública: quando o Supabase está pausado, sem rede ou
 * sem configuração (secrets ausentes no build), as leituras públicas caem
 * para este conteúdo local em vez de quebrar com "Loja não encontrada".
 *
 * HONESTIDADE: o repositório não tinha seed/demo de produtos ou de loja
 * (supabase/seed.sql só grava platform_settings). Por isso NÃO há produtos
 * inventados aqui: a vitrine "demo" é rotulada como demonstração, sem itens
 * à venda, e apresenta o sistema com chamada para o WhatsApp de suporte.
 * Categorias reaproveitam DEFAULT_CATEGORIES já existente em config.ts.
 */
import { DEFAULT_CATEGORIES, SUPPORT_WHATSAPP } from './config';
import type { Category, PublicStore } from './types';

export const DEMO_SLUG = 'demo';
export const DEMO_STORE_ID = 'demo-static-storefront';
export const SUPPORT_WHATSAPP_DISPLAY = '(71) 99938-3974';

export function isDemoStore(store: PublicStore | null | undefined): boolean {
  return Boolean(store && store.id === DEMO_STORE_ID);
}

export const DEMO_STORE: PublicStore = {
  id: DEMO_STORE_ID,
  slug: DEMO_SLUG,
  store_name: 'Vitrine de demonstração',
  brand_name: 'BEARTEC COMERCIO PRO CLOUD · DEMO',
  catalog_item_label: 'produto',
  whatsapp: SUPPORT_WHATSAPP,
  niche: 'mercearia',
  primary_color: '#16a34a',
  accent_color: '#f59e0b',
  background_tone: '#ffffff',
  logo_url: null,
  slogan: 'Demonstração do sistema — loja de exemplo, sem produtos reais à venda.',
  delivery_fee_cents: 0,
  min_order_cents: 0,
  opening_hours: { open: '08:00', close: '18:00', days: [1, 2, 3, 4, 5, 6] },
  delivery_regions: [],
  is_open: false,
};

export const DEMO_CATEGORIES: Category[] = DEFAULT_CATEGORIES.mercearia.map((name, index) => ({
  id: `demo-category-${index}`,
  merchant_id: DEMO_STORE_ID,
  name,
  sort_order: index,
  is_default: true,
  created_at: '2026-12-16T00:00:00.000Z',
}));

/** Apresentação honesta exibida na vitrine demo / sem produtos cadastrados. */
export const DEMO_FEATURES = [
  {
    title: 'Vitrine digital',
    text: 'Catálogo de produtos ou serviços com busca, ofertas e pedido pelo celular — é esta tela que o cliente do lojista vê.',
  },
  {
    title: 'Estoque em tempo real',
    text: 'Ajustes feitos no painel do lojista refletem na hora na vitrine, sem vender item que acabou.',
  },
  {
    title: 'Pagamento direto ao lojista',
    text: 'Checkout InfinitePay: o pagamento vai direto para a conta do lojista, com estoque reservado por 15 minutos.',
  },
  {
    title: 'Entrega local ou retirada',
    text: 'Taxa por região, pedido mínimo e horário de funcionamento configuráveis por loja.',
  },
  {
    title: 'Funciona mesmo sem o banco no ar',
    text: 'Esta página de demonstração é conteúdo estático versionado: ela abre mesmo com o Supabase pausado.',
  },
] as const;
