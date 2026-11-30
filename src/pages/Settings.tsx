/** Mercearia Pro Cloud · configurações da loja (pagamento e marca) · 2dfce9de-de4b-57ae-a291-a170c20195cd */
import { useEffect, useState, type FormEvent } from 'react';
import { BadgeCheck, CreditCard, KeyRound, Palette, Store } from 'lucide-react';
import { AppShell } from '@/components/Shell';
import { Loading } from '@/components/ui';
import { updateMerchant } from '@/core/api';
import { CATALOG_ITEM_LABELS } from '@/core/config';
import { useAuth, useMerchant } from '@/core/hooks';
import type { Niche } from '@/core/types';
import { NICHE_LABELS } from '@/core/config';

export function Settings() {
  const { user } = useAuth();
  const { merchant, loading, refresh } = useMerchant(user?.id);
  const [storeName, setStoreName] = useState('');
  const [brandName, setBrandName] = useState('');
  const [whatsapp, setWhatsapp] = useState('');
  const [niche, setNiche] = useState<Niche>('comercio_geral');
  const [catalogLabel, setCatalogLabel] = useState<(typeof CATALOG_ITEM_LABELS)[number]>('produto');
  const [infiniteTag, setInfiniteTag] = useState('');
  const [apiKey, setApiKey] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');

  useEffect(() => {
    if (!merchant) return;
    setStoreName(merchant.store_name);
    setBrandName(merchant.brand_name ?? '');
    setWhatsapp(merchant.whatsapp);
    setNiche((merchant.niche as Niche) ?? 'comercio_geral');
    setCatalogLabel(merchant.catalog_item_label ?? 'produto');
    setInfiniteTag(merchant.infinite_tag);
    setApiKey(merchant.infinite_api_key ?? '');
  }, [merchant]);

  const save = async (event: FormEvent) => {
    event.preventDefault();
    if (!merchant) return;
    setBusy(true);
    setMessage('');
    try {
      await updateMerchant(merchant.id, {
        store_name: storeName.trim(),
        brand_name: brandName.trim() || null,
        whatsapp: whatsapp.trim(),
        niche,
        catalog_item_label: catalogLabel,
        infinite_tag: infiniteTag.trim(),
        infinite_api_key: apiKey.trim() || null,
        payment_configured_at: new Date().toISOString(),
      });
      await refresh();
      setMessage('Configurações salvas. As vendas passam a usar as suas credenciais InfinitePay.');
    } catch (err) {
      setMessage(err instanceof Error ? err.message : 'Falha ao salvar configurações.');
    } finally {
      setBusy(false);
    }
  };

  if (loading || !merchant) return <Loading label="Carregando configurações…" />;

  const configured = Boolean(merchant.infinite_tag && merchant.payment_configured_at);

  return (
    <AppShell merchant={merchant} title="Configurações da loja">
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <span className={`rounded-xl px-3 py-2 text-xs font-bold ${configured ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700'}`}>
          <BadgeCheck size={14} className="mr-1 inline" />
          {configured ? 'Pagamentos configurados para sua conta' : 'Configure sua InfiniteTag para receber as vendas'}
        </span>
      </div>

      <form onSubmit={(event) => void save(event)} className="grid gap-5 lg:grid-cols-2">
        <section className="card">
          <h2 className="flex items-center gap-2 font-bold text-gray-900"><CreditCard size={18} className="text-brand-primary" /> Credenciais InfinitePay</h2>
          <p className="mt-1 text-xs text-gray-500">O pagamento dos clientes vai direto para a sua conta InfinitePay. A chave da plataforma é usada apenas na licença SaaS.</p>
          <div className="mt-4 space-y-4">
            <label className="block">
              <span className="label">Sua InfiniteTag</span>
              <input className="input" required value={infiniteTag} onChange={(e) => setInfiniteTag(e.target.value)} placeholder="$seu_perfil" />
              <p className="mt-1 text-[11px] text-gray-400">No App InfinitePay: Vendas → Checkout → Configurações. Copie a tag sem ou com o `$`.</p>
            </label>
            <label className="block">
              <span className="label">API Key da sua conta (opcional)</span>
              <input className="input" type="password" autoComplete="off" value={apiKey} onChange={(e) => setApiKey(e.target.value)} placeholder="inchk_..." />
              <p className="mt-1 text-[11px] text-gray-400">Necessária apenas para opções avançadas (validade, desconto, pagamento único). Deixe vazio para não usar.</p>
            </label>
          </div>
        </section>

        <section className="card">
          <h2 className="flex items-center gap-2 font-bold text-gray-900"><Palette size={18} className="text-brand-primary" /> Marca e identidade</h2>
          <p className="mt-1 text-xs text-gray-500">Personalize o nome que aparece no serviço e como seus itens são chamados.</p>
          <div className="mt-4 space-y-4">
            <label className="block">
              <span className="label">Nome do estabelecimento</span>
              <input className="input" required value={storeName} onChange={(e) => setStoreName(e.target.value)} />
            </label>
            <label className="block">
              <span className="label">Nome da marca exibida na vitrine</span>
              <input className="input" value={brandName} onChange={(e) => setBrandName(e.target.value)} placeholder={storeName} />
            </label>
            <label className="block">
              <span className="label">Tipo de comércio</span>
              <select className="input" value={niche} onChange={(e) => setNiche(e.target.value as Niche)}>
                {(Object.keys(NICHE_LABELS) as Niche[]).map((key) => <option key={key} value={key}>{NICHE_LABELS[key]}</option>)}
              </select>
            </label>
            <label className="block">
              <span className="label">O que você oferece</span>
              <select className="input" value={catalogLabel} onChange={(e) => setCatalogLabel(e.target.value as (typeof CATALOG_ITEM_LABELS)[number])}>
                {CATALOG_ITEM_LABELS.map((item) => <option key={item} value={item}>{item.charAt(0).toUpperCase() + item.slice(1)}</option>)}
              </select>
            </label>
            <label className="block">
              <span className="label">WhatsApp de atendimento</span>
              <input className="input" required value={whatsapp} onChange={(e) => setWhatsapp(e.target.value)} />
            </label>
          </div>
        </section>

        <div className="lg:col-span-2">
          {message && <p className="mb-3 rounded-xl bg-emerald-50 p-3 text-sm font-semibold text-emerald-800">{message}</p>}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="flex items-center gap-2 text-xs text-gray-400"><KeyRound size={14} /> Suas credenciais nunca são exibidas na vitrine pública.</p>
            <button type="submit" disabled={busy} className="btn-primary">
              {busy ? 'Salvando…' : 'Salvar configurações'} <Store size={16} />
            </button>
          </div>
        </div>
      </form>
    </AppShell>
  );
}
