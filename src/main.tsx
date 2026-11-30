/** BEARTEC COMERCIO PRO CLOUD · ponto de entrada PWA · 2dfce9de-de4b-57ae-a291-a170c20195cd */
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import { resolveStoreByHostname } from './core/api';
import './styles.css';

/** Em subdomínio próprio, abre a vitrine da loja correspondente ao hostname. */
async function resolveStorefront(): Promise<void> {
  if (window.location.hash) return;
  const host = window.location.hostname;
  if (!host || host.endsWith('github.io') || host === 'localhost' || host.endsWith('.localhost')) return;
  let slug = await resolveStoreByHostname(host).catch(() => null);
  if (!slug) {
    const match = host.match(/^mercearia-(.+)\.pages\.dev$/);
    if (match) slug = match[1];
  }
  if (slug) window.location.hash = `#/loja/${slug}`;
}

function registerServiceWorker() {
  if (!('serviceWorker' in navigator)) return;
  window.addEventListener('load', () => {
    void navigator.serviceWorker.register('./sw.js?v=2').catch(() => undefined);
  });
}

async function patchManifest() {
  const link = document.querySelector<HTMLLinkElement>('link[rel="manifest"]');
  if (!link) return;
  try {
    const response = await fetch('./manifest.webmanifest');
    const manifest = (await response.json()) as Record<string, unknown>;
    const styles = getComputedStyle(document.documentElement);
    const primary = styles.getPropertyValue('--brand-primary').trim() || '#16a34a';
    const storeName = sessionStorage.getItem('mercearia_pro_cloud_store_name');
    const base = new URL('./', document.baseURI).href;
    const icons = Array.isArray(manifest.icons)
      ? (manifest.icons as Array<Record<string, unknown>>).map((icon) => ({
          ...icon,
          src: new URL(String(icon.src || ''), base).href,
        }))
      : manifest.icons;
    const patched = {
      ...manifest,
      name: storeName ? `${storeName} — BEARTEC COMERCIO PRO CLOUD` : manifest.name,
      short_name: storeName ? storeName.slice(0, 16) : manifest.short_name,
      start_url: base,
      scope: base,
      icons,
      theme_color: primary,
      description: `Vitrine digital de ${storeName ?? 'comércio local'} · 2dfce9de-de4b-57ae-a291-a170c20195cd`,
    };
    link.href = URL.createObjectURL(new Blob([JSON.stringify(patched)], { type: 'application/manifest+json' }));
  } catch {
    /* mantém o manifest estático */
  }
}

void resolveStorefront().finally(() => {
  if (!window.location.hash) window.location.hash = '#/';
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <App />
    </StrictMode>,
  );
  registerServiceWorker();
  void patchManifest();
  window.addEventListener('hashchange', () => void patchManifest());
});
