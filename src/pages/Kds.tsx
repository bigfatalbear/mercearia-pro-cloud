/** BEARTEC COMERCIO PRO CLOUD · painel de separação (KDS) e expedição · 2dfce9de-de4b-57ae-a291-a170c20195cd */
import { useEffect, useMemo, useRef, useState } from 'react';
import { BellRing, Check, CheckCheck, Clock, MessageCircle, Truck } from 'lucide-react';
import { AppShell } from '@/components/Shell';
import { EmptyState, Loading } from '@/components/ui';
import { listOrders, setOrderStatus, subscribeToOrders } from '@/core/api';
import { useAuth, useMerchant } from '@/core/hooks';
import type { OrderStatus, OrderWithItems } from '@/core/types';
import { classNames, formatBRL, whatsappLink } from '@/core/utils';

const TABS: Array<{ key: OrderStatus | 'all'; label: string }> = [
  { key: 'all', label: 'Todos' },
  { key: 'paid_preparing', label: 'Em separação' },
  { key: 'ready', label: 'Prontos' },
  { key: 'delivered', label: 'Concluídos' },
  { key: 'pending_payment', label: 'Aguardando pagamento' },
];

function beep() {
  try {
    const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const ctx = new Ctx();
    const oscillator = ctx.createOscillator();
    const gain = ctx.createGain();
    oscillator.type = 'sine';
    oscillator.frequency.setValueAtTime(880, ctx.currentTime);
    oscillator.frequency.setValueAtTime(1170, ctx.currentTime + 0.12);
    gain.gain.setValueAtTime(0.12, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.35);
    oscillator.connect(gain).connect(ctx.destination);
    oscillator.start();
    oscillator.stop(ctx.currentTime + 0.36);
  } catch {
    /* áudio indisponível no dispositivo */
  }
}

