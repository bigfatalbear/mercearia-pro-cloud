/**
 * BEARTEC COMERCIO PRO CLOUD — Edge Functions — AWS Signature V4 para Cloudflare R2
 * Assinatura do sistema: 2dfce9de-de4b-57ae-a291-a170c20195cd
 * Projeto Supabase: qjyhapffwdwagkpizlhc
 *
 * Gera URLs presignadas de PUT usando apenas Web Crypto (crypto.subtle).
 * Região: 'auto' | Serviço: 's3' | Payload: UNSIGNED-PAYLOAD.
 */

const REGION = 'auto';
const SERVICE = 's3';
const ALGORITHM = 'AWS4-HMAC-SHA256';
const PAYLOAD_HASH = 'UNSIGNED-PAYLOAD';
const EXPIRES_SECONDS = 900;
const DEFAULT_ACCOUNT_ID = '6ee61b5b137e2181e98629d76441734b';

/** Header que o cliente DEVE enviar junto com o PUT presignado. */
export const PRESIGNED_PUT_REQUIRED_HEADERS: Record<string, string> = {
  'x-amz-content-sha256': PAYLOAD_HASH,
};

/** Codificação RFC 3986 exigida pelo SigV4 (encodeURIComponent deixa !'()* de fora). */
function rfc3986(value: string): string {
  return encodeURIComponent(value).replace(/[!'()*]/g, (char) =>
    `%${char.charCodeAt(0).toString(16).toUpperCase()}`,
  );
}

/** Caminho do objeto canônico (cada segmento codificado, barras preservadas). */
function canonicalUri(key: string): string {
  const clean = key.replace(/^\/+/, '');
  if (!clean) throw new Error('Chave do objeto R2 está vazia');
  return `/${clean.split('/').filter(Boolean).map(rfc3986).join('/')}`;
}

function toHex(buffer: ArrayBuffer): string {
  return Array.from(new Uint8Array(buffer))
    .map((byte) => byte.toString(16).padStart(2, '0'))
    .join('');
}

async function hmac(key: ArrayBuffer | Uint8Array, data: string): Promise<ArrayBuffer> {
  const rawKey = key instanceof Uint8Array ? key : new Uint8Array(key);
  const cryptoKey = await crypto.subtle.importKey(
    'raw',
    rawKey,
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  return await crypto.subtle.sign('HMAC', cryptoKey, new TextEncoder().encode(data));
}

async function sha256Hex(data: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(data));
  return toHex(digest);
}

function amzTimestamp(date: Date): { amzDate: string; dateStamp: string } {
  const amzDate = date.toISOString().replace(/[:-]|\.\d{3}/g, '');
  return { amzDate, dateStamp: amzDate.slice(0, 8) };
}

/**
 * Gera a URL presignada para upload PUT no bucket R2.
 *
 * @param key         Chave do objeto, ex.: merchants/<id>/products/<id>.webp
 * @param contentType Tipo MIME que o cliente deve usar no upload (padrão image/webp).
 */
export async function generatePresignedPutUrl(
  key: string,
  contentType = 'image/webp',
): Promise<string> {
  if (typeof contentType !== 'string' || !contentType.trim()) {
    throw new Error('contentType inválido para o upload R2');
  }

  const accountId = Deno.env.get('R2_ACCOUNT_ID') || DEFAULT_ACCOUNT_ID;
  const accessKeyId = Deno.env.get('R2_ACCESS_KEY_ID') || '';
  const secretAccessKey = Deno.env.get('R2_SECRET_ACCESS_KEY') || '';

  if (!accessKeyId || !secretAccessKey) {
    throw new Error('R2_ACCESS_KEY_ID / R2_SECRET_ACCESS_KEY não configurados nos Secrets');
  }

  const host = `${accountId}.r2.cloudflarestorage.com`;
  const uri = canonicalUri(key);
  const { amzDate, dateStamp } = amzTimestamp(new Date());
  const scope = `${dateStamp}/${REGION}/${SERVICE}/aws4_request`;
  const signedHeaders = 'host;x-amz-content-sha256';

  const queryParams: Array<[string, string]> = [
    ['X-Amz-Algorithm', ALGORITHM],
    ['X-Amz-Credential', `${accessKeyId}/${scope}`],
    ['X-Amz-Date', amzDate],
    ['X-Amz-Expires', String(EXPIRES_SECONDS)],
    ['X-Amz-SignedHeaders', signedHeaders],
  ];

  const canonicalQuery = queryParams
    .map(([name, value]) => `${rfc3986(name)}=${rfc3986(value)}`)
    .sort()
    .join('&');

  const canonicalHeaders = `host:${host}\nx-amz-content-sha256:${PAYLOAD_HASH}\n`;

  const canonicalRequest =
    `PUT\n${uri}\n${canonicalQuery}\n${canonicalHeaders}${signedHeaders}\n${PAYLOAD_HASH}`;

  const stringToSign =
    `${ALGORITHM}\n${amzDate}\n${scope}\n${await sha256Hex(canonicalRequest)}`;

  const encoder = new TextEncoder();
  const kDate = await hmac(encoder.encode(`AWS4${secretAccessKey}`), dateStamp);
  const kRegion = await hmac(kDate, REGION);
  const kService = await hmac(kRegion, SERVICE);
  const kSigning = await hmac(kService, 'aws4_request');
  const signature = toHex(await hmac(kSigning, stringToSign));

  return `https://${host}${uri}?${canonicalQuery}&X-Amz-Signature=${signature}`;
}
