/** BEARTEC COMERCIO PRO CLOUD · acompanhamento do pedido · 2dfce9de-de4b-57ae-a291-a170c20195cd */
import { useEffect, useState } from 'react';
import { Check, Clock, PackageCheck, Truck } from 'lucide-react';
import { EmptyState, Loading } from '@/components/ui';
import { getOrderStatus, verifyPayment } from '@/core/api';
import { Link, useRoute } from '@/core/router';
import { classNames, formatBRL } from '@/core/utils';

interface StatusData {
  status: string;
  total_cents: number;
  store_name?: string;
  customer_name?: string;
  items?: Array<{ name: string; quantity: number }>;
}

const STEPS = [
  { key: 'paid_preparing', label: 'Pago / Em separação', icon: PackageCheck },
  { key: 'ready', label: 'Pronto / Saiu para entrega', icon: Truck },
  { key: 'delivered', label: 'Entregue / Concluído', icon: Check },
];

export function OrderStatus({ nsu }: { nsu: string }) {
  const [data, setData] = useState<StatusData | null>(null);
  const [loading, setLoading] = useState(true);
  const route = useRoute();

  useEffect(() => {
    let active = true;
    const fetchStatus = async () => {
      try {
        const result = await getOrderStatus(nsu);
        if (active && result) setData(result as unknown as StatusData);
      } finally {
        if (active) setLoading(false);
      }
    };
    void verifyPayment({
      orderNsu: nsu,
      transactionNsu: route.query.get('transaction_nsu'),
      slug: route.query.get('slug'),
    })
      .then(() => fetchStatus())
      .catch(() => undefined);
    const timer = window.setInterval(() => void fetchStatus(), 5000);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [nsu, route.hash]);

  if (loading && !data) return <Loading label="Buscando pedido…" />;
  if (!data) return <div className="mx-auto max-w-md p-6"><EmptyState title="Pedido não encontrado" description="Confira o número do pedido." /></div>;

  const current = STEPS.findIndex((step) => step.key === data.status);

  return (
    <div className="min-h-screen bg-gray-50 px-4 py-10">
      <div className="mx-auto max-w-md">
        <div className="card text-center">
          <span className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-50 text-brand-primary"><Clock size={26} /></span>
          <h1 className="text-xl font-black text-gray-900">Pedido {nsu}</h1>
          <p className="mt-1 text-sm text-gray-500">{data.store_name ?? 'Loja'} · {formatBRL(Number(data.total_cents ?? 0))}</p>
          <p className="mt-4 inline-flex items-center gap-2 rounded-xl bg-amber-50 px-3 py-2 text-xs font-bold text-amber-800">
            <span className="live-dot h-2 w-2 rounded-full bg-amber-500" /> Atualizando automaticamente
          </p>
        </div>

        <ol className="mt-5 space-y-3">
          {STEPS.map((step, index) => {
            const done = current >= index;
            const Icon = step.icon;
            return (
              <li
                key={step.key}
                className={classNames('card flex items-center gap-3', done ? 'border-emerald-200 bg-emerald-50/50' : 'opacity-60')}
              >
                <span className={classNames('flex h-10 w-10 items-center justify-center rounded-xl', done ? 'bg-brand-primary text-white' : 'bg-gray-100 text-gray-400')}>
                  <Icon size={18} />
                </span>
                <div>
                  <p className="text-sm font-bold text-gray-800">{step.label}</p>
                  <p className="text-[11px] text-gray-400">{done ? 'Concluído' : 'Aguardando'}</p>
                </div>
              </li>
            );
          })}
        </ol>

        {data.items && data.items.length > 0 && (
          <div className="card mt-5">
            <h2 className="mb-2 text-sm font-bold text-gray-900">Itens</h2>
            <ul className="divide-y divide-gray-100 text-sm">
              {data.items.map((item, index) => (
                <li key={`${item.name}-${index}`} className="flex justify-between py-2">
                  <span>{item.quantity}× {item.name}</span>
                </li>
              ))}
            </ul>
          </div>
        )}

        <Link to="/" className="btn-ghost mt-5 w-full">Voltar ao início</Link>
      </div>
    </div>
  );
}
