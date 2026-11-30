/** BEARTEC COMERCIO PRO CLOUD · painel super-admin da plataforma · 2dfce9de-de4b-57ae-a291-a170c20195cd */
import { useEffect, useState, type FormEvent } from 'react';
import { Database, KeyRound, Lock, Save, ShieldCheck } from 'lucide-react';
import { AppShell } from '@/components/Shell';
import { EmptyState, Loading } from '@/components/ui';
import { getAdminMerchants, getPlatformSettings, isPlatformAdmin, listPlatformSecrets, savePlatformSecret } from '@/core/api';
import { STORAGE_PATHS, SYSTEM_SIGNATURE_UUID } from '@/core/config';
import { useAuth, useMerchant } from '@/core/hooks';
import type { Merchant, PlatformSecret, PlatformSettings } from '@/core/types';
import { daysLeft, formatBRL } from '@/core/utils';

const SECRET_KEYS = [
  { key: 'GEMINI_API_KEY', label: 'Gemini / Google AI' },
  { key: 'OPENROUTER_API_KEY', label: 'OpenRouter' },
  { key: 'OPENAI_API_KEY', label: 'OpenAI' },
  { key: 'R2_ACCESS_KEY_ID', label: 'R2 Access Key ID' },
  { key: 'R2_SECRET_ACCESS_KEY', label: 'R2 Secret Access Key' },
  { key: 'PLATFORM_INFINITETAG', label: 'InfiniteTag da plataforma' },
  { key: 'INFINITEPAY_API_TOKEN', label: 'API Key InfinitePay' },
];

