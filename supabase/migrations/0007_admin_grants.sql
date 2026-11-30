-- =============================================================================
-- BEARTEC COMERCIO PRO CLOUD — migration 0007
-- Assinatura do sistema (UUID v5): 2dfce9de-de4b-57ae-a291-a170c20195cd
--
-- Libera o acesso de leitura/escrita das tabelas do painel super-admin ao role
-- authenticated. O RLS continua restrito a is_platform_admin(auth.uid()).
-- =============================================================================

GRANT SELECT ON TABLE public.platform_settings TO authenticated;
GRANT SELECT ON TABLE public.platform_admins TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.platform_secrets TO authenticated;
GRANT SELECT ON TABLE public.license_payments TO authenticated;
