/**
 * BEARTEC COMERCIO PRO CLOUD — Edge Functions — CORS compartilhado
 * Assinatura do sistema: 2dfce9de-de4b-57ae-a291-a170c20195cd
 * Projeto Supabase: qjyhapffwdwagkpizlhc
 */

/** Headers CORS padrão para todas as Edge Functions públicas. */
export const CORS_HEADERS: Record<string, string> = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers':
    'authorization,content-type,x-api-key,x-admin-secret,origin,x-client-info,apikey',
  'Access-Control-Max-Age': '86400',
};

/** Resposta JSON já com os headers CORS aplicados. */
export function corsResponse(body: unknown, status = 200): Response {
  return new Response(body === undefined ? null : JSON.stringify(body), {
    status,
    headers: {
      ...CORS_HEADERS,
      'Content-Type': 'application/json; charset=utf-8',
    },
  });
}

/** Resposta para preflight (204 sem corpo). */
export function corsNoContent(): Response {
  return new Response(null, { status: 204, headers: CORS_HEADERS });
}
