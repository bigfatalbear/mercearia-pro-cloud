/** BEARTEC COMERCIO PRO CLOUD · shells de navegação · 2dfce9de-de4b-57ae-a291-a170c20195cd */
import type { ReactNode } from 'react';
import { Boxes, ClipboardList, LayoutDashboard, LogOut, Package, Settings as SettingsIcon, ShieldCheck, Store as StoreIcon } from 'lucide-react';
import { Link, navigate, useRoute } from '@/core/router';
import type { Merchant, PublicStore } from '@/core/types';
import { classNames } from '@/core/utils';
import { Monogram } from './ui';
import { TrialBar } from './TrialBar';
import { SYSTEM_NAME, SUPPORT_BUTTON_LABEL, SYSTEM_SIGNATURE_UUID } from '@/core/config';
import { useAuth, useIsPlatformAdmin } from '@/core/hooks';

const NAV = [
  { to: '/painel', label: 'Painel', icon: LayoutDashboard },
  { to: '/produtos', label: 'Produtos', icon: Package },
  { to: '/estoque', label: 'Estoque', icon: Boxes },
  { to: '/pedidos', label: 'Pedidos', icon: ClipboardList },
  { to: '/configuracoes', label: 'Configurações', icon: SettingsIcon },
  { to: '/admin', label: 'Admin', icon: ShieldCheck },
];

interface AppShellProps {
  merchant: Merchant;
  title: string;
  children: ReactNode;
}

export function AppShell({ merchant, title, children }: AppShellProps) {
  const route = useRoute();
  const { signOut } = useAuth();
  const isAdmin = useIsPlatformAdmin();
  return (
    <div className="min-h-screen bg-gray-50 pb-24">
      <TrialBar merchant={merchant} />
      <header className="sticky top-0 z-30 border-b border-gray-100 bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center gap-3 px-4 py-3">
          <Monogram name={merchant.store_name} size={38} />
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-bold text-gray-900">{merchant.store_name}</p>
            <p className="text-[11px] text-gray-400">{SYSTEM_NAME}</p>
          </div>
          <Link to={`/loja/${merchant.slug}`} className="btn-ghost !px-3 !py-2" title="Ver vitrine">
            <StoreIcon size={16} />
          </Link>
          <button
            type="button"
            onClick={() => void signOut().then(() => navigate('/'))}
            className="rounded-xl p-2 text-gray-400 hover:bg-gray-100 hover:text-gray-700"
            title="Sair"
          >
            <LogOut size={18} />
          </button>
        </div>
        <nav className="scrollbar-hide mx-auto flex max-w-6xl gap-1 overflow-x-auto px-3 pb-2">
          {NAV.filter((item) => item.to !== '/admin' || isAdmin).map(({ to, label, icon: Icon }) => (
            <Link
              key={to}
              to={to}
              className={classNames(
                'flex shrink-0 items-center gap-2 rounded-xl px-3 py-2 text-xs font-semibold transition',
                route.path === to ? 'bg-brand-primary text-white' : 'text-gray-500 hover:bg-gray-100',
              )}
            >
              <Icon size={15} />
              {label}
            </Link>
          ))}
          {merchant.subscription_status !== 'trial' && (
            <Link to="/renovar" className="flex shrink-0 items-center gap-2 rounded-xl px-3 py-2 text-xs font-semibold text-gray-500 hover:bg-gray-100">
              Licença
            </Link>
          )}
        </nav>
      </header>
      <main className="mx-auto max-w-6xl px-4 py-6">
        <h1 className="mb-5 text-2xl font-black tracking-tight text-gray-900">{title}</h1>
        {children}
      </main>
      <footer className="mx-auto max-w-6xl px-4 pb-8 text-center text-xs text-gray-400">
        {SYSTEM_NAME} · UUID {SYSTEM_SIGNATURE_UUID} ·{' '}
        {isAdmin && (
          <>
            <Link to="/admin" className="underline">Admin da plataforma</Link>
            <span className="mx-2">·</span>
          </>
        )}
        {SUPPORT_BUTTON_LABEL}
      </footer>
    </div>
  );
}

export function StoreShell({ store, children }: { store: PublicStore; children: ReactNode }) {
  return (
    <div className="min-h-screen" style={{ background: 'var(--brand-tone)' }}>
      <header className="sticky top-0 z-30 border-b border-black/5 bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-3xl items-center gap-3 px-4 py-3">
          {store.logo_url ? (
            <img src={store.logo_url} alt={store.store_name} className="h-10 w-10 rounded-xl object-cover" />
          ) : (
            <Monogram name={store.store_name} size={40} />
          )}
          <div className="min-w-0 flex-1">
            <p className="truncate text-base font-black leading-tight text-gray-900">{store.brand_name || store.store_name}</p>
            {store.slogan && <p className="truncate text-[11px] text-gray-500">{store.slogan}</p>}
          </div>
          <span
            className={`rounded-full px-2 py-1 text-[10px] font-bold ${store.is_open ? 'bg-emerald-50 text-emerald-700' : 'bg-red-50 text-red-700'}`}
          >
            {store.is_open ? 'ABERTO' : 'FECHADO'}
          </span>
        </div>
      </header>
      <main className="mx-auto max-w-3xl px-4 py-5">{children}</main>
      <footer className="px-4 py-8 text-center text-[11px] text-gray-400">
        {SYSTEM_NAME} · vitrine digital · {store.store_name}
      </footer>
    </div>
  );
}
