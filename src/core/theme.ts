/** BEARTEC COMERCIO PRO CLOUD · tema dinâmico via CSS Variables · 2dfce9de-de4b-57ae-a291-a170c20195cd */
import type { PublicStore } from './types';

export interface BrandColors {
  primary: string;
  accent: string;
  tone: string;
}

export function applyBrand(colors: Partial<BrandColors>): void {
  const root = document.documentElement;
  if (colors.primary) root.style.setProperty('--brand-primary', colors.primary);
  if (colors.accent) root.style.setProperty('--brand-accent', colors.accent);
  if (colors.tone) root.style.setProperty('--brand-tone', colors.tone);
  const meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
  if (meta && colors.primary) meta.content = colors.primary;
}

export function applyStoreBrand(store: PublicStore | null): void {
  if (!store) {
    applyBrand({ primary: '#16a34a', accent: '#f59e0b', tone: '#ffffff' });
    return;
  }
  applyBrand({
    primary: store.primary_color,
    accent: store.accent_color,
    tone: store.background_tone,
  });
}

export function readableText(hex: string): string {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return '#ffffff';
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luminance > 0.6 ? '#111827' : '#ffffff';
}