export function Kds() {
  const { user } = useAuth();
  const { merchant, loading } = useMerchant(user?.id);
  const [orders, setOrders] = useState<OrderWithItems[]>([]);
  const [tab, setTab] = useState<OrderStatus | 'all'>('all');
  const [checked, setChecked] = useState<Record<string, boolean>>({});
  const [alert, setAlert] = useState(false);
  const knownIds = useRef<Set<string>>(new Set());

  useEffect(() => {
    if (!merchant) return;
    let active = true;
    void listOrders(merchant.id).then((list) => {
      if (!active) return;
      setOrders(list);
      knownIds.current = new Set(list.map((order) => order.id));
    });
    const unsubscribe = subscribeToOrders(merchant.id, (incoming) => {
      setOrders((prev) => {
        const index = prev.findIndex((order) => order.id === incoming.id);
        if (index >= 0) {
          const next = [...prev];
          next[index] = { ...next[index], ...incoming };
          return next;
        }
        void listOrders(merchant.id).then((list) => setOrders(list));
        return prev;
      });
      if (incoming.status === 'paid_preparing' && !knownIds.current.has(incoming.id)) {
        knownIds.current.add(incoming.id);
        beep();
        setAlert(true);
        window.setTimeout(() => setAlert(false), 5000);
        if ('Notification' in window && Notification.permission === 'granted') {
          new Notification('Novo pedido pago!', { body: `Pedido ${incoming.order_nsu}` });
        }
      }
    });
    return () => {
      active = false;
      unsubscribe();
    };
  }, [merchant]);

  useEffect(() => {
    if ('Notification' in window && Notification.permission === 'default') {
      void Notification.requestPermission();
    }
  }, []);

  const visible = useMemo(
    () => (tab === 'all' ? orders : orders.filter((order) => order.status === tab)),
    [orders, tab],
  );

  const advance = async (order: OrderWithItems, status: OrderStatus) => {
    await setOrderStatus(order.id, status);
    setOrders((prev) => prev.map((item) => (item.id === order.id ? { ...item, status } : item)));
  };

  const notify = (order: OrderWithItems, status: 'ready' | 'delivered') => {
    const message =
      status === 'ready'
        ? `Olá, ${order.customer_name}! Seu pedido ${order.order_nsu} está pronto${order.delivery_type === 'delivery' ? ' e saiu para entrega' : ' e pode ser retirado na loja'}. Obrigado!`
        : `Olá, ${order.customer_name}! Seu pedido ${order.order_nsu} foi entregue/concluído. Obrigado pela preferência!`;
    window.open(whatsappLink(order.customer_whatsapp, message), '_blank', 'noopener,noreferrer');
  };

  if (loading || !merchant) return <Loading label="Abrindo pedidos…" />;

  return (
    <AppShell merchant={merchant} title="Pedidos e separação">
      {alert && (
        <div className="mb-4 flex items-center gap-2 rounded-2xl bg-red-600 px-4 py-3 text-sm font-bold text-white shadow-lg">
          <BellRing size={18} className="live-dot" /> Novo pedido pago recebido!
        </div>
      )}
      <div className="scrollbar-hide mb-4 flex gap-2 overflow-x-auto">
        {TABS.map((item) => (
          <button
            key={item.key}
            type="button"
            onClick={() => setTab(item.key)}
            className={classNames('chip', tab === item.key && 'chip-active')}
          >
            {item.label}
          </button>
        ))}
      </div>

      {visible.length === 0 ? (
        <EmptyState title="Nenhum pedido neste filtro" description="Os novos pedidos aparecem aqui em tempo real." />
      ) : (
        <div className="space-y-4">
          {visible.map((order) => {
            const items = [...order.order_items].sort((a, b) =>
              (a.aisle_location ?? '').localeCompare(b.aisle_location ?? ''),
            );
            return (
              <article key={order.id} className="card">
                <header className="flex flex-wrap items-start justify-between gap-3 border-b border-gray-100 pb-3">
                  <div>
                    <p className="text-sm font-black text-gray-900">{order.order_nsu}</p>
                    <p className="text-xs text-gray-500">{order.customer_name} · {order.customer_whatsapp}</p>
                    <p className="mt-1 text-[11px] text-gray-400">
                      {order.delivery_type === 'delivery' ? 'Entrega local' : 'Retirada na loja'} · {new Date(order.created_at).toLocaleString('pt-BR')}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-lg font-black text-brand-primary">{formatBRL(order.total_cents)}</p>
                    <span className="rounded-lg bg-gray-100 px-2 py-1 text-[10px] font-bold text-gray-600">{order.status}</span>
                  </div>
                </header>

                {order.address_line && (
                  <p className="mt-3 text-xs text-gray-600">
                    <b>Entrega:</b> {order.address_line}, {order.address_number}
                    {order.complement ? ` — ${order.complement}` : ''} · {order.neighborhood ?? ''} {order.city ?? ''}/{order.state ?? ''} {order.zip_code ?? ''}
                  </p>
                )}
                {order.notes && <p className="mt-2 rounded-xl bg-amber-50 p-2 text-xs text-amber-800"><b>Obs. do cliente:</b> {order.notes}</p>}

                <ul className="mt-3 divide-y divide-gray-100">
                  {items.map((item) => {
                    const key = `${order.id}:${item.id}`;
                    return (
                      <li key={item.id} className="flex items-center gap-3 py-2">
                        <input
                          type="checkbox"
                          checked={Boolean(checked[key])}
                          onChange={(event) => setChecked((prev) => ({ ...prev, [key]: event.target.checked }))}
                          className="h-5 w-5 accent-[var(--brand-primary)]"
                        />
                        <div className="h-12 w-12 shrink-0 overflow-hidden rounded-lg bg-gray-100">
                          {item.image_url ? <img src={item.image_url} alt={item.name} className="h-full w-full object-cover" /> : <div className="h-full w-full" />}
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className={classNames('truncate text-sm font-semibold', checked[key] ? 'text-gray-400 line-through' : 'text-gray-800')}>
                            {item.quantity}× {item.name}
                          </p>
                          <p className="text-[11px] text-gray-400">
                            {item.aisle_location ? `Corredor ${item.aisle_location} · ` : ''}
                            {item.ean_barcode ? `EAN ${item.ean_barcode} · ` : ''}
                            {item.package_weight_volume ?? ''}
                          </p>
                          {item.notes && <p className="text-[11px] italic text-amber-700">“{item.notes}”</p>}
                        </div>
                      </li>
                    );
                  })}
                </ul>

                <footer className="mt-3 flex flex-wrap gap-2">
                  {order.status === 'pending_payment' && (
                    <span className="flex items-center gap-2 rounded-xl bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-700">
                      <Clock size={15} /> Aguardando pagamento
                    </span>
                  )}
                  {order.status === 'paid_preparing' && (
                    <button type="button" onClick={() => void advance(order, 'ready')} className="btn-primary !py-2 text-xs">
                      <Truck size={15} /> Pronto / Saiu para entrega
                    </button>
                  )}
                  {order.status === 'ready' && (
                    <button type="button" onClick={() => void advance(order, 'delivered')} className="btn-primary !py-2 text-xs">
                      <CheckCheck size={15} /> Entregue / Concluído
                    </button>
                  )}
                  {(order.status === 'ready' || order.status === 'delivered') && (
                    <button type="button" onClick={() => notify(order, order.status === 'ready' ? 'ready' : 'delivered')} className="btn-ghost !py-2 text-xs">
                      <MessageCircle size={15} /> Avisar no WhatsApp
                    </button>
                  )}
                  {order.status === 'delivered' && (
                    <span className="flex items-center gap-2 rounded-xl bg-emerald-50 px-3 py-2 text-xs font-bold text-emerald-700"><Check size={15} /> Concluído</span>
                  )}
                </footer>
              </article>
            );
          })}
        </div>
      )}
    </AppShell>
  );
}
