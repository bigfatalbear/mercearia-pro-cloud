/** BEARTEC COMERCIO PRO CLOUD · cliente Supabase · 2dfce9de-de4b-57ae-a291-a170c20195cd */
import { createClient } from '@supabase/supabase-js';
import { SUPABASE_ANON_KEY, SUPABASE_URL } from './config';

/**
 * Sem secrets no build (VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY vazios),
 * createClient('', '') lança erro e derruba o app inteiro — inclusive a
 * landing e a vitrine pública. Com placeholder, o app abre e as leituras
 * públicas usam o fallback estático (core/staticCatalog.ts); admin/login
 * continuam exigindo o Supabase real e falham de forma controlada.
 */
export const SUPABASE_CONFIGURED = Boolean(SUPABASE_URL && SUPABASE_ANON_KEY);

export const supabase = createClient(
  SUPABASE_CONFIGURED ? SUPABASE_URL : 'https://placeholder.supabase.co',
  SUPABASE_CONFIGURED ? SUPABASE_ANON_KEY : 'placeholder-anon-key',
  {
    auth: {
      persistSession: true,
      autoRefreshToken: SUPABASE_CONFIGURED,
      detectSessionInUrl: true,
      storageKey: 'mercearia_pro_cloud_auth',
    },
    realtime: {
      params: { eventsPerSecond: 20 },
    },
  },
);

export const FUNCTIONS_URL = `${SUPABASE_URL}/functions/v1`;
