-- =============================================================================
-- BEARTEC COMERCIO PRO CLOUD — migration 0002
-- Assinatura do sistema (UUID v5): 2dfce9de-de4b-57ae-a291-a170c20195cd
--
-- 1) Credenciais InfinitePay por lojista (multitenant real de pagamentos).
-- 2) Ampliação do escopo de mercearia para comércio geral.
-- 3) Personalização da marca e do nome do item do catálogo pelo comerciante.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. Colunas novas em merchants
-- -----------------------------------------------------------------------------
ALTER TABLE public.merchants
  ADD COLUMN IF NOT EXISTS infinite_api_key       text,
  ADD COLUMN IF NOT EXISTS payment_configured_at  timestamptz,
  ADD COLUMN IF NOT EXISTS brand_name             text,
  ADD COLUMN IF NOT EXISTS catalog_item_label     text DEFAULT 'produto';

DO $block$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'merchants_catalog_item_label_check' AND conrelid = 'public.merchants'::regclass
  ) THEN
    ALTER TABLE public.merchants
      ADD CONSTRAINT merchants_catalog_item_label_check
      CHECK (catalog_item_label IN ('produto', 'serviço', 'item', 'peça'));
  END IF;
END
$block$;

COMMENT ON COLUMN public.merchants.infinite_api_key IS
  'API Key InfinitePay do lojista (inchk_...). Usada somente na Edge Function create-checkout; nunca exposta na vitrine.';
COMMENT ON COLUMN public.merchants.brand_name IS
  'Nome da marca personalizada pelo comerciante; quando nulo, usa store_name.';
COMMENT ON COLUMN public.merchants.catalog_item_label IS
  'Nome do item do catálogo (produto, serviço, item ou peça) definido pelo comerciante.';

-- -----------------------------------------------------------------------------
-- 2. Novos nichos (comércio geral)
-- -----------------------------------------------------------------------------
ALTER TABLE public.merchants DROP CONSTRAINT IF EXISTS merchants_niche_check;
ALTER TABLE public.merchants
  ADD CONSTRAINT merchants_niche_check
  CHECK (niche IN (
    'mercearia', 'hortifruti', 'acougue', 'padaria', 'adega', 'petshop',
    'comercio_geral', 'roupas', 'farmacia', 'beleza', 'moveis',
    'eletronicos', 'servicos', 'escola', 'academia', 'auto', 'imobiliaria'
  ));

-- -----------------------------------------------------------------------------
-- 3. Categorias padrão para todos os nichos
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
    WHEN 'mercearia'      THEN ARRAY['Alimentos', 'Bebidas', 'Limpeza', 'Higiene', 'Padaria', 'Congelados']
    WHEN 'hortifruti'     THEN ARRAY['Frutas', 'Verduras', 'Legumes', 'Temperos', 'Orgânicos', 'Sucos']
    WHEN 'acougue'        THEN ARRAY['Bovinos', 'Suínos', 'Aves', 'Peixes', 'Frios', 'Embutidos']
    WHEN 'padaria'        THEN ARRAY['Pães', 'Bolos', 'Doces', 'Salgados', 'Café', 'Confeitaria']
    WHEN 'adega'          THEN ARRAY['Vinhos', 'Cervejas', 'Destilados', 'Refrigerantes', 'Águas', 'Sucos']
    WHEN 'petshop'        THEN ARRAY['Cães', 'Gatos', 'Aves', 'Higiene', 'Acessórios', 'Agro']
    WHEN 'comercio_geral' THEN ARRAY['Destaques', 'Utilidades', 'Casa', 'Escritório', 'Presentes', 'Outros']
    WHEN 'roupas'         THEN ARRAY['Masculino', 'Feminino', 'Infantil', 'Calçados', 'Acessórios', 'Promoções']
    WHEN 'farmacia'       THEN ARRAY['Medicamentos', 'Genéricos', 'Vitamins', 'Higiene', 'Beleza', 'Saúde']
    WHEN 'beleza'         THEN ARRAY['Cabelo', 'Unhas', 'Maquiagem', 'Skincare', 'Perfumes', 'Tratamentos']
    WHEN 'moveis'         THEN ARRAY['Sala', 'Quarto', 'Cozinha', 'Escritório', 'Decoração', 'Ofertas']
    WHEN 'eletronicos'    THEN ARRAY['Celulares', 'Computadores', 'Áudio', 'TV e Vídeo', 'Acessórios', 'Garantias']
    WHEN 'servicos'       THEN ARRAY['Consultoria', 'Instalação', 'Manutenção', 'Design', 'Desenvolvimento', 'Pacotes']
    WHEN 'escola'         THEN ARRAY['Cursos', 'Material', 'Livros', 'Oficinas', 'Mensalidades', 'Extras']
    WHEN 'academia'       THEN ARRAY['Musculação', 'Cardio', 'Aulas', 'Personal', 'Suplementos', 'Planos']
    WHEN 'auto'           THEN ARRAY['Peças', 'Serviços', 'Lubrificantes', 'Pneus', 'Acessórios', 'Oficina']
    WHEN 'imobiliaria'    THEN ARRAY['Aluguel', 'Venda', 'Imóveis Novos', 'Terrenos', 'Condomínios', 'Documentação']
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

-- -----------------------------------------------------------------------------
-- 4. View pública com marca e rótulo do catálogo (sem credenciais de pagamento)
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
  jsonb_build_object(
    'delivery_fee_cents', m.delivery_fee_cents,
    'min_order_cents', m.min_order_cents
  ) AS taxas,
  m.opening_hours,
  m.is_open
FROM public.merchants m
WHERE public.merchant_license_active(m.id);

COMMENT ON VIEW public.public_stores IS
  'Vitrine pública de comércio geral: somente lojas com licença ativa; sem infinite_tag, infinite_api_key ou dados internos.';

REVOKE ALL ON public.public_stores FROM PUBLIC;
GRANT SELECT ON public.public_stores TO anon, authenticated;
