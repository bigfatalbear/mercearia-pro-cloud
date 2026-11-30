-- =============================================================================
-- BEARTEC COMERCIO PRO CLOUD — migração inicial (schema public / PostgreSQL 17)
-- Assinatura do sistema (UUID v5): 2dfce9de-de4b-57ae-a291-a170c20195cd
-- Project ref Supabase: qjyhapffwdwagkpizlhc
-- -----------------------------------------------------------------------------
-- Idempotente: CREATE TABLE IF NOT EXISTS, CREATE OR REPLACE FUNCTION,
-- DROP POLICY IF EXISTS antes de cada CREATE POLICY, DROP TRIGGER IF EXISTS.
-- RLS habilitado em TODAS as tabelas. Nenhum pg_cron é utilizado.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. Tabelas
-- -----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.merchants (
  id                      uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  slug                    text UNIQUE NOT NULL,
  store_name              text NOT NULL,
  whatsapp                text NOT NULL,
  infinite_tag            text NOT NULL DEFAULT '',
  niche                   text CHECK (niche IN ('mercearia', 'hortifruti', 'acougue', 'padaria', 'adega', 'petshop')),
  primary_color           text DEFAULT '#16a34a',
  accent_color            text DEFAULT '#f59e0b',
  background_tone         text DEFAULT '#ffffff',
  logo_url                text,
  slogan                  text,
  delivery_fee_cents      integer DEFAULT 0,
  min_order_cents         integer DEFAULT 0,
  opening_hours           jsonb DEFAULT '{"open":"08:00","close":"18:00","days":[1,2,3,4,5,6]}'::jsonb,
  is_open                 boolean DEFAULT true,
  onboarding_done         boolean DEFAULT false,
  trial_ends_at           timestamptz NOT NULL DEFAULT (now() + interval '20 days'),
  subscription_status     text DEFAULT 'trial' CHECK (subscription_status IN ('trial', 'active', 'expired', 'suspended')),
  subscription_expires_at timestamptz,
  created_at              timestamptz DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.categories (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  merchant_id uuid NOT NULL REFERENCES public.merchants(id) ON DELETE CASCADE,
  name       text NOT NULL,
  sort_order integer DEFAULT 0,
  is_default boolean DEFAULT false,
  created_at timestamptz DEFAULT now(),
  UNIQUE (merchant_id, name)
);

CREATE TABLE IF NOT EXISTS public.products (
  id                    uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  merchant_id           uuid NOT NULL REFERENCES public.merchants(id) ON DELETE CASCADE,
  category_id           uuid REFERENCES public.categories(id) ON DELETE SET NULL,
  name                  text NOT NULL,
  brand                 text,
  ean_barcode           text,
  description           text,
  ingredients_allergens text,
  unit_type             text NOT NULL DEFAULT 'un' CHECK (unit_type IN ('un', 'kg', 'g', 'L', 'ml', 'pct')),
  package_weight_volume text,
  price_cents           integer NOT NULL CHECK (price_cents >= 0),
  promo_price_cents     integer CHECK (promo_price_cents >= 0),
  image_url             text,
  aisle_location        text,
  stock_physical        integer NOT NULL DEFAULT 0,
  stock_reserved        integer NOT NULL DEFAULT 0,
  stock_safety_margin   integer NOT NULL DEFAULT 0,
  stock_available       integer GENERATED ALWAYS AS (GREATEST(0, stock_physical - stock_reserved - stock_safety_margin)) STORED,
  is_active             boolean NOT NULL DEFAULT true,
  created_at            timestamptz DEFAULT now()
);

CREATE INDEX IF NOT EXISTS products_merchant_active_idx ON public.products (merchant_id, is_active);
CREATE INDEX IF NOT EXISTS products_merchant_category_idx ON public.products (merchant_id, category_id);
CREATE INDEX IF NOT EXISTS products_merchant_aisle_idx ON public.products (merchant_id, aisle_location);

CREATE TABLE IF NOT EXISTS public.orders (
  id                 uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  merchant_id        uuid NOT NULL REFERENCES public.merchants(id) ON DELETE CASCADE,
  order_nsu          text UNIQUE NOT NULL,
  customer_name      text NOT NULL,
  customer_whatsapp  text NOT NULL,
  delivery_type      text NOT NULL CHECK (delivery_type IN ('delivery', 'pickup')),
  address_line       text NOT NULL DEFAULT '',
  address_number     text NOT NULL DEFAULT '',
  complement         text,
  neighborhood       text,
  city               text,
  state              text,
  zip_code           text,
  notes              text,
  status             text NOT NULL DEFAULT 'pending_payment' CHECK (status IN ('pending_payment', 'paid_preparing', 'ready', 'delivered', 'expired', 'canceled')),
  total_cents        integer NOT NULL,
  checkout_url       text,
  transaction_nsu    text,
  invoice_slug       text,
  expires_at         timestamptz NOT NULL,
  paid_at            timestamptz,
  created_at         timestamptz DEFAULT now()
);

CREATE INDEX IF NOT EXISTS orders_merchant_status_idx ON public.orders (merchant_id, status);
CREATE INDEX IF NOT EXISTS orders_pending_expiry_idx ON public.orders (expires_at) WHERE status = 'pending_payment';

CREATE TABLE IF NOT EXISTS public.order_items (
  id                    uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id              uuid NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  product_id            uuid NOT NULL REFERENCES public.products(id),
  name                  text NOT NULL,
  image_url             text,
  ean_barcode           text,
  unit_price_cents      integer NOT NULL,
  quantity              integer NOT NULL CHECK (quantity > 0),
  aisle_location        text,
  package_weight_volume text,
  notes                 text
);

CREATE INDEX IF NOT EXISTS order_items_order_idx ON public.order_items (order_id);

CREATE TABLE IF NOT EXISTS public.license_payments (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  merchant_id  uuid NOT NULL REFERENCES public.merchants(id) ON DELETE CASCADE,
  plan         text NOT NULL CHECK (plan IN ('monthly', 'annual')),
  amount_cents integer NOT NULL,
  order_nsu    text UNIQUE NOT NULL,
  status       text DEFAULT 'pending' CHECK (status IN ('pending', 'paid', 'expired')),
  paid_at      timestamptz,
  created_at   timestamptz DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.platform_settings (
  id                     boolean PRIMARY KEY DEFAULT true CHECK (id),
  system_signature_uuid  uuid NOT NULL DEFAULT '2dfce9de-de4b-57ae-a291-a170c20195cd',
  platform_infinitetag   text NOT NULL DEFAULT '$fabiosilvaanjos',
  r2_bucket              text NOT NULL DEFAULT 'mercearia-pro-cloud',
  r2_public_domain       text NOT NULL DEFAULT 'https://pub-6209fd43ea2b4291995c20a244fc8f05.r2.dev',
  ai_provider            text DEFAULT 'none',
  storage_paths          jsonb NOT NULL,
  updated_at             timestamptz DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.platform_admins (
  user_id    uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  created_at timestamptz DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.platform_secrets (
  key        text PRIMARY KEY,
  value      text NOT NULL,
  updated_at timestamptz DEFAULT now()
);

-- -----------------------------------------------------------------------------
-- 2. Funções base (SECURITY DEFINER para evitar recursão de RLS)
-- -----------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.is_platform_admin(uid uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $fn$
  SELECT EXISTS (SELECT 1 FROM public.platform_admins WHERE user_id = uid);
$fn$;

CREATE OR REPLACE FUNCTION public.merchant_license_active(m uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $fn$
  SELECT EXISTS (
    SELECT 1
    FROM public.merchants x
    WHERE x.id = m
      AND (
        (x.subscription_status = 'active' AND x.subscription_expires_at > now())
        OR
        (x.subscription_status = 'trial' AND x.trial_ends_at > now())
      )
  );
$fn$;

CREATE OR REPLACE FUNCTION public.can_edit_merchant(m uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $fn$
  SELECT auth.uid() = m AND public.merchant_license_active(m);
$fn$;

-- -----------------------------------------------------------------------------
-- 3. Triggers de auditoria e criação automática de loja
-- -----------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $fn$
BEGIN
  IF TG_OP = 'DELETE' THEN
    RETURN OLD;
  END IF;
  IF to_jsonb(NEW) ? 'updated_at' THEN
    NEW.updated_at := now();
  END IF;
  RETURN NEW;
END;
$fn$;

DROP TRIGGER IF EXISTS platform_settings_set_updated_at ON public.platform_settings;
CREATE TRIGGER platform_settings_set_updated_at
  BEFORE UPDATE ON public.platform_settings
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS platform_secrets_set_updated_at ON public.platform_secrets;
CREATE TRIGGER platform_secrets_set_updated_at
  BEFORE UPDATE ON public.platform_secrets
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE OR REPLACE FUNCTION public.handle_new_auth_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $fn$
DECLARE
  v_meta      jsonb := COALESCE(NEW.raw_user_meta_data, '{}'::jsonb);
  v_base_slug text;
  v_slug      text;
BEGIN
  v_base_slug := COALESCE(
    NULLIF(v_meta->>'slug', ''),
    split_part(NEW.email, '@', 1) || '-' || substr(NEW.id::text, 1, 8)
  );
  v_slug := v_base_slug;

  -- Slug duplicado recebe sufixo aleatório curto.
  WHILE EXISTS (SELECT 1 FROM public.merchants WHERE slug = v_slug) LOOP
    v_slug := v_base_slug || '-' || substr(replace(gen_random_uuid()::text, '-', ''), 1, 6);
  END LOOP;

  INSERT INTO public.merchants (
    id, slug, store_name, whatsapp, infinite_tag, niche,
    primary_color, accent_color, background_tone, slogan,
    delivery_fee_cents, min_order_cents, opening_hours,
    trial_ends_at, subscription_status
  )
  VALUES (
    NEW.id,
    v_slug,
    COALESCE(NULLIF(v_meta->>'store_name', ''), split_part(NEW.email, '@', 1)),
    COALESCE(v_meta->>'whatsapp', ''),
    COALESCE(v_meta->>'infinite_tag', ''),
    CASE
      WHEN v_meta->>'niche' IN ('mercearia', 'hortifruti', 'acougue', 'padaria', 'adega', 'petshop')
        THEN v_meta->>'niche'
      ELSE NULL
    END,
    COALESCE(NULLIF(v_meta->>'primary_color', ''), '#16a34a'),
    COALESCE(NULLIF(v_meta->>'accent_color', ''), '#f59e0b'),
    COALESCE(NULLIF(v_meta->>'background_tone', ''), '#ffffff'),
    NULLIF(v_meta->>'slogan', ''),
    COALESCE((v_meta->>'delivery_fee_cents')::integer, 0),
    COALESCE((v_meta->>'min_order_cents')::integer, 0),
    COALESCE(v_meta->'opening_hours', '{"open":"08:00","close":"18:00","days":[1,2,3,4,5,6]}'::jsonb),
    now() + interval '20 days',
    'trial'
  )
  ON CONFLICT (id) DO NOTHING;

  RETURN NEW;
END;
$fn$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_auth_user();

-- -----------------------------------------------------------------------------
-- 4. Categorias padrão e ajuste de estoque
-- -----------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.seed_default_categories(p_merchant uuid, p_niche text)
RETURNS void
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $fn$
DECLARE
  v_names text[];
BEGIN
  v_names := CASE p_niche
    WHEN 'mercearia'  THEN ARRAY['Alimentos', 'Bebidas', 'Limpeza', 'Higiene', 'Padaria', 'Congelados']
    WHEN 'hortifruti' THEN ARRAY['Frutas', 'Verduras', 'Legumes', 'Temperos', 'Orgânicos', 'Sucos']
    WHEN 'acougue'    THEN ARRAY['Bovinos', 'Suínos', 'Aves', 'Peixes', 'Frios', 'Embutidos']
    WHEN 'padaria'    THEN ARRAY['Pães', 'Bolos', 'Doces', 'Salgados', 'Café', 'Confeitaria']
    WHEN 'adega'      THEN ARRAY['Vinhos', 'Cervejas', 'Destilados', 'Refrigerantes', 'Águas', 'Sucos']
    WHEN 'petshop'    THEN ARRAY['Cães', 'Gatos', 'Aves', 'Higiene', 'Acessórios', 'Agro']
    ELSE ARRAY[]::text[]
  END;

  IF array_length(v_names, 1) IS NULL THEN
    RETURN;
  END IF;

  INSERT INTO public.categories (merchant_id, name, sort_order, is_default)
  SELECT p_merchant, x.name, x.ord, (x.ord = 1)
  FROM unnest(v_names) WITH ORDINALITY AS x(name, ord)
  ON CONFLICT (merchant_id, name) DO NOTHING;
END;
$fn$;

CREATE OR REPLACE FUNCTION public.adjust_stock(p_product uuid, p_delta integer)
RETURNS void
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $fn$
DECLARE
  v_merchant uuid;
BEGIN
  SELECT merchant_id INTO v_merchant FROM public.products WHERE id = p_product;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Produto % não encontrado', p_product USING ERRCODE = 'P0002';
  END IF;
  IF NOT public.can_edit_merchant(v_merchant) THEN
    RAISE EXCEPTION 'Sem permissão para ajustar o estoque desta loja' USING ERRCODE = '42501';
  END IF;

  UPDATE public.products
     SET stock_physical = GREATEST(0, stock_physical + p_delta)
   WHERE id = p_product;
END;
$fn$;

-- -----------------------------------------------------------------------------
-- 5. Checkout: reserva de estoque e criação do pedido
-- -----------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.reserve_order_stock(payload jsonb)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $fn$
DECLARE
  v_merchant       uuid := (payload->>'p_merchant')::uuid;
  v_delivery_type  text := payload->>'p_delivery_type';
  v_items          jsonb;
  v_item           record;
  v_product        record;
  v_product_id     uuid;
  v_qty            integer;
  v_unit_price     integer;
  v_total          integer := 0;
  v_fee            integer := 0;
  v_min_order      integer := 0;
  v_order_id       uuid := gen_random_uuid();
  v_order_nsu      text := 'ORD-' || upper(substr(gen_random_uuid()::text, 1, 12));
  v_expires_at     timestamptz := now() + interval '15 minutes';
BEGIN
  IF v_merchant IS NULL OR NOT public.merchant_license_active(v_merchant) THEN
    RAISE EXCEPTION 'Loja sem licença ativa para receber pedidos' USING ERRCODE = '42501';
  END IF;

  IF v_delivery_type IS NULL OR v_delivery_type NOT IN ('delivery', 'pickup') THEN
    RAISE EXCEPTION 'Tipo de entrega inválido: use delivery ou pickup' USING ERRCODE = '22023';
  END IF;

  IF NULLIF(btrim(COALESCE(payload->>'p_customer_name', '')), '') IS NULL THEN
    RAISE EXCEPTION 'Nome do cliente é obrigatório' USING ERRCODE = '22023';
  END IF;

  IF NULLIF(btrim(COALESCE(payload->>'p_customer_whatsapp', '')), '') IS NULL THEN
    RAISE EXCEPTION 'WhatsApp do cliente é obrigatório' USING ERRCODE = '22023';
  END IF;

  -- Aggrega itens repetidos antes de travar os produtos (evita dupla reserva).
  SELECT COALESCE(
           jsonb_agg(
             jsonb_build_object(
               'productId', x.product_id,
               'quantity', x.qty,
               'notes', x.notes
             )
             ORDER BY x.product_id
           ),
           '[]'::jsonb
         )
    INTO v_items
    FROM (
      SELECT (it.value->>'productId')::uuid AS product_id,
             SUM((it.value->>'quantity')::integer)::integer AS qty,
             MAX(it.value->>'notes') AS notes
      FROM jsonb_array_elements(COALESCE(payload->'p_items', '[]'::jsonb)) AS it(value)
      GROUP BY 1
    ) AS x;

  IF jsonb_array_length(v_items) = 0 THEN
    RAISE EXCEPTION 'Carrinho vazio: adicione itens antes de finalizar' USING ERRCODE = '22023';
  END IF;

  SELECT delivery_fee_cents, min_order_cents INTO v_fee, v_min_order
  FROM public.merchants WHERE id = v_merchant;

  -- Lock determinístico dos produtos para reserva atômica.
  FOR v_item IN SELECT value FROM jsonb_array_elements(v_items) LOOP
    v_product_id := (v_item.value->>'productId')::uuid;
    v_qty := (v_item.value->>'quantity')::integer;

    IF v_qty IS NULL OR v_qty <= 0 THEN
      RAISE EXCEPTION 'Quantidade inválida para o produto %', v_product_id USING ERRCODE = '22023';
    END IF;

    SELECT p.id, p.name, p.price_cents, p.promo_price_cents, p.image_url,
           p.ean_barcode, p.aisle_location, p.package_weight_volume,
           p.stock_available, p.is_active
      INTO v_product
      FROM public.products p
     WHERE p.id = v_product_id
       AND p.merchant_id = v_merchant
       FOR UPDATE;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'Produto % não encontrado nesta loja', v_product_id USING ERRCODE = 'P0002';
    END IF;

    IF NOT v_product.is_active THEN
      RAISE EXCEPTION 'Produto % indisponível no momento', v_product.name USING ERRCODE = '23514';
    END IF;

    IF v_product.stock_available < v_qty THEN
      RAISE EXCEPTION 'Estoque insuficiente para "%": disponíveis %, solicitados %',
        v_product.name, v_product.stock_available, v_qty USING ERRCODE = '23514';
    END IF;

    v_unit_price := CASE
      WHEN COALESCE(v_product.promo_price_cents, 0) > 0 THEN v_product.promo_price_cents
      ELSE v_product.price_cents
    END;
    v_total := v_total + (v_unit_price * v_qty);

    UPDATE public.products
       SET stock_reserved = stock_reserved + v_qty
     WHERE id = v_product_id;
  END LOOP;

  -- Taxa de entrega só entra quando é entrega e o pedido atinge o mínimo.
  IF v_delivery_type = 'delivery' AND v_total >= COALESCE(v_min_order, 0) THEN
    v_total := v_total + COALESCE(v_fee, 0);
  END IF;

  INSERT INTO public.orders (
    id, merchant_id, order_nsu, customer_name, customer_whatsapp, delivery_type,
    address_line, address_number, complement, neighborhood, city, state, zip_code,
    notes, status, total_cents, expires_at
  )
  VALUES (
    v_order_id, v_merchant, v_order_nsu,
    btrim(payload->>'p_customer_name'),
    btrim(payload->>'p_customer_whatsapp'),
    v_delivery_type,
    COALESCE(payload->>'p_address_line', ''),
    COALESCE(payload->>'p_address_number', ''),
    NULLIF(payload->>'p_complement', ''),
    NULLIF(payload->>'p_neighborhood', ''),
    NULLIF(payload->>'p_city', ''),
    NULLIF(payload->>'p_state', ''),
    NULLIF(payload->>'p_zip_code', ''),
    NULLIF(payload->>'p_notes', ''),
    'pending_payment', v_total, v_expires_at
  );

  -- Snapshots: nome, preço, imagem e localização ficam congelados no pedido.
  INSERT INTO public.order_items (
    order_id, product_id, name, image_url, ean_barcode,
    unit_price_cents, quantity, aisle_location, package_weight_volume, notes
  )
  SELECT v_order_id, p.id, p.name, p.image_url, p.ean_barcode,
         CASE WHEN COALESCE(p.promo_price_cents, 0) > 0 THEN p.promo_price_cents ELSE p.price_cents END,
         (it.value->>'quantity')::integer,
         p.aisle_location, p.package_weight_volume,
         NULLIF(it.value->>'notes', '')
  FROM jsonb_array_elements(v_items) AS it(value)
  JOIN public.products p ON p.id = (it.value->>'productId')::uuid;

  RETURN jsonb_build_object(
    'order_id', v_order_id,
    'order_nsu', v_order_nsu,
    'total_cents', v_total,
    'expires_at', v_expires_at
  );
END;
$fn$;

-- -----------------------------------------------------------------------------
-- 6. Confirmação de pagamento (idempotente)
-- -----------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.confirm_order_payment(
  p_order_nsu text,
  p_transaction_nsu text,
  p_invoice_slug text,
  p_paid_amount_cents integer
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $fn$
DECLARE
  v_order public.orders%ROWTYPE;
BEGIN
  SELECT * INTO v_order
  FROM public.orders
  WHERE order_nsu = p_order_nsu
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Pedido % não encontrado', p_order_nsu USING ERRCODE = 'P0002';
  END IF;

  -- Idempotência: webhooks repetidos não baixam estoque duas vezes.
  IF v_order.status IN ('paid_preparing', 'ready', 'delivered') THEN
    RETURN;
  END IF;

  IF v_order.status <> 'pending_payment' THEN
    RAISE EXCEPTION 'Pedido % não pode ser confirmado (status atual: %)', p_order_nsu, v_order.status
      USING ERRCODE = '23514';
  END IF;

  IF p_paid_amount_cents IS NOT NULL AND p_paid_amount_cents > 0
     AND p_paid_amount_cents < v_order.total_cents THEN
    RAISE EXCEPTION 'Valor pago (% centavos) menor que o total do pedido (% centavos)',
      p_paid_amount_cents, v_order.total_cents USING ERRCODE = '22023';
  END IF;

  UPDATE public.products p
     SET stock_physical = GREATEST(0, p.stock_physical - oi.quantity),
         stock_reserved = GREATEST(0, p.stock_reserved - oi.quantity)
    FROM public.order_items oi
   WHERE oi.order_id = v_order.id
     AND p.id = oi.product_id;

  UPDATE public.orders
     SET status = 'paid_preparing',
         paid_at = now(),
         transaction_nsu = p_transaction_nsu,
         invoice_slug = p_invoice_slug
   WHERE id = v_order.id;
END;
$fn$;

-- -----------------------------------------------------------------------------
-- 7. Ativação/renovação de licença (chamada pelo webhook via service_role)
-- -----------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.activate_license(
  p_merchant uuid,
  p_plan text,
  p_order_nsu text,
  p_paid_amount_cents integer
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $fn$
DECLARE
  v_status text;
BEGIN
  IF p_plan NOT IN ('monthly', 'annual') THEN
    RAISE EXCEPTION 'Plano inválido: use monthly ou annual' USING ERRCODE = '22023';
  END IF;

  IF p_paid_amount_cents IS NULL OR p_paid_amount_cents <= 0 THEN
    RAISE EXCEPTION 'Valor pago inválido para ativação de licença' USING ERRCODE = '22023';
  END IF;

  IF NULLIF(btrim(COALESCE(p_order_nsu, '')), '') IS NULL THEN
    RAISE EXCEPTION 'NSU do pedido de licença é obrigatório' USING ERRCODE = '22023';
  END IF;

  IF NOT EXISTS (SELECT 1 FROM public.merchants WHERE id = p_merchant) THEN
    RAISE EXCEPTION 'Loja % não encontrada', p_merchant USING ERRCODE = 'P0002';
  END IF;

  -- O checkout já cria a linha 'pending' com o mesmo NSU; reaproveita-a.
  -- Reenvio do mesmo webhook não renova duas vezes.
  SELECT status INTO v_status FROM public.license_payments WHERE order_nsu = p_order_nsu;

  IF FOUND THEN
    IF v_status = 'paid' THEN
      RETURN;
    END IF;
    UPDATE public.license_payments
       SET merchant_id = p_merchant,
           plan = p_plan,
           amount_cents = p_paid_amount_cents,
           status = 'paid',
           paid_at = now()
     WHERE order_nsu = p_order_nsu;
  ELSE
    INSERT INTO public.license_payments (merchant_id, plan, amount_cents, order_nsu, status, paid_at)
    VALUES (p_merchant, p_plan, p_paid_amount_cents, p_order_nsu, 'paid', now());
  END IF;

  UPDATE public.merchants
     SET subscription_status = 'active',
         subscription_expires_at = GREATEST(COALESCE(subscription_expires_at, now()), now())
           + CASE WHEN p_plan = 'annual' THEN interval '365 days' ELSE interval '30 days' END
   WHERE id = p_merchant;
END;
$fn$;

-- -----------------------------------------------------------------------------
-- 8. Liberação de reservas expiradas (Edge Function agendada, sem pg_cron)
-- -----------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.release_expired_reservations()
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $fn$
DECLARE
  v_order record;
  v_count integer := 0;
BEGIN
  FOR v_order IN
    SELECT id
    FROM public.orders
    WHERE status = 'pending_payment'
      AND expires_at < now()
    FOR UPDATE
  LOOP
    UPDATE public.products p
       SET stock_reserved = GREATEST(0, p.stock_reserved - oi.quantity)
      FROM public.order_items oi
     WHERE oi.order_id = v_order.id
       AND p.id = oi.product_id;

    UPDATE public.orders SET status = 'expired' WHERE id = v_order.id;
    v_count := v_count + 1;
  END LOOP;

  RETURN v_count;
END;
$fn$;

-- -----------------------------------------------------------------------------
-- 9. Status público e transições de status do pedido
-- -----------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.get_order_status(p_order_nsu text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $fn$
DECLARE
  v_order      public.orders%ROWTYPE;
  v_store_name text;
  v_items      jsonb;
BEGIN
  SELECT * INTO v_order FROM public.orders WHERE order_nsu = p_order_nsu;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('error', 'Pedido não encontrado', 'order_nsu', p_order_nsu);
  END IF;

  SELECT store_name INTO v_store_name FROM public.merchants WHERE id = v_order.merchant_id;

  SELECT COALESCE(
           jsonb_agg(
             jsonb_build_object(
               'name', oi.name,
               'quantity', oi.quantity,
               'unit_price_cents', oi.unit_price_cents
             )
             ORDER BY oi.id
           ),
           '[]'::jsonb
         )
    INTO v_items
    FROM public.order_items oi
   WHERE oi.order_id = v_order.id;

  -- Nunca expõe cliente, WhatsApp, endereço, NSU da transação ou infinite_tag.
  RETURN jsonb_build_object(
    'order_nsu', v_order.order_nsu,
    'status', v_order.status,
    'total_cents', v_order.total_cents,
    'store_name', COALESCE(v_store_name, ''),
    'items', v_items,
    'created_at', v_order.created_at,
    'paid_at', v_order.paid_at
  );
END;
$fn$;

-- SECURITY DEFINER: as policies de orders bloqueiam UPDATE direto de clientes;
-- a autorização é feita explicitamente por can_edit_merchant dentro da função.
CREATE OR REPLACE FUNCTION public.mark_order_status(p_order_id uuid, p_status text)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $fn$
DECLARE
  v_merchant   uuid;
  v_old_status text;
BEGIN
  IF p_status NOT IN ('ready', 'delivered') THEN
    RAISE EXCEPTION 'Status inválido: %', p_status USING ERRCODE = '22023';
  END IF;

  SELECT merchant_id, status INTO v_merchant, v_old_status
  FROM public.orders
  WHERE id = p_order_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Pedido % não encontrado', p_order_id USING ERRCODE = 'P0002';
  END IF;

  IF NOT public.can_edit_merchant(v_merchant) THEN
    RAISE EXCEPTION 'Sem permissão para alterar o status deste pedido' USING ERRCODE = '42501';
  END IF;

  IF NOT (
    (v_old_status = 'paid_preparing' AND p_status = 'ready')
    OR (v_old_status = 'ready' AND p_status = 'delivered')
  ) THEN
    RAISE EXCEPTION 'Transição inválida: % -> %', v_old_status, p_status USING ERRCODE = '23514';
  END IF;

  UPDATE public.orders SET status = p_status WHERE id = p_order_id;
END;
$fn$;

-- -----------------------------------------------------------------------------
-- 10. View pública de lojas (vitrine)
-- -----------------------------------------------------------------------------

DROP VIEW IF EXISTS public.public_stores CASCADE;
CREATE VIEW public.public_stores AS
SELECT
  m.id,
  m.slug,
  m.store_name,
  m.whatsapp,
  m.niche,
  m.primary_color,
  m.accent_color,
  m.background_tone,
  jsonb_build_object(
    'primary', m.primary_color,
    'accent', m.accent_color,
    'background', m.background_tone
  ) AS colors,
  m.logo_url,
  m.slogan,
  m.delivery_fee_cents,
  m.min_order_cents,
  jsonb_build_object(
    'delivery_fee_cents', m.delivery_fee_cents,
    'min_order_cents', m.min_order_cents
  ) AS taxas,
  m.opening_hours,
  m.is_open
FROM public.merchants m
WHERE public.merchant_license_active(m.id);

COMMENT ON VIEW public.public_stores IS
  'Vitrine pública: somente lojas com licença ativa; sem infinite_tag, subscription ou dados internos.';

-- -----------------------------------------------------------------------------
-- 11. RLS — habilitação em TODAS as tabelas
-- -----------------------------------------------------------------------------

ALTER TABLE public.merchants        ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.categories       ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.products         ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.orders           ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_items      ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.license_payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.platform_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.platform_admins  ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.platform_secrets ENABLE ROW LEVEL SECURITY;

-- 11.1 merchants --------------------------------------------------------------
DROP POLICY IF EXISTS merchants_select_member_or_admin ON public.merchants;
CREATE POLICY merchants_select_member_or_admin ON public.merchants
  FOR SELECT USING (auth.uid() = id OR public.is_platform_admin(auth.uid()));

DROP POLICY IF EXISTS merchants_insert_own ON public.merchants;
CREATE POLICY merchants_insert_own ON public.merchants
  FOR INSERT WITH CHECK (auth.uid() = id);

DROP POLICY IF EXISTS merchants_update_editable ON public.merchants;
CREATE POLICY merchants_update_editable ON public.merchants
  FOR UPDATE
  USING (public.can_edit_merchant(id) OR public.is_platform_admin(auth.uid()))
  WITH CHECK (public.can_edit_merchant(id) OR public.is_platform_admin(auth.uid()));

-- 11.2 categories -------------------------------------------------------------
DROP POLICY IF EXISTS categories_select_visible ON public.categories;
CREATE POLICY categories_select_visible ON public.categories
  FOR SELECT USING (
    public.merchant_license_active(merchant_id)
    OR public.can_edit_merchant(merchant_id)
    OR public.is_platform_admin(auth.uid())
  );

DROP POLICY IF EXISTS categories_insert_owner ON public.categories;
CREATE POLICY categories_insert_owner ON public.categories
  FOR INSERT WITH CHECK (public.can_edit_merchant(merchant_id));

DROP POLICY IF EXISTS categories_update_owner ON public.categories;
CREATE POLICY categories_update_owner ON public.categories
  FOR UPDATE USING (public.can_edit_merchant(merchant_id))
  WITH CHECK (public.can_edit_merchant(merchant_id));

DROP POLICY IF EXISTS categories_delete_owner ON public.categories;
CREATE POLICY categories_delete_owner ON public.categories
  FOR DELETE USING (public.can_edit_merchant(merchant_id));

-- 11.3 products ---------------------------------------------------------------
DROP POLICY IF EXISTS products_select_visible ON public.products;
CREATE POLICY products_select_visible ON public.products
  FOR SELECT USING (
    (public.merchant_license_active(merchant_id) AND is_active)
    OR public.can_edit_merchant(merchant_id)
    OR public.is_platform_admin(auth.uid())
  );

DROP POLICY IF EXISTS products_insert_owner ON public.products;
CREATE POLICY products_insert_owner ON public.products
  FOR INSERT WITH CHECK (public.can_edit_merchant(merchant_id));

DROP POLICY IF EXISTS products_update_owner ON public.products;
CREATE POLICY products_update_owner ON public.products
  FOR UPDATE USING (public.can_edit_merchant(merchant_id))
  WITH CHECK (public.can_edit_merchant(merchant_id));

DROP POLICY IF EXISTS products_delete_owner ON public.products;
CREATE POLICY products_delete_owner ON public.products
  FOR DELETE USING (public.can_edit_merchant(merchant_id));

-- 11.4 orders e order_items (somente leitura do dono/admin) ------------------
DROP POLICY IF EXISTS orders_select_owner_or_admin ON public.orders;
CREATE POLICY orders_select_owner_or_admin ON public.orders
  FOR SELECT USING (merchant_id = auth.uid() OR public.is_platform_admin(auth.uid()));
-- Sem policies de INSERT/UPDATE/DELETE: clientes não escrevem diretamente.
-- Escrita ocorre nas RPCs SECURITY DEFINER reserve/confirm/release/mark_status.

DROP POLICY IF EXISTS order_items_select_owner_or_admin ON public.order_items;
CREATE POLICY order_items_select_owner_or_admin ON public.order_items
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.orders o
      WHERE o.id = order_items.order_id
        AND (o.merchant_id = auth.uid() OR public.is_platform_admin(auth.uid()))
    )
  );

-- 11.5 pagamentos e config da plataforma (somente admin) ---------------------
DROP POLICY IF EXISTS license_payments_admin_all ON public.license_payments;
CREATE POLICY license_payments_admin_all ON public.license_payments
  FOR ALL USING (public.is_platform_admin(auth.uid()))
  WITH CHECK (public.is_platform_admin(auth.uid()));

DROP POLICY IF EXISTS platform_settings_admin_all ON public.platform_settings;
CREATE POLICY platform_settings_admin_all ON public.platform_settings
  FOR ALL USING (public.is_platform_admin(auth.uid()))
  WITH CHECK (public.is_platform_admin(auth.uid()));

DROP POLICY IF EXISTS platform_admins_admin_all ON public.platform_admins;
CREATE POLICY platform_admins_admin_all ON public.platform_admins
  FOR ALL USING (public.is_platform_admin(auth.uid()))
  WITH CHECK (public.is_platform_admin(auth.uid()));

DROP POLICY IF EXISTS platform_secrets_admin_all ON public.platform_secrets;
CREATE POLICY platform_secrets_admin_all ON public.platform_secrets
  FOR ALL USING (public.is_platform_admin(auth.uid()))
  WITH CHECK (public.is_platform_admin(auth.uid()));

-- Defesa em profundidade: revoga grants diretos padrão do PostgREST.
REVOKE ALL ON TABLE public.platform_settings, public.platform_admins,
                    public.platform_secrets, public.license_payments
  FROM anon, authenticated;
REVOKE ALL ON TABLE public.orders, public.order_items FROM anon;

-- -----------------------------------------------------------------------------
-- 12. View pública: grants
-- -----------------------------------------------------------------------------

REVOKE ALL ON public.public_stores FROM PUBLIC;
GRANT SELECT ON public.public_stores TO anon, authenticated;

-- Grants mínimos explícitos para leitura da vitrine (RLS continua aplicando).
GRANT SELECT ON TABLE public.products, public.categories TO anon, authenticated;

-- -----------------------------------------------------------------------------
-- 13. Permissões de execução das funções
-- -----------------------------------------------------------------------------

-- Checkout público e status do pedido: anon + authenticated.
REVOKE ALL ON FUNCTION public.reserve_order_stock(jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.reserve_order_stock(jsonb) TO anon, authenticated;

REVOKE ALL ON FUNCTION public.get_order_status(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_order_status(text) TO anon, authenticated;

-- Funções auxiliares SECURITY DEFINER usadas pela view pública e pelas
-- policies de SELECT: anon também precisa de EXECUTE para consultar a vitrine.
REVOKE ALL ON FUNCTION public.is_platform_admin(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_platform_admin(uuid) TO anon, authenticated;

REVOKE ALL ON FUNCTION public.merchant_license_active(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.merchant_license_active(uuid) TO anon, authenticated;

REVOKE ALL ON FUNCTION public.can_edit_merchant(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.can_edit_merchant(uuid) TO anon, authenticated;

REVOKE ALL ON FUNCTION public.seed_default_categories(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.seed_default_categories(uuid, text) TO authenticated;

REVOKE ALL ON FUNCTION public.adjust_stock(uuid, integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.adjust_stock(uuid, integer) TO authenticated;

REVOKE ALL ON FUNCTION public.mark_order_status(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.mark_order_status(uuid, text) TO authenticated;

-- Funções de página de licença: somente service_role (webhooks/Edge Functions).
REVOKE ALL ON FUNCTION public.activate_license(uuid, text, text, integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.activate_license(uuid, text, text, integer) TO service_role;

REVOKE ALL ON FUNCTION public.confirm_order_payment(text, text, text, integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.confirm_order_payment(text, text, text, integer) TO service_role;

REVOKE ALL ON FUNCTION public.release_expired_reservations() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.release_expired_reservations() TO service_role;

-- Triggers não são chamados via API.
REVOKE ALL ON FUNCTION public.handle_new_auth_user() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.set_updated_at() FROM PUBLIC, anon, authenticated;

-- -----------------------------------------------------------------------------
-- 14. Realtime (idempotente)
-- -----------------------------------------------------------------------------

DO $pub$
BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.products;
EXCEPTION WHEN duplicate_object THEN NULL;
END $pub$;

DO $pub$
BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.orders;
EXCEPTION WHEN duplicate_object THEN NULL;
END $pub$;

DO $pub$
BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.categories;
EXCEPTION WHEN duplicate_object THEN NULL;
END $pub$;

-- =============================================================================
-- Fim da migração 0001 — BEARTEC COMERCIO PRO CLOUD
-- Assinatura: 2dfce9de-de4b-57ae-a291-a170c20195cd
-- =============================================================================
