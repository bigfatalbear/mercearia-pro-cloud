/**
 * BEARTEC COMERCIO PRO CLOUD — Edge Function: provision-subdomain
 * Assinatura do sistema: 2dfce9de-de4b-57ae-a291-a170c20195cd
 *
 * Cria o projeto Cloudflare Pages do lojista (subdomínio *.pages.dev gratuito)
 * e dispara o GitHub Actions que faz o upload do build.
 */

import { corsNoContent, corsResponse } from '../_shared/cors.ts';
import { getAdminClient } from '../_shared/supabase.ts';

const CF_API = 'https://api.cloudflare.com/client/v4';
const GH_REPO = 'bigfatalbear/mercearia-pro-cloud';

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

function slugify(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40);
}

async function cloudflare(pathname: string, options: RequestInit = {}): Promise<Record<string, unknown>> {
  const token = Deno.env.get('CLOUDFLARE_API_TOKEN') || '';
  const response = await fetch(`${CF_API}${pathname}`, {
    ...options,
    headers: {
      Authorization: `Bearer ${token}`,
      ...(options.body && !(options.body instanceof FormData) ? { 'Content-Type': 'application/json' } : {}),
      ...(options.headers || {}),
    },
  });
  const text = await response.text();
  let json: Record<string, unknown> = {};
  try {
    json = JSON.parse(text) as Record<string, unknown>;
  } catch {
    json = {};
  }
  if (!response.ok || json.success === false) {
    const errors = Array.isArray(json.errors) ? json.errors : [];
    const detail = errors.map((error) => String((error as Record<string, unknown>).message ?? '')).join(' | ');
    throw new Error(detail || `Cloudflare HTTP ${response.status}`);
  }
  return json;
}

Deno.serve(async (req: Request): Promise<Response> => {
  if (req.method === 'OPTIONS') return corsNoContent();
  if (req.method !== 'POST') {
    return corsResponse({ success: false, message: 'Método não permitido' }, 405);
  }

  try {
    const authHeader = req.headers.get('Authorization') || '';
    if (!authHeader.toLowerCase().startsWith('bearer ')) {
      return corsResponse({ success: false, message: 'Autenticação necessária' }, 401);
    }
    const supabase = getAdminClient();
    const { data: userData, error: userError } = await supabase.auth.getUser(authHeader.replace(/^Bearer\s+/i, ''));
    if (userError || !userData.user) {
      return corsResponse({ success: false, message: 'Sessão inválida' }, 401);
    }

    const text = await req.text();
    const body = text.trim() ? JSON.parse(text) as Record<string, unknown> : {};
    const merchantId = String(body.merchantId || '');
    if (!merchantId || merchantId !== userData.user.id) {
      return corsResponse({ success: false, message: 'Lojista não autorizado' }, 403);
    }

    const { data: merchant, error: merchantError } = await supabase
      .from('merchants')
      .select('id, slug, store_name')
      .eq('id', merchantId)
      .maybeSingle();
    if (merchantError) throw merchantError;
    if (!merchant) return corsResponse({ success: false, message: 'Lojista não encontrado' }, 404);

    const account = Deno.env.get('CLOUDFLARE_ACCOUNT_ID') || '';
    if (!account) throw new Error('CLOUDFLARE_ACCOUNT_ID não configurado');
    const projectName = `mercearia-${slugify(String(merchant.slug))}`;

    let subdomain = `${projectName}.pages.dev`;
    const created = await cloudflare(`/accounts/${account}/pages/projects`, {
      method: 'POST',
      body: JSON.stringify({ name: projectName, production_branch: 'main' }),
    }).catch(async (error: Error) => {
      if (String(error.message).includes('already exists')) return null;
      throw error;
    });
    if (created && typeof created.result === 'object' && created.result !== null) {
      subdomain = String((created.result as Record<string, unknown>).subdomain || subdomain);
    }

    const { error: updateError } = await supabase
      .from('merchants')
      .update({ storefront_base_url: `https://${subdomain}` })
      .eq('id', merchantId);
    if (updateError) throw updateError;

    const ghToken = Deno.env.get('GH_TOKEN') || '';
    if (!ghToken) throw new Error('GH_TOKEN não configurado nos Secrets');
    const dispatch = await fetch(`https://api.github.com/repos/${GH_REPO}/dispatches`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${ghToken}`,
        Accept: 'application/vnd.github+json',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        event_type: 'provision-store',
        client_payload: { slug: merchant.slug },
      }),
    });
    if (!dispatch.ok && dispatch.status !== 204) {
      throw new Error(`Falha ao disparar deploy (GitHub ${dispatch.status})`);
    }

    return corsResponse({
      success: true,
      url: `https://${subdomain}`,
      message: 'Subdomínio criado. O deploy termina em instantes.',
    });
  } catch (error) {
    console.error('[provision-subdomain] erro:', error);
    return corsResponse({ success: false, message: errorMessage(error) || 'Falha ao criar subdomínio' }, 500);
  }
});
