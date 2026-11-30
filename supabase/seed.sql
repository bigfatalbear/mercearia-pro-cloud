-- =============================================================================
-- BEARTEC COMERCIO PRO CLOUD — seed
-- Assinatura do sistema (UUID v5): 2dfce9de-de4b-57ae-a291-a170c20195cd
-- Project ref Supabase: qjyhapffwdwagkpizlhc
-- Aplicar DEPOIS de migrations/0001_init.sql.
-- =============================================================================

-- Configuração única da plataforma (linha única garantida por id boolean = true).
-- Os quatro caminhos de armazenamento documentados:
--   mediaProducts   -> Cloudflare R2: merchants/{merchant_id}/products/{product_id}.webp
--   mediaLogo       -> Cloudflare R2: merchants/{merchant_id}/brand/logo.webp
--   offlineIndexedDb-> IndexedDB: mercearia_pro_cloud_db (grupo de cache offline do PWA)
--   desktopLocalDir -> Desktop/Electron: ./data/mercearia-pro-cloud/
INSERT INTO public.platform_settings (storage_paths)
VALUES (
  '{
    "mediaProducts": "merchants/{merchant_id}/products/{product_id}.webp",
    "mediaLogo": "merchants/{merchant_id}/brand/logo.webp",
    "offlineIndexedDb": "mercearia_pro_cloud_db",
    "desktopLocalDir": "./data/mercearia-pro-cloud/"
  }'::jsonb
)
ON CONFLICT (id) DO UPDATE
   SET storage_paths = EXCLUDED.storage_paths,
       updated_at = now();

-- -----------------------------------------------------------------------------
-- Como promover um usuário existente a administrador da plataforma:
-- Substitua <auth-uuid> pelo id real em auth.users (não inserir user_id fake).
--
--   INSERT INTO public.platform_admins(user_id) VALUES ('<auth-uuid>');
--
-- Somente administradores podem ler platform_settings, platform_admins,
-- platform_secrets e license_payments, e chamar activate_license /
-- confirm_order_payment / release_expired_reservations via service_role.
-- -----------------------------------------------------------------------------
