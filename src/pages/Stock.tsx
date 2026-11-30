/** BEARTEC COMERCIO PRO CLOUD · ajuste rápido de estoque em tempo real · 2dfce9de-de4b-57ae-a291-a170c20195cd */
import { useEffect, useState } from 'react';
import { Minus, Plus, Radio, Search } from 'lucide-react';
import { AppShell } from '@/components/Shell';
import { EmptyState, Loading } from '@/components/ui';
import { adjustStock, listProducts, subscribeToProducts, updateProduct } from '@/core/api';
import { useAuth, useMerchant } from '@/core/hooks';
import type { Product } from '@/core/types';
import { classNames } from '@/core/utils';

export function Stock() {
  const { user } = useAuth();
  const { merchant, loading } = useMerchant(user?.id);
  const [products, setProducts] = useState<Product[]>([]);
  const [search, setSearch] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [live, setLive] = useState(false);

  useEffect(() => {
    if (!merchant) return;
    let active = true;
    void listProducts(merchant.id).then((list) => {
      if (active) setProducts(list);
    });
    const unsubscribe = subscribeToProducts(merchant.id, (product) => {
      setLive(true);
      setProducts((prev) => {
        const index = prev.findIndex((item) => item.id === product.id);
        if (index < 0) return [...prev, product].sort((a, b) => a.name.localeCompare(b.name));
        const next = [...prev];
        next[index] = { ...next[index], ...product };
        return next;
      });
    });
    return () => {
      active = false;
      unsubscribe();
    };
  }, [merchant]);

  const change = async (product: Product, delta: number) => {
    setBusyId(product.id);
    try {
      await adjustStock(product.id, delta);
      setProducts((prev) => prev.map((item) => (item.id === product.id ? { ...item, stock_physical: Math.max(0, item.stock_physical + delta) } : item)));
    } finally {
      setBusyId(null);
    }
  };

  const toggle = async (product: Product) => {
    setBusyId(product.id);
    try {
      const updated = await updateProduct(product.id, { is_active: !product.is_active });
      setProducts((prev) => prev.map((item) => (item.id === product.id ? updated : item)));
    } finally {
      setBusyId(null);
    }
  };

  if (loading || !merchant) return <Loading label="Carregando estoque…" />;

  const filtered = products.filter((product) => product.name.toLowerCase().includes(search.toLowerCase()));

  return (
    <AppShell merchant={merchant} title="Estoque rápido">
      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-3 text-gray-400" size={17} />
          <input className="input pl-10" placeholder="Buscar produto no corredor" value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        <span className={classNames('flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-bold', live ? 'bg-emerald-50 text-emerald-700' : 'bg-gray-100 text-gray-500')}>
          <Radio size={14} className={live ? 'live-dot' : ''} />
          {live ? 'Realtime ativo' : 'Aguardando alterações'}
        </span>
      </div>
      <p className="mb-4 text-xs text-gray-500">Toque em −1 / +1 enquanto estiver no corredor. A vitrine do cliente atualiza sem recarregar.</p>

      {filtered.length === 0 ? (
        <EmptyState title="Nenhum produto" description="Cadastre produtos na aba Produtos." />
      ) : (
        <ul className="space-y-2">
          {filtered.map((product) => (
            <li key={product.id} className="card flex flex-wrap items-center gap-3">
              <div className="min-w-[140px] flex-1">
                <p className="truncate text-sm font-bold text-gray-900">{product.name}</p>
                <p className="text-[11px] text-gray-400">
                  {product.aisle_location ? `Corredor ${product.aisle_location} · ` : ''}
                  <span className={product.stock_available <= product.stock_safety_margin ? 'text-amber-600' : ''}>
                    {product.stock_available} disponível
                  </span>
                </p>
              </div>
              <div className="flex items-center gap-1">
                <button type="button" disabled={busyId === product.id} onClick={() => void change(product, -1)} className="h-10 w-10 rounded-xl bg-gray-100 font-bold text-gray-700 active:scale-95 disabled:opacity-50"><Minus size={16} className="mx-auto" /></button>
                <span className="w-10 text-center text-sm font-black text-gray-900">{product.stock_physical}</span>
                <button type="button" disabled={busyId === product.id} onClick={() => void change(product, 1)} className="h-10 w-10 rounded-xl bg-gray-100 font-bold text-gray-700 active:scale-95 disabled:opacity-50"><Plus size={16} className="mx-auto" /></button>
              </div>
              <button
                type="button"
                disabled={busyId === product.id}
                onClick={() => void toggle(product)}
                className={classNames('rounded-xl px-3 py-2 text-xs font-bold', product.is_active ? 'bg-emerald-50 text-emerald-700' : 'bg-gray-100 text-gray-500')}
              >
                {product.is_active ? 'Ativo' : 'Pausado'}
              </button>
            </li>
          ))}
        </ul>
      )}
    </AppShell>
  );
}
