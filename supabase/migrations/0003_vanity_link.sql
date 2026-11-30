-- =============================================================================
-- BEARTEC COMERCIO PRO CLOUD — migration 0003
-- Assinatura do sistema (UUID v5): 2dfce9de-de4b-57ae-a291-a170c20195cd
--
-- Link da vitrine personalizado pelo lojista:
--   * share_message       -> texto usado ao compartilhar no WhatsApp
--   * storefront_base_url -> base da URL (preparação para domínio próprio;
--                            quando nula, usa a origem do PWA)
--   * check_slug_available -> validação de disponibilidade do slug vanity
-- =============================================================================

ALTER TABLE public.merchants
  ADD COLUMN IF NOT EXISTS share_message        text,
  ADD COLUMN IF NOT EXISTS storefront_base_url text;

COMMENT ON COLUMN public.merchants.share_message IS
  'Texto personalizado do convite enviado ao cliente junto com o link da vitrine.';
COMMENT ON COLUMN public.merchants.storefront_base_url IS
  'Base da URL da vitrine (ex.: https://minhaloja.com). Nula = origem do PWA. Preparado para roteamento por domínio próprio.';

CREATE OR REPLACE FUNCTION public.check_slug_available(p_slug text, p_merchant uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $fn$
  SELECT NOT EXISTS (
    SELECT 1 FROM public.merchants m
    WHERE m.slug = lower(btrim(p_slug)) AND m.id <> p_merchant
  );
$fn$;

COMMENT ON FUNCTION public.check_slug_available(text, uuid) IS
  'Retorna true quando o slug vanity está disponível para o lojista informado.';

REVOKE ALL ON FUNCTION public.check_slug_available(text, uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.check_slug_available(text, uuid) TO anon, authenticated;
