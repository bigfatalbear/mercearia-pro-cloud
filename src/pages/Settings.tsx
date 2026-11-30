/** Mercearia Pro Cloud · configurações da loja (pagamento e marca) · 2dfce9de-de4b-57ae-a291-a170c20195cd */
import { useEffect, useState, type FormEvent } from 'react';
import { BadgeCheck, CreditCard, KeyRound, Link2, Palette, Share2, Store } from 'lucide-react';
import { AppShell } from '@/components/Shell';
import { ShareStoreModal } from '@/components/ShareStoreModal';
import { Loading } from '@/components/ui';
import { checkSlugAvailable, updateMerchant } from '@/core/api';
import { CATALOG_ITEM_LABELS } from '@/core/config';
import { useAuth, useMerchant } from '@/core/hooks';
import { storefrontUrl } from '@/core/links';
import type { Niche } from '@/core/types';
import { slugify } from '@/core/utils';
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
  const [slug, setSlug] = useState('');
  const [slugAvailable, setSlugAvailable] = useState<boolean | null>(null);
  const [shareMessage, setShareMessage] = useState('');
  const [baseUrl, setBaseUrl] = useState('');
  const [shareOpen, setShareOpen] = useState(false);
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
    setSlug(merchant.slug);
    setShareMessage(merchant.share_message ?? '');
    setBaseUrl(merchant.storefront_base_url ?? '');
  }, [merchant]);

  useEffect(() => {
    if (!merchant || !slug) return;
    let active = true;
    const timer = window.setTimeout(() => {
      void checkSlugAvailable(slugify(slug), merchant.id)
        .then((ok) => {
          if (active) setSlugAvailable(ok);
        })
        .catch(() => {
          if (active) setSlugAvailable(null);
        });
    }, 300);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [slug, merchant]);

  const save = async (event: FormEvent) => {
    event.preventDefault();
    if (!merchant) return;
    if (slugAvailable === false) {
      setMessage('Esse endereço já está em uso. Escolha outro para a sua vitrine.');
      return;
    }
    setBusy(true);
    setMessage('');
    try {
      await updateMerchant(merchant.id, {
        store_name: storeName.trim(),
        brand_name: brandName.trim() || null,
        whatsapp: whatsapp.trim(),
        niche,
        catalog_item_label: catalogLabel,
        slug: slugify(slug),
        share_message: shareMessage.trim() || null,
        storefront_base_url: baseUrl.trim() || null,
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

        <section className="card lg:col-span-2">
          <h2 className="flex items-center gap-2 font-bold text-gray-900"><Link2 size={18} className="text-brand-primary" /> Link personalizado da vitrine</h2>
          <p className="mt-1 text-xs text-gray-500">Escolha o endereço da sua loja e envie o link aos clientes. Cada comerciante tem o seu.</p>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <label className="block">
              <span className="label">Endereço da loja (slug)</span>
              <input className="input" required value={slug} onChange={(e) => { const next = slugify(e.target.value); setSlug(next); setSlugAvailable(null); }} placeholder="minha-loja" />
              <p className={`mt-1 text-[11px] font-semibold ${slugAvailable === false ? 'text-red-600' : slugAvailable === true ? 'text-emerald-600' : 'text-gray-400'}`}>
                {slugAvailable === false ? 'Endereço já em uso' : slugAvailable === true ? 'Endereço disponível' : 'Verificando disponibilidade…'}
              </p>
            </label>
            <label className="block">
              <span className="label">Domínio próprio (opcional)</span>
              <input className="input" value={baseUrl} onChange={(e) => setBaseUrl(e.target.value)} placeholder="https://minhaloja.com" />
              <p className="mt-1 text-[11px] text-gray-400">Deixe vazio para usar o endereço da plataforma. Preparado para domínio/subdomínio próprio.</p>
            </label>
          </div>
          <div className="mt-4 rounded-xl bg-gray-50 p-3 text-[11px]">
            <span className="font-bold text-gray-500">Link dos clientes:</span>{' '}
            <span className="break-all text-gray-700">{storefrontUrl(slugify(slug), baseUrl)}</span>
          </div>
          <label className="mt-4 block">
            <span className="label">Mensagem ao compartilhar no WhatsApp</span>
            <textarea className="input" rows={2} value={shareMessage} onChange={(e) => setShareMessage(e.target.value)} placeholder="Olá! Confira a vitrine da Minha Loja: " />
          </label>
          <button type="button" onClick={() => setShareOpen(true)} className="btn-ghost mt-3">
            <Share2 size={16} /> Copiar link, WhatsApp e QR Code
          </button>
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
      <ShareStoreModal merchant={merchant} open={shareOpen} onClose={() => setShareOpen(false)} />
    </AppShell>
  );
}
