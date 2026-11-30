-- =============================================================================
-- BEARTEC COMERCIO PRO CLOUD — migration 0005
-- Assinatura do sistema (UUID v5): 2dfce9de-de4b-57ae-a291-a170c20195cd
--
-- Resolve o slug da loja a partir do hostname (subdomínio pages.dev ou domínio
-- próprio), permitindo que a vitrine abra direto no endereço personalizado.
-- =============================================================================

CREATE OR REPLACE FUNCTION public.resolve_store_by_hostname(p_hostname text)
RETURNS text
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $fn$
  SELECT slug
  FROM public.merchants
  WHERE storefront_base_url IS NOT NULL
    AND lower(
      split_part(
        regexp_replace(btrim(storefront_base_url), '^https?://', ''),
        '/', 1
      )
    ) = lower(btrim(p_hostname))
    AND public.merchant_license_active(id)
  LIMIT 1;
$fn$;

COMMENT ON FUNCTION public.resolve_store_by_hostname(text) IS
  'Retorna o slug da loja cujo domínio base corresponde ao hostname informado.';

REVOKE ALL ON FUNCTION public.resolve_store_by_hostname(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.resolve_store_by_hostname(text) TO anon, authenticated;
