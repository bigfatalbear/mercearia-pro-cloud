-- =============================================================================
-- BEARTEC COMERCIO PRO CLOUD — migration 0004
-- Assinatura do sistema (UUID v5): 2dfce9de-de4b-57ae-a291-a170c20195cd
--
-- Taxa de entrega por região (mínimo de 10 opções configuráveis pelo lojista).
-- A taxa é calculada no servidor na RPC de reserva; o cliente envia apenas o
-- nome da região escolhida, nunca o valor em centavos.
-- =============================================================================

ALTER TABLE public.merchants
  ADD COLUMN IF NOT EXISTS delivery_regions jsonb NOT NULL DEFAULT '[
    {"name":"Centro","fee_cents":0,"active":false},
    {"name":"Zona Norte","fee_cents":0,"active":false},
    {"name":"Zona Sul","fee_cents":0,"active":false},
    {"name":"Zona Leste","fee_cents":0,"active":false},
    {"name":"Zona Oeste","fee_cents":0,"active":false},
    {"name":"Bairro Alto","fee_cents":0,"active":false},
    {"name":"Jardim das Flores","fee_cents":0,"active":false},
    {"name":"Vila Nova","fee_cents":0,"active":false},
    {"name":"Distrito Industrial","fee_cents":0,"active":false},
    {"name":"Região Metropolitana","fee_cents":0,"active":false}
  ]'::jsonb;

ALTER TABLE public.orders
  ADD COLUMN IF NOT EXISTS delivery_zone text;

COMMENT ON COLUMN public.orders.delivery_zone IS
  'Nome da região de entrega escolhida pelo cliente (ou nulo na retirada).';

COMMENT ON COLUMN public.merchants.delivery_regions IS
  'Até 10+ regiões: [{"name":"Centro","fee_cents":500,"active":true}]. Quando nenhuma região ativa é escolhida, usa delivery_fee_cents.';

-- -----------------------------------------------------------------------------
-- Função auxiliar: taxa da região escolhida (fallback = taxa fixa da loja)
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.delivery_fee_cents_for_zone(p_merchant uuid, p_zone text)
RETURNS integer
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $fn$
  SELECT COALESCE(
    (
      SELECT (zone->>'fee_cents')::integer
      FROM public.merchants m
      CROSS JOIN LATERAL jsonb_array_elements(m.delivery_regions) AS zone
      WHERE m.id = p_merchant
        AND lower(btrim(zone->>'name')) = lower(btrim(p_zone))
        AND COALESCE((zone->>'active')::boolean, false)
      LIMIT 1
    ),
    (SELECT COALESCE(delivery_fee_cents, 0) FROM public.merchants WHERE id = p_merchant),
    0
  );
$fn$;

REVOKE ALL ON FUNCTION public.delivery_fee_cents_for_zone(uuid, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.delivery_fee_cents_for_zone(uuid, text) TO anon, authenticated;

-- -----------------------------------------------------------------------------
-- View pública com as regiões ativas (somente nome e preço)
-- -----------------------------------------------------------------------------
DROP VIEW IF EXISTS public.public_stores CASCADE;
CREATE VIEW public.public_stores AS
SELECT
  m.id,
  m.slug,
  m.store_name,
  COALESCE(m.brand_name, m.store_name) AS brand_name,
  m.catalog_item_label,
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
  COALESCE(
    (
      SELECT jsonb_agg(zone ORDER BY ord)
      FROM jsonb_array_elements(m.delivery_regions) WITH ORDINALITY AS t(zone, ord)
      WHERE COALESCE((zone->>'active')::boolean, false)
    ),
    '[]'::jsonb
  ) AS delivery_regions,
  jsonb_build_object(
    'delivery_fee_cents', m.delivery_fee_cents,
    'min_order_cents', m.min_order_cents
  ) AS taxas,
  m.opening_hours,
  m.is_open
FROM public.merchants m
WHERE public.merchant_license_active(m.id);

COMMENT ON VIEW public.public_stores IS
  'Vitrine pública de comércio geral: lojas com licença ativa, regiões de entrega ativas e sem credenciais de pagamento.';

REVOKE ALL ON public.public_stores FROM PUBLIC;
GRANT SELECT ON public.public_stores TO anon, authenticated;

-- -----------------------------------------------------------------------------
-- RPC de reserva: considera a região informada pelo cliente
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
  v_delivery_zone  text := NULLIF(btrim(COALESCE(payload->>'p_delivery_zone', '')), '');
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

  -- Região escolhida pelo cliente substitui a taxa fixa (cálculo no servidor).
  IF v_delivery_type = 'delivery' AND v_delivery_zone IS NOT NULL THEN
    v_fee := public.delivery_fee_cents_for_zone(v_merchant, v_delivery_zone);
  END IF;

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

  IF v_delivery_type = 'delivery' AND v_total >= COALESCE(v_min_order, 0) THEN
    v_total := v_total + COALESCE(v_fee, 0);
  END IF;

  INSERT INTO public.orders (
    id, merchant_id, order_nsu, customer_name, customer_whatsapp, delivery_type,
    address_line, address_number, complement, neighborhood, city, state, zip_code,
    delivery_zone, notes, status, total_cents, expires_at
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
    v_delivery_zone,
    NULLIF(payload->>'p_notes', ''),
    'pending_payment', v_total, v_expires_at
  );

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
    'delivery_fee_cents', CASE WHEN v_delivery_type = 'delivery' THEN COALESCE(v_fee, 0) ELSE 0 END,
    'expires_at', v_expires_at
  );
END;
$fn$;

REVOKE ALL ON FUNCTION public.reserve_order_stock(jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.reserve_order_stock(jsonb) TO anon, authenticated;
