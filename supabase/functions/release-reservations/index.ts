/**
 * BEARTEC COMERCIO PRO CLOUD — Edge Function: release-reservations
 * Assinatura do sistema: 2dfce9de-de4b-57ae-a291-a170c20195cd
 * Projeto Supabase: qjyhapffwdwagkpizlhc
 *
 * Libera reservas de estoque expiradas (pedidos abandonados no checkout).
 * Acesso restrito via header `x-admin-secret` igual à SERVICE ROLE KEY.
 */

import { corsNoContent, corsResponse } from '../_shared/cors.ts';
import { getAdminClient } from '../_shared/supabase.ts';

function secretsEqual(a: string, b: string): boolean {
  if (!a || !b || a.length !== b.length) return false;
  let diff = 0;
  for (let index = 0; index < a.length; index += 1) {
    diff |= a.charCodeAt(index) ^ b.charCodeAt(index);
  }
  return diff === 0;
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

function releasedCount(data: unknown): number {
  if (typeof data === 'number' && Number.isFinite(data)) return data;
  if (Array.isArray(data)) return data.length;
  if (data !== null && typeof data === 'object') {
    const obj = data as Record<string, unknown>;
    const candidate = obj.released ?? obj.count ?? obj.total ?? 0;
    const numeric = typeof candidate === 'number' ? candidate : Number(candidate);
    return Number.isFinite(numeric) ? numeric : 0;
  }
  return 0;
}

Deno.serve(async (req: Request): Promise<Response> => {
  if (req.method === 'OPTIONS') return corsNoContent();
  if (req.method !== 'POST' && req.method !== 'GET') {
    return corsResponse({ success: false, message: 'Método não permitido' }, 405);
  }

  const expected = Deno.env.get('CRON_ADMIN_SECRET') || Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || '';
  const provided = req.headers.get('x-admin-secret') || '';
  if (!expected || !secretsEqual(provided, expected)) {
    return corsResponse({ success: false, message: 'Não autorizado' }, 401);
  }

  try {
    const supabase = getAdminClient();
    const { data, error } = await supabase.rpc('release_expired_reservations');
    if (error) throw error;

    const released = releasedCount(data);
    console.log(`[release-reservations] ${released} reserva(s) liberada(s)`);
    return corsResponse({ released });
  } catch (error) {
    console.error('[release-reservations] erro:', error);
    return corsResponse(
      { success: false, message: errorMessage(error) || 'Falha ao liberar reservas' },
      500,
    );
  }
});
