/** BEARTEC COMERCIO PRO CLOUD · cliente Supabase · 2dfce9de-de4b-57ae-a291-a170c20195cd */
import { createClient } from '@supabase/supabase-js';
import { SUPABASE_ANON_KEY, SUPABASE_URL } from './config';

export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: true,
    storageKey: 'mercearia_pro_cloud_auth',
  },
  realtime: {
    params: { eventsPerSecond: 20 },
  },
});

export const FUNCTIONS_URL = `${SUPABASE_URL}/functions/v1`;
