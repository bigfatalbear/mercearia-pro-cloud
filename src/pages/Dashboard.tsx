/** BEARTEC COMERCIO PRO CLOUD · painel do lojista · 2dfce9de-de4b-57ae-a291-a170c20195cd */
import { useEffect, useState } from 'react';
import { Boxes, ClipboardList, Copy, ExternalLink, Package, Share2, ShieldCheck, Store as StoreIcon } from 'lucide-react';
import { AppShell } from '@/components/Shell';
import { ShareStoreModal } from '@/components/ShareStoreModal';
import { EmptyState, Loading } from '@/components/ui';
import { listOrders, listProducts, updateMerchant } from '@/core/api';
import { useAuth, useIsPlatformAdmin, useMerchant } from '@/core/hooks';
import { storefrontUrl } from '@/core/links';
import { Link } from '@/core/router';
import type { OrderWithItems, Product } from '@/core/types';
import { formatBRL } from '@/core/utils';

export function Dashboard() {
  const { user } = useAuth();
  const { merchant, loading, refresh } = useMerchant(user?.id);
  const isAdmin = useIsPlatformAdmin();
  const [products, setProducts] = useState<Product[]>([]);
  const [orders, setOrders] = useState<OrderWithItems[]>([]);
  const [copied, setCopied] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);

  useEffect(() => {
    if (!merchant) return;
    void Promise.all([listProducts(merchant.id), listOrders(merchant.id)])
      .then(([p, o]) => {
        setProducts(p);
        setOrders(o);
      })
      .catch(() => undefined);
  }, [merchant]);

  if (loading || !merchant) return <Loading label="Abrindo painel…" />;

  const lowStock = products.filter((product) => product.stock_available <= product.stock_safety_margin && product.is_active);
  const today = orders.filter((order) => new Date(order.created_at).toDateString() === new Date().toDateString());
  const revenue = orders
    .filter((order) => ['paid_preparing', 'ready', 'delivered'].includes(order.status))
    .reduce((sum, order) => sum + order.total_cents, 0);
  const storeUrl = storefrontUrl(merchant.slug, merchant.storefront_base_url);

  const copyUrl = async () => {
    await navigator.clipboard.writeText(storeUrl);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2000);
  };

  const toggleOpen = async () => {
    await updateMerchant(merchant.id, { is_open: !merchant.is_open });
    await refresh();
  };

  return (
    <AppShell merchant={merchant} title="Painel">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Stat icon={Package} label="Produtos ativos" value={String(products.filter((p) => p.is_active).length)} />
        <Stat icon={Boxes} label="Estoque baixo" value={String(lowStock.length)} tone="amber" />
        <Stat icon={ClipboardList} label="Pedidos hoje" value={String(today.length)} />
        <Stat icon={StoreIcon} label="Recebido" value={formatBRL(revenue)} tone="green" />
      </div>

      <div className="mt-5 grid gap-5 lg:grid-cols-2">
        <section className="card">
          <h2 className="font-bold text-gray-900">Sua vitrine</h2>
          <p className="mt-1 text-xs text-gray-500">Compartilhe este endereço com seus clientes.</p>
          <div className="mt-3 flex items-center gap-2">
            <input readOnly value={storeUrl} className="input text-xs" />
            <button type="button" onClick={() => void copyUrl()} className="btn-ghost !px-3" title="Copiar link">
              <Copy size={16} />
            </button>
            <Link to={`/loja/${merchant.slug}`} className="btn-ghost !px-3" title="Abrir vitrine">
              <ExternalLink size={16} />
            </Link>
          </div>
          <button type="button" onClick={() => setShareOpen(true)} className="btn-primary mt-3 w-full">
            <Share2 size={16} /> Compartilhar vitrine com clientes
          </button>
          <p className="mt-2 text-[11px] text-gray-400">{copied ? 'Link copiado!' : 'Funciona no celular, Android, iOS e Desktop.'}</p>
          <button type="button" onClick={() => void toggleOpen()} className={`mt-4 w-full rounded-xl px-4 py-2.5 text-sm font-bold ${merchant.is_open ? 'bg-emerald-50 text-emerald-700' : 'bg-red-50 text-red-700'}`}>
            Loja {merchant.is_open ? 'ABERTA — toque para fechar' : 'FECHADA — toque para abrir'}
          </button>
        </section>

        <section className="card">
          <h2 className="font-bold text-gray-900">Atalhos rápidos</h2>
          <div className="mt-3 grid grid-cols-2 gap-2">
            <Link to="/produtos" className="btn-ghost justify-start"><Package size={16} /> Produtos</Link>
            <Link to="/estoque" className="btn-ghost justify-start"><Boxes size={16} /> Ajustar estoque</Link>
            <Link to="/pedidos" className="btn-ghost justify-start"><ClipboardList size={16} /> Pedidos</Link>
            {isAdmin && <Link to="/admin" className="btn-ghost justify-start"><ShieldCheck size={16} /> Admin</Link>}
          </div>
        </section>
      </div>

      <section className="mt-5 card">
        <h2 className="mb-3 font-bold text-gray-900">Estoque que precisa de atenção</h2>
        {lowStock.length === 0 ? (
          <EmptyState title="Tudo em ordem" description="Nenhum produto abaixo da margem de segurança." />
        ) : (
          <ul className="divide-y divide-gray-100">
            {lowStock.slice(0, 8).map((product) => (
              <li key={product.id} className="flex items-center justify-between py-2 text-sm">
                <span className="truncate font-medium text-gray-700">{product.name}</span>
                <span className="ml-3 shrink-0 rounded-lg bg-amber-50 px-2 py-1 text-xs font-bold text-amber-700">
                  {product.stock_available} disponível
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
      <ShareStoreModal merchant={merchant} open={shareOpen} onClose={() => setShareOpen(false)} />
    </AppShell>
  );
}

function Stat({
  icon: Icon,
  label,
  value,
  tone = 'default',
}: {
  icon: typeof Package;
  label: string;
  value: string;
  tone?: 'default' | 'amber' | 'green';
}) {
  const color = tone === 'amber' ? 'text-amber-600 bg-amber-50' : tone === 'green' ? 'text-emerald-600 bg-emerald-50' : 'text-brand-primary bg-emerald-50';
  return (
    <div className="card flex items-center gap-3">
      <span className={`flex h-11 w-11 items-center justify-center rounded-xl ${color}`}><Icon size={20} /></span>
      <div>
        <p className="text-[11px] font-semibold uppercase tracking-wide text-gray-400">{label}</p>
        <p className="text-xl font-black text-gray-900">{value}</p>
      </div>
    </div>
  );
}
