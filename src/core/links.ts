/** BEARTEC COMERCIO PRO CLOUD · links personalizados da vitrine · 2dfce9de-de4b-57ae-a291-a170c20195cd */

/** Monta o link público da loja. Se houver base própria, usa-a; senão usa a origem do PWA. */
export function storefrontUrl(slug: string, baseUrl?: string | null): string {
  const fallback = `${window.location.origin}${window.location.pathname}`;
  const base = (baseUrl?.trim() || fallback).replace(/\/+$/, '');
  return `${base}/#/loja/${encodeURIComponent(slug)}`;
}

export function defaultShareMessage(storeName: string): string {
  return `Olá! Confira a vitrine da ${storeName}: `;
}

export function buildShareMessage(message: string | null, storeName: string, url: string): string {
  const text = message?.trim() || defaultShareMessage(storeName);
  return `${text}${url}`;
}

export function whatsappShareUrl(message: string): string {
  return `https://wa.me/?text=${encodeURIComponent(message)}`;
}
