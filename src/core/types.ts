/** BEARTEC COMERCIO PRO CLOUD · tipos compartilhados · 2dfce9de-de4b-57ae-a291-a170c20195cd */

export type Niche =
  | 'mercearia'
  | 'hortifruti'
  | 'acougue'
  | 'padaria'
  | 'adega'
  | 'petshop'
  | 'comercio_geral'
  | 'roupas'
  | 'farmacia'
  | 'beleza'
  | 'moveis'
  | 'eletronicos'
  | 'servicos'
  | 'escola'
  | 'academia'
  | 'auto'
  | 'imobiliaria';
export type UnitType = 'un' | 'kg' | 'g' | 'L' | 'ml' | 'pct';
export type SubscriptionStatus = 'trial' | 'active' | 'expired' | 'suspended';
export type OrderStatus =
  | 'pending_payment'
  | 'paid_preparing'
  | 'ready'
  | 'delivered'
  | 'expired'
  | 'canceled';
export type DeliveryType = 'delivery' | 'pickup';

export interface OpeningHours {
  open: string;
  close: string;
  days: number[];
}

export interface DeliveryRegion {
  name: string;
  fee_cents: number;
  active: boolean;
}

export interface Merchant {
  id: string;
  slug: string;
  store_name: string;
  brand_name: string | null;
  catalog_item_label: 'produto' | 'serviço' | 'item' | 'peça';
  whatsapp: string;
  infinite_tag: string;
  infinite_api_key: string | null;
  payment_configured_at: string | null;
  share_message: string | null;
  storefront_base_url: string | null;
  niche: Niche | null;
  primary_color: string;
  accent_color: string;
  background_tone: string;
  logo_url: string | null;
  slogan: string | null;
  delivery_fee_cents: number;
  min_order_cents: number;
  opening_hours: OpeningHours;
  delivery_regions: DeliveryRegion[];
  is_open: boolean;
  onboarding_done: boolean;
  trial_ends_at: string;
  subscription_status: SubscriptionStatus;
  subscription_expires_at: string | null;
  created_at: string;
}

export type PublicStore = Pick<
  Merchant,
  | 'id'
  | 'slug'
  | 'store_name'
  | 'brand_name'
  | 'catalog_item_label'
  | 'whatsapp'
  | 'niche'
  | 'primary_color'
  | 'accent_color'
  | 'background_tone'
  | 'logo_url'
  | 'slogan'
  | 'delivery_fee_cents'
  | 'min_order_cents'
  | 'opening_hours'
  | 'delivery_regions'
  | 'is_open'
>;

export interface Category {
  id: string;
  merchant_id: string;
  name: string;
  sort_order: number;
  is_default: boolean;
  created_at: string;
}

export interface Product {
  id: string;
  merchant_id: string;
  category_id: string | null;
  name: string;
  brand: string | null;
  ean_barcode: string | null;
  description: string | null;
  ingredients_allergens: string | null;
  unit_type: UnitType;
  package_weight_volume: string | null;
  price_cents: number;
  promo_price_cents: number | null;
  image_url: string | null;
  aisle_location: string | null;
  stock_physical: number;
  stock_reserved: number;
  stock_safety_margin: number;
  stock_available: number;
  is_active: boolean;
  created_at: string;
}

export type ProductInput = Omit<
  Product,
  'id' | 'merchant_id' | 'stock_physical' | 'stock_reserved' | 'stock_available' | 'created_at'
> & { stock_physical: number; stock_reserved?: number };

export interface Order {
  id: string;
  merchant_id: string;
  order_nsu: string;
  customer_name: string;
  customer_whatsapp: string;
  delivery_type: DeliveryType;
  address_line: string;
  address_number: string;
  complement: string | null;
  neighborhood: string | null;
  city: string | null;
  state: string | null;
  zip_code: string | null;
  notes: string | null;
  status: OrderStatus;
  total_cents: number;
  checkout_url: string | null;
  transaction_nsu: string | null;
  invoice_slug: string | null;
  expires_at: string;
  paid_at: string | null;
  created_at: string;
}

export interface OrderItem {
  id: string;
  order_id: string;
  product_id: string;
  name: string;
  image_url: string | null;
  ean_barcode: string | null;
  unit_price_cents: number;
  quantity: number;
  aisle_location: string | null;
  package_weight_volume: string | null;
  notes: string | null;
}

export interface OrderWithItems extends Order {
  order_items: OrderItem[];
}

export interface LicensePayment {
  id: string;
  merchant_id: string;
  plan: 'monthly' | 'annual';
  amount_cents: number;
  order_nsu: string;
  status: 'pending' | 'paid' | 'expired';
  paid_at: string | null;
  created_at: string;
}

export interface PlatformSecret {
  key: string;
  value: string;
  updated_at: string;
}

export interface PlatformSettings {
  system_signature_uuid: string;
  platform_infinitetag: string;
  r2_bucket: string;
  r2_public_domain: string;
  ai_provider: 'gemini' | 'openrouter' | 'openai' | 'none';
  storage_paths: typeof import('./config').STORAGE_PATHS;
  updated_at: string;
}

export interface CartItem {
  product: Product;
  quantity: number;
  notes: string;
}

export interface ReserveItemInput {
  productId: string;
  quantity: number;
  notes: string | null;
}

export interface ReserveOrderPayload {
  p_merchant: string;
  p_items: ReserveItemInput[];
  p_customer_name: string;
  p_customer_whatsapp: string;
  p_delivery_type: DeliveryType;
  p_address_line: string;
  p_address_number: string;
  p_complement: string | null;
  p_neighborhood: string | null;
  p_city: string | null;
  p_state: string | null;
  p_zip_code: string | null;
  p_delivery_zone: string | null;
  p_notes: string | null;
}

export interface ReserveOrderResult {
  order_id: string;
  order_nsu: string;
  total_cents: number;
  expires_at: string;
}
