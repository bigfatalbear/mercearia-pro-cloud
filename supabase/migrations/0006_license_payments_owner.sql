-- =============================================================================
-- BEARTEC COMERCIO PRO CLOUD — migration 0006
-- Assinatura do sistema (UUID v5): 2dfce9de-de4b-57ae-a291-a170c20195cd
--
-- O lojista precisa consultar o histórico/status dos próprios pagamentos de
-- licença na tela de renovação, sem expor os pagamentos dos demais lojistas.
-- =============================================================================

DROP POLICY IF EXISTS license_payments_owner_select ON public.license_payments;
CREATE POLICY license_payments_owner_select ON public.license_payments
  FOR SELECT USING (merchant_id = auth.uid());

GRANT SELECT ON public.license_payments TO authenticated;

COMMENT ON POLICY license_payments_owner_select ON public.license_payments IS
  'Lojista lê somente os próprios pagamentos de licença; admins continuam com a policy admin_all.';
