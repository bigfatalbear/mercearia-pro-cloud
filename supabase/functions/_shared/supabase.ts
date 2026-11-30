/**
 * BEARTEC COMERCIO PRO CLOUD — Edge Functions — cliente Supabase (service role)
 * Assinatura do sistema: 2dfce9de-de4b-57ae-a291-a170c20195cd
 * Projeto Supabase: qjyhapffwdwagkpizlhc
 *
 * A service role key NUNCA deve ser exposta ao navegador.Este módulo só é
 * importado por Edge Functions (executadas no servidor do Supabase).
 */

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const DEFAULT_SUPABASE_URL = 'https://qjyhapffwdwagkpizlhc.supabase.co';

/**
 * Cria (a cada chamada) um cliente admin com a SERVICE ROLE KEY.
 * Lança erro explícito caso o segredo não esteja configurado.
 */
export function getAdminClient() {
  const url = (Deno.env.get('SUPABASE_URL') || DEFAULT_SUPABASE_URL).replace(/\/+$/, '');
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || '';

  if (!serviceRoleKey) {
    throw new Error('SUPABASE_SERVICE_ROLE_KEY não configurada nos Secrets do Supabase');
  }

  return createClient(url, serviceRoleKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
      detectSessionInUrl: false,
    },
  });
}

/** URL base do projeto (usada para montar a URL do webhook). */
export function getSupabaseUrl(): string {
  return (Deno.env.get('SUPABASE_URL') || DEFAULT_SUPABASE_URL).replace(/\/+$/, '');
}
