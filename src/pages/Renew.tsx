/** BEARTEC COMERCIO PRO CLOUD · renovação de licença via InfinitePay da plataforma · 2dfce9de-de4b-57ae-a291-a170c20195cd */
import { useEffect, useState } from 'react';
import { Check, Crown, ExternalLink } from 'lucide-react';
import { AppShell } from '@/components/Shell';
import { Loading } from '@/components/ui';
import { createCheckout, listLicensePayments, verifyPayment } from '@/core/api';
import { LICENSE_ANNUAL_CENTS, LICENSE_MONTHLY_CENTS } from '@/core/config';
import { useAuth, useMerchant } from '@/core/hooks';
import { useRoute } from '@/core/router';
import type { LicensePayment } from '@/core/types';
import { daysLeft, formatBRL } from '@/core/utils';

export function Renew() {
  const { user } = useAuth();
  const { merchant, loading, refresh } = useMerchant(user?.id);
  const route = useRoute();
  const [busy, setBusy] = useState<'monthly' | 'annual' | null>(null);
  const [payments, setPayments] = useState<LicensePayment[]>([]);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!merchant) return;
    void listLicensePayments(merchant.id).then(setPayments).catch(() => undefined);
  }, [merchant]);

  useEffect(() => {
    const nsu = route.query.get('order_nsu');
    if (!merchant || !nsu) return;
    let active = true;
    let timer: number | undefined;
    const check = async () => {
      try {
        const result = await verifyPayment({
          orderNsu: nsu,
          transactionNsu: route.query.get('transaction_nsu'),
          slug: route.query.get('slug'),
        });
        await refresh();
        if (result.paid) return;
      } catch {
        /* pagamento pode ainda não ter sido processado */
      }
      if (active) timer = window.setTimeout(() => void check(), 5000);
    };
    void check();
    return () => {
      active = false;
      if (timer) window.clearTimeout(timer);
    };
  }, [merchant, refresh, route.hash]);

  const activate = async (plan: 'monthly' | 'annual') => {
    if (!merchant) return;
    setBusy(plan);
    setError('');
    try {
      const checkout = await createCheckout({
        action: 'license',
        merchantId: merchant.id,
        plan,
        origin: `${window.location.origin}${window.location.pathname}`,
      });
      window.location.href = checkout.url;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Falha ao gerar checkout.');
    } finally {
      setBusy(null);
    }
  };

  if (loading || !merchant) return <Loading label="Carregando licença…" />;

  const remaining = daysLeft(merchant.subscription_status === 'trial' ? merchant.trial_ends_at : merchant.subscription_expires_at);

  return (
    <AppShell merchant={merchant} title="Licença do sistema">
      <div className="card text-center">
        <span className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-50 text-amber-600"><Crown size={26} /></span>
        <h2 className="text-lg font-black text-gray-900">
          {merchant.subscription_status === 'trial' ? `${remaining} dia(s) de teste grátis` : `Licença ${merchant.subscription_status}`}
        </h2>
        <p className="mx-auto mt-2 max-w-lg text-sm text-gray-500">
          Escolha um plano para continuar cadastrando produtos e recebendo pedidos. O pagamento é processado pelo Checkout Integrado InfinitePay da plataforma.
        </p>
        <div className="mt-6 grid gap-3 sm:grid-cols-2">
          <div className="rounded-2xl border border-gray-200 p-5">
            <h3 className="font-black text-gray-900">Mensal</h3>
            <p className="mt-2 text-2xl font-black text-brand-primary">{formatBRL(LICENSE_MONTHLY_CENTS)}<span className="text-xs font-medium text-gray-400">/mês</span></p>
            <p className="mt-2 text-xs text-gray-500">30 dias de acesso completo</p>
            <button type="button" disabled={busy !== null} onClick={() => void activate('monthly')} className="btn-primary mt-4 w-full">
              {busy === 'monthly' ? 'Abrindo checkout…' : 'Ativar licença mensal'} <ExternalLink size={15} />
            </button>
          </div>
          <div className="rounded-2xl border-2 border-brand-primary p-5">
            <span className="rounded-full bg-brand-primary px-2 py-1 text-[10px] font-bold text-white">MAIS ECONÔMICO</span>
            <h3 className="mt-2 font-black text-gray-900">Anual</h3>
            <p className="mt-2 text-2xl font-black text-brand-primary">{formatBRL(LICENSE_ANNUAL_CENTS)}<span className="text-xs font-medium text-gray-400">/ano</span></p>
            <p className="mt-2 text-xs text-gray-500">365 dias de acesso completo</p>
            <button type="button" disabled={busy !== null} onClick={() => void activate('annual')} className="btn-primary mt-4 w-full">
              {busy === 'annual' ? 'Abrindo checkout…' : 'Ativar licença anual'} <ExternalLink size={15} />
            </button>
          </div>
        </div>
        {error && <p className="mt-4 rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</p>}
        {route.query.get('order_nsu') && (
          <p className="mt-4 flex items-center justify-center gap-2 rounded-xl bg-emerald-50 p-3 text-sm font-semibold text-emerald-800">
            <Check size={16} /> Pagamento enviado. Confirmação automática em instantes.
          </p>
        )}
      </div>

      {payments.length > 0 && (
        <div className="card mt-5">
          <h3 className="mb-3 font-bold text-gray-900">Histórico de pagamentos</h3>
          <ul className="divide-y divide-gray-100 text-sm">
            {payments.map((payment) => (
              <li key={payment.id} className="flex items-center justify-between py-2">
                <span className="text-gray-600">{payment.plan === 'annual' ? 'Anual' : 'Mensal'} · {new Date(payment.created_at).toLocaleDateString('pt-BR')}</span>
                <span className="font-bold">{formatBRL(payment.amount_cents)}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </AppShell>
  );
}
