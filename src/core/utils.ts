/** BEARTEC COMERCIO PRO CLOUD · utilitários · 2dfce9de-de4b-57ae-a291-a170c20195cd */

export function formatBRL(cents: number): string {
  return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(cents / 100);
}

export function formatWhatsapp(raw: string): string {
  return raw.replace(/\D/g, '');
}

export function whatsappLink(phone: string, message: string): string {
  return `https://wa.me/${formatWhatsapp(phone)}?text=${encodeURIComponent(message)}`;
}

export function slugify(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
}

export function daysLeft(dateIso: string | null): number {
  if (!dateIso) return 0;
  const diff = new Date(dateIso).getTime() - Date.now();
  return Math.max(0, Math.ceil(diff / 86_400_000));
}

export function isLicenseActive(status: string, trialEnds: string, expires: string | null): boolean {
  const now = Date.now();
  if (status === 'active' && expires && new Date(expires).getTime() > now) return true;
  if (status === 'trial' && new Date(trialEnds).getTime() > now) return true;
  return false;
}

export function parseJson<T>(value: string | null | undefined, fallback: T): T {
  if (!value) return fallback;
  try {
    return JSON.parse(value) as T;
  } catch {
    return fallback;
  }
}

export function uuid(): string {
  return crypto.randomUUID();
}

export function classNames(...values: Array<string | false | null | undefined>): string {
  return values.filter(Boolean).join(' ');
}

export function truncate(value: string, max: number): string {
  return value.length > max ? `${value.slice(0, max - 1)}…` : value;
}