export function Admin() {
  const { user } = useAuth();
  const { merchant, loading: loadingMerchant } = useMerchant(user?.id);
  const [allowed, setAllowed] = useState<boolean | null>(null);
  const [merchants, setMerchants] = useState<Merchant[]>([]);
  const [settings, setSettings] = useState<PlatformSettings | null>(null);
  const [secrets, setSecrets] = useState<PlatformSecret[]>([]);
  const [selected, setSelected] = useState(SECRET_KEYS[0].key);
  const [value, setValue] = useState('');
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');

  useEffect(() => {
    if (!user) return;
    void isPlatformAdmin(user.id)
      .then(async (ok) => {
        setAllowed(ok);
        if (!ok) return;
        const [list, config, keys] = await Promise.all([getAdminMerchants(), getPlatformSettings(), listPlatformSecrets()]);
        setMerchants(list);
        setSettings(config);
        setSecrets(keys);
      })
      .catch(() => setAllowed(false));
  }, [user]);

  const storeSecret = async (event: FormEvent) => {
    event.preventDefault();
    setSaving(true);
    setMessage('');
    try {
      await savePlatformSecret(selected, value.trim());
      setSecrets(await listPlatformSecrets());
      setValue('');
      setMessage('Chave salva e disponível para rotação.');
    } catch (err) {
      setMessage(err instanceof Error ? err.message : 'Falha ao salvar chave.');
    } finally {
      setSaving(false);
    }
  };

  if (loadingMerchant || !merchant || allowed === null) return <Loading label="Verificando permissões…" />;

  if (!allowed) {
    return (
      <AppShell merchant={merchant} title="Admin da plataforma">
        <div className="card flex items-center gap-3">
          <Lock className="text-red-500" size={22} />
          <div>
            <p className="font-bold text-gray-900">Acesso restrito ao dono da plataforma</p>
            <p className="mt-1 text-xs text-gray-500">
              Para liberar, insira o UUID do seu usuário auth em <code>public.platform_admins</code>.
            </p>
          </div>
        </div>
      </AppShell>
    );
  }

  const activeLicenses = merchants.filter((item) => item.subscription_status === 'active').length;
  const trials = merchants.filter((item) => item.subscription_status === 'trial').length;

  return (
    <AppShell merchant={merchant} title="Admin da plataforma">
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="card"><p className="text-[11px] font-bold uppercase text-gray-400">Lojistas</p><p className="text-2xl font-black">{merchants.length}</p></div>
        <div className="card"><p className="text-[11px] font-bold uppercase text-gray-400">Em trial</p><p className="text-2xl font-black text-amber-600">{trials}</p></div>
        <div className="card"><p className="text-[11px] font-bold uppercase text-gray-400">Licenças ativas</p><p className="text-2xl font-black text-emerald-600">{activeLicenses}</p></div>
      </div>

      <section className="card mt-5">
        <h2 className="flex items-center gap-2 font-bold text-gray-900"><ShieldCheck size={18} className="text-brand-primary" /> Identidade do sistema</h2>
        <dl className="mt-3 grid gap-2 text-xs sm:grid-cols-2">
          <div><dt className="font-bold text-gray-400">UUID de assinatura</dt><dd className="font-mono">{SYSTEM_SIGNATURE_UUID}</dd></div>
          <div><dt className="font-bold text-gray-400">InfiniteTag da plataforma</dt><dd>{settings?.platform_infinitetag ?? '—'}</dd></div>
          <div><dt className="font-bold text-gray-400">Bucket R2</dt><dd>{settings?.r2_bucket ?? '—'}</dd></div>
          <div><dt className="font-bold text-gray-400">Domínio público</dt><dd className="break-all">{settings?.r2_public_domain ?? '—'}</dd></div>
        </dl>
      </section>

      <section className="card mt-5">
        <h2 className="flex items-center gap-2 font-bold text-gray-900"><Database size={18} className="text-brand-primary" /> Caminhos de armazenamento</h2>
        <ul className="mt-3 space-y-2 text-xs text-gray-600">
          <li><b>Dados relacionais:</b> {STORAGE_PATHS.relational}</li>
          <li><b>Imagens de produtos:</b> <code>{STORAGE_PATHS.mediaProducts}</code></li>
          <li><b>Logo da loja:</b> <code>{STORAGE_PATHS.mediaLogo}</code></li>
          <li><b>Cache offline:</b> IndexedDB <code>{STORAGE_PATHS.offlineIndexedDb}</code></li>
          <li><b>Pasta Desktop Windows:</b> <code>{STORAGE_PATHS.desktopLocalDir}</code></li>
        </ul>
      </section>

      <section className="card mt-5">
        <h2 className="flex items-center gap-2 font-bold text-gray-900"><KeyRound size={18} className="text-brand-primary" /> Chaves de API e credenciais globais</h2>
        <form onSubmit={(event) => void storeSecret(event)} className="mt-4 grid gap-3 sm:grid-cols-[1fr_2fr_auto] sm:items-end">
          <label className="block">
            <span className="label">Credencial</span>
            <select className="input" value={selected} onChange={(e) => { setSelected(e.target.value); setValue(''); }}>
              {SECRET_KEYS.map((item) => <option key={item.key} value={item.key}>{item.label}</option>)}
            </select>
          </label>
          <label className="block">
            <span className="label">Novo valor (substitui o anterior)</span>
            <input className="input" type="password" value={value} onChange={(e) => setValue(e.target.value)} required />
          </label>
          <button type="submit" disabled={saving} className="btn-primary"><Save size={16} /> {saving ? 'Salvando…' : 'Salvar'}</button>
        </form>
        {message && <p className="mt-2 text-xs font-semibold text-emerald-700">{message}</p>}
        <ul className="mt-4 divide-y divide-gray-100 text-xs">
          {secrets.map((secret) => (
            <li key={secret.key} className="flex items-center justify-between py-2">
              <span className="font-mono text-gray-600">{secret.key}</span>
              <span className="text-gray-400">atualizado em {new Date(secret.updated_at).toLocaleDateString('pt-BR')}</span>
            </li>
          ))}
        </ul>
      </section>

      <section className="card mt-5">
        <h2 className="font-bold text-gray-900">Lojistas cadastrados</h2>
        {merchants.length === 0 ? (
          <div className="mt-3"><EmptyState title="Nenhum lojista" /></div>
        ) : (
          <div className="mt-3 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="text-gray-400"><tr><th className="py-2">Loja</th><th>Slug</th><th>Status</th><th>Trial</th><th>InfiniteTag</th></tr></thead>
              <tbody className="divide-y divide-gray-100">
                {merchants.map((item) => (
                  <tr key={item.id}>
                    <td className="py-2 font-semibold text-gray-800">{item.store_name}</td>
                    <td className="text-gray-500">#/loja/{item.slug}</td>
                    <td><span className={`rounded-lg px-2 py-1 font-bold ${item.subscription_status === 'active' ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700'}`}>{item.subscription_status}</span></td>
                    <td className="text-gray-500">{daysLeft(item.trial_ends_at)} dias</td>
                    <td className="text-gray-500">{item.infinite_tag || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <p className="mt-5 text-center text-[11px] text-gray-400">Receita estimada de licenças ativas: {formatBRL(activeLicenses * 3900)}/mês</p>
    </AppShell>
  );
}
