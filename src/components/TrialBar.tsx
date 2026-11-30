/** BEARTEC COMERCIO PRO CLOUD · barra de licença/trial · 2dfce9de-de4b-57ae-a291-a170c20195cd */
import { AlertTriangle, Crown } from 'lucide-react';
import { Link } from '@/core/router';
import type { Merchant } from '@/core/types';
import { daysLeft } from '@/core/utils';

export function TrialBar({ merchant }: { merchant: Merchant }) {
  const trial = merchant.subscription_status === 'trial';
  const remaining = daysLeft(trial ? merchant.trial_ends_at : merchant.subscription_expires_at);
  const expired = remaining === 0;

  return (
    <div
      className={`flex flex-wrap items-center justify-center gap-2 px-4 py-2 text-center text-xs font-semibold ${
        expired ? 'bg-red-600 text-white' : trial ? 'bg-amber-50 text-amber-800' : 'bg-emerald-50 text-emerald-800'
      }`}
    >
      {expired ? <AlertTriangle size={14} /> : <Crown size={14} />}
      {expired
        ? 'Sua licença expirou. A edição e as vendas estão suspensas.'
        : trial
          ? `Teste grátis: ${remaining} dia${remaining === 1 ? '' : 's'} restante${remaining === 1 ? '' : 's'}.`
          : `Licença ativa: ${remaining} dia${remaining === 1 ? '' : 's'} restante${remaining === 1 ? '' : 's'}.`}
      {(trial || expired) && (
        <Link to="/renovar" className="underline underline-offset-2 hover:opacity-80">
          Ativar licença
        </Link>
      )}
    </div>
  );
}
