/** BEARTEC COMERCIO PRO CLOUD · compressão WebP no navegador + upload R2 · 2dfce9de-de4b-57ae-a291-a170c20195cd */
import { supabase } from './supabase';

export interface UploadResult {
  uploadUrl: string;
  publicUrl: string;
  key: string;
}

async function encodeWebP(bitmap: ImageBitmap, width: number, height: number, quality: number): Promise<Blob> {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D indisponível neste navegador.');
  ctx.drawImage(bitmap, 0, 0, width, height);
  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error('Falha ao comprimir imagem.'))),
      'image/webp',
      quality,
    );
  });
}

/**
 * Redimensiona proporcionalmente e comprime em WebP.
 * Produtos: até 600x600, alvo 30–65 KB. Logo: até 200x200, alvo < 15 KB.
 */
export async function compressToWebP(
  file: File,
  options: { maxDimension?: number; maxBytes?: number; quality?: number } = {},
): Promise<Blob> {
  const maxDimension = options.maxDimension ?? 600;
  const maxBytes = options.maxBytes ?? 65_000;
  let quality = options.quality ?? 0.78;
  const bitmap = await createImageBitmap(file);
  try {
    const ratio = Math.min(1, maxDimension / Math.max(bitmap.width, bitmap.height));
    const width = Math.max(1, Math.round(bitmap.width * ratio));
    const height = Math.max(1, Math.round(bitmap.height * ratio));
    let blob = await encodeWebP(bitmap, width, height, quality);
    for (let attempt = 0; attempt < 8 && blob.size > maxBytes && quality > 0.32; attempt += 1) {
      quality = Math.max(0.32, quality - 0.07);
      blob = await encodeWebP(bitmap, width, height, quality);
    }
    return blob;
  } finally {
    bitmap.close();
  }
}

export async function uploadWebP(
  file: File,
  merchantId: string,
  kind: 'product' | 'logo',
  productId?: string,
): Promise<UploadResult> {
  const isLogo = kind === 'logo';
  const blob = await compressToWebP(file, {
    maxDimension: isLogo ? 200 : 600,
    maxBytes: isLogo ? 15_000 : 65_000,
    quality: isLogo ? 0.72 : 0.78,
  });
  const { data, error } = await supabase.functions.invoke('r2-presigned-url', {
    body: { merchantId, kind, productId: productId ?? null },
  });
  if (error) throw new Error(error.message || 'Falha ao gerar URL de upload.');
  const payload = data as UploadResult;
  const response = await fetch(payload.uploadUrl, {
    method: 'PUT',
    headers: { 'Content-Type': 'image/webp' },
    body: blob,
  });
  if (!response.ok) throw new Error(`Falha no upload da imagem (${response.status}).`);
  return payload;
}
