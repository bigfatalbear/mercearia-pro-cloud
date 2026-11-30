/**
 * BEARTEC COMERCIO PRO CLOUD — Edge Function: r2-presigned-url
 * Assinatura do sistema: 2dfce9de-de4b-57ae-a291-a170c20195cd
 * Projeto Supabase: qjyhapffwdwagkpizlhc
 *
 * Emite URLs presignadas (PUT, 15 minutos) para upload direto de imagens
 * no bucket R2. As credenciais nunca saem do servidor.
 */

import { corsNoContent, corsResponse } from '../_shared/cors.ts';
import {
  generatePresignedPutUrl,
  PRESIGNED_PUT_REQUIRED_HEADERS,
} from '../_shared/sigv4.ts';

const DEFAULT_PUBLIC_DOMAIN = 'https://pub-6209fd43ea2b4291995c20a244fc8f05.r2.dev';
const DEFAULT_BUCKET = 'mercearia-pro-cloud';
const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

interface PresignedRequestBody {
  merchantId?: string;
  kind?: string;
  productId?: string;
  contentType?: string;
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

async function readBody(req: Request): Promise<PresignedRequestBody> {
  const text = await req.text();
  if (!text.trim()) return {};
  try {
    const parsed = JSON.parse(text);
    if (parsed === null || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
    return parsed as PresignedRequestBody;
  } catch {
    throw new Error('Corpo da requisição não é um JSON válido');
  }
}

Deno.serve(async (req: Request): Promise<Response> => {
  if (req.method === 'OPTIONS') return corsNoContent();
  if (req.method !== 'POST') {
    return corsResponse({ success: false, message: 'Método não permitido' }, 405);
  }

  try {
    const body = await readBody(req);
    const merchantId = (body.merchantId || '').trim();
    if (!UUID_REGEX.test(merchantId)) {
      return corsResponse({ success: false, message: 'merchantId inválido (UUID esperado)' }, 400);
    }

    const kind = (body.kind || '').trim().toLowerCase();
    if (kind !== 'product' && kind !== 'logo') {
      return corsResponse({ success: false, message: "kind deve ser 'product' ou 'logo'" }, 400);
    }

    const contentType = (body.contentType || 'image/webp').trim() || 'image/webp';

    let key: string;
    if (kind === 'logo') {
      key = `merchants/${merchantId}/brand/logo.webp`;
    } else {
      const productId = (body.productId || '').trim();
      if (!productId) {
        return corsResponse(
          { success: false, message: 'productId é obrigatório para kind=product' },
          400,
        );
      }
      key = `merchants/${merchantId}/products/${productId}.webp`;
    }

    const uploadUrl = await generatePresignedPutUrl(key, contentType);
    const publicDomain = (Deno.env.get('R2_PUBLIC_DOMAIN') || DEFAULT_PUBLIC_DOMAIN).replace(
      /\/+$/,
      '',
    );

    // O bucket é usado para documentação/auditoria; a URL presignada já embute account + key.
    const bucket = (Deno.env.get('R2_BUCKET') || DEFAULT_BUCKET).trim();
    console.log(`[r2-presigned-url] bucket=${bucket} key=${key}`);

    return corsResponse({
      uploadUrl,
      publicUrl: `${publicDomain}/${key}`,
      key,
      requiredHeaders: { ...PRESIGNED_PUT_REQUIRED_HEADERS, 'Content-Type': contentType },
      expiresIn: 900,
    });
  } catch (error) {
    console.error('[r2-presigned-url] erro:', error);
    return corsResponse(
      { success: false, message: errorMessage(error) || 'Falha ao gerar URL de upload' },
      500,
    );
  }
});
