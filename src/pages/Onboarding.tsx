/** BEARTEC COMERCIO PRO CLOUD · wizard de personalização inicial · 2dfce9de-de4b-57ae-a291-a170c20195cd */
import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import { ArrowLeft, ArrowRight, Check, ImagePlus } from 'lucide-react';
import { CATALOG_ITEM_LABELS, DEFAULT_CATEGORIES, NICHE_LABELS, READY_THEMES } from '@/core/config';
import { seedCategories, updateMerchant } from '@/core/api';
import { useAuth, useMerchant } from '@/core/hooks';
import { uploadWebP } from '@/core/image';
import { navigate } from '@/core/router';
import { applyBrand, readableText } from '@/core/theme';
import type { Niche, OpeningHours } from '@/core/types';
import { classNames } from '@/core/utils';
import { Loading, Monogram } from '@/components/ui';

export function Onboarding() {
  const { user } = useAuth();
  const { merchant, loading } = useMerchant(user?.id);
  const [step, setStep] = useState(0);
  const [niche, setNiche] = useState<Niche>('comercio_geral');
  const [brandName, setBrandName] = useState('');
  const [catalogLabel, setCatalogLabel] = useState<(typeof CATALOG_ITEM_LABELS)[number]>('produto');
  const [primary, setPrimary] = useState('#16a34a');
  const [accent, setAccent] = useState('#f59e0b');
  const [tone, setTone] = useState('#ffffff');
  const [slogan, setSlogan] = useState('');
  const [deliveryFee, setDeliveryFee] = useState('0');
  const [minOrder, setMinOrder] = useState('0');
  const [hours, setHours] = useState<OpeningHours>({ open: '08:00', close: '18:00', days: [1, 2, 3, 4, 5, 6] });
  const [logoFile, setLogoFile] = useState<File | null>(null);
  const [logoPreview, setLogoPreview] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!merchant) return;
    setNiche((merchant.niche as Niche) ?? 'comercio_geral');
    setBrandName(merchant.brand_name ?? '');
    setCatalogLabel(merchant.catalog_item_label ?? 'produto');
    setPrimary(merchant.primary_color);
    setAccent(merchant.accent_color);
    setTone(merchant.background_tone);
    setSlogan(merchant.slogan ?? '');
    setDeliveryFee((merchant.delivery_fee_cents / 100).toFixed(2));
    setMinOrder((merchant.min_order_cents / 100).toFixed(2));
    setHours(merchant.opening_hours);
    setLogoPreview(merchant.logo_url);
  }, [merchant]);

  useEffect(() => {
    applyBrand({ primary, accent, tone });
  }, [primary, accent, tone]);

  if (loading || !merchant) return <Loading label="Preparando sua loja…" />;

  const pickLogo = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0] ?? null;
    setLogoFile(file);
    if (file) setLogoPreview(URL.createObjectURL(file));
  };

  const toggleDay = (day: number) => {
    setHours((prev) => ({
      ...prev,
      days: prev.days.includes(day) ? prev.days.filter((value) => value !== day) : [...prev.days, day].sort(),
    }));
  };

  const save = async () => {
    setBusy(true);
    setError('');
    try {
      let logoUrl = merchant.logo_url;
      if (logoFile) {
        const uploaded = await uploadWebP(logoFile, merchant.id, 'logo');
        logoUrl = uploaded.publicUrl;
      }
      await updateMerchant(merchant.id, {
        niche,
        brand_name: brandName.trim() || null,
        catalog_item_label: catalogLabel,
        primary_color: primary,
        accent_color: accent,
        background_tone: tone,
        slogan: slogan.trim() || null,
        delivery_fee_cents: Math.max(0, Math.round(Number(deliveryFee || 0) * 100)),
        min_order_cents: Math.max(0, Math.round(Number(minOrder || 0) * 100)),
        opening_hours: hours,
        logo_url: logoUrl,
        onboarding_done: true,
      });
      await seedCategories(merchant.id, niche);
      navigate('/painel');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Falha ao salvar a personalização.');
    } finally {
      setBusy(false);
    }
  };

  const steps = ['Tipo de comércio', 'Cores e identidade', 'Entrega e horário'];

  return (
    <div className="min-h-screen bg-gray-50 px-4 py-8">
      <div className="mx-auto max-w-5xl">
        <div className="mb-6 flex items-center gap-2">
          {steps.map((label, index) => (
            <div key={label} className="flex flex-1 items-center gap-2">
              <span
                className={classNames(
                  'flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-bold',
                  index <= step ? 'bg-brand-primary text-white' : 'bg-gray-200 text-gray-500',
                )}
              >
                {index < step ? <Check size={14} /> : index + 1}
              </span>
              <span className={classNames('hidden text-xs font-semibold sm:block', index === step ? 'text-gray-900' : 'text-gray-400')}>
                {label}
              </span>
              {index < steps.length - 1 && <span className="h-px flex-1 bg-gray-200" />}
            </div>
          ))}
        </div>

        <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
          <div className="card">
            {step === 0 && (
              <div>
                <h1 className="text-2xl font-black text-gray-900">Que tipo de comércio é o seu?</h1>
                <p className="mt-1 text-sm text-gray-500">Criamos automaticamente 6 categorias pertinentes ao seu nicho.</p>
                <div className="mt-6 grid gap-3 sm:grid-cols-2">
                  {(Object.keys(NICHE_LABELS) as Niche[]).map((key) => (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setNiche(key)}
                      className={classNames(
                        'rounded-2xl border p-4 text-left transition',
                        niche === key ? 'border-brand-primary bg-emerald-50' : 'border-gray-200 hover:border-gray-300',
                      )}
                    >
                      <span className="block text-sm font-bold text-gray-900">{NICHE_LABELS[key]}</span>
                      <span className="mt-1 block text-[11px] text-gray-500">{DEFAULT_CATEGORIES[key].join(' · ')}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {step === 1 && (
              <div>
                <h1 className="text-2xl font-black text-gray-900">Cores e identidade</h1>
                <p className="mt-1 text-sm text-gray-500">Temas prontos ou escolha suas cores. A prévia atualiza ao vivo.</p>
                <div className="mt-6 flex flex-wrap gap-2">
                  {READY_THEMES.map((theme) => (
                    <button
                      key={theme.name}
                      type="button"
                      onClick={() => {
                        setPrimary(theme.primary);
                        setAccent(theme.accent);
                        setTone(theme.tone);
                      }}
                      className="rounded-xl border border-gray-200 px-3 py-2 text-xs font-semibold text-gray-600 hover:border-brand-primary"
                    >
                      <span className="mr-2 inline-flex gap-1 align-middle">
                        <span className="h-3 w-3 rounded-full" style={{ background: theme.primary }} />
                        <span className="h-3 w-3 rounded-full" style={{ background: theme.accent }} />
                      </span>
                      {theme.name}
                    </button>
                  ))}
                </div>
                <div className="mt-6 grid gap-4 sm:grid-cols-3">
                  <label className="block">
                    <span className="label">Cor principal</span>
                    <input type="color" className="input h-11" value={primary} onChange={(e) => setPrimary(e.target.value)} />
                  </label>
                  <label className="block">
                    <span className="label">Cor de destaque</span>
                    <input type="color" className="input h-11" value={accent} onChange={(e) => setAccent(e.target.value)} />
                  </label>
                  <label className="block">
                    <span className="label">Fundo da vitrine</span>
                    <input type="color" className="input h-11" value={tone} onChange={(e) => setTone(e.target.value)} />
                  </label>
                </div>
                <div className="mt-6">
                  <span className="label">Logo (opcional · WebP 200×200, até 15 KB)</span>
                  <div className="flex items-center gap-3">
                    <button type="button" onClick={() => fileRef.current?.click()} className="btn-ghost">
                      <ImagePlus size={16} /> Escolher logo
                    </button>
                    <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={pickLogo} />
                    {logoPreview && <img src={logoPreview} alt="Prévia da logo" className="h-12 w-12 rounded-xl object-cover" />}
                    {!logoPreview && <Monogram name={merchant.store_name} size={48} />}
                  </div>
                </div>
                <label className="mt-6 block">
                  <span className="label">Nome da sua marca no serviço</span>
                  <input className="input" value={brandName} onChange={(e) => setBrandName(e.target.value)} placeholder={merchant.store_name} />
                  <p className="mt-1 text-[11px] text-gray-400">Aparece no topo da vitrine. Se vazio, usamos o nome do estabelecimento.</p>
                </label>
                <label className="mt-4 block">
                  <span className="label">Como chamar o que você oferece?</span>
                  <select className="input" value={catalogLabel} onChange={(e) => setCatalogLabel(e.target.value as (typeof CATALOG_ITEM_LABELS)[number])}>
                    {CATALOG_ITEM_LABELS.map((label) => <option key={label} value={label}>{label.charAt(0).toUpperCase() + label.slice(1)}</option>)}
                  </select>
                </label>
                <label className="mt-4 block">
                  <span className="label">Slogan / aviso do topo</span>
                  <input className="input" value={slogan} onChange={(e) => setSlogan(e.target.value)} placeholder="Peça já! Entrega rápida no bairro" />
                </label>
              </div>
            )}

            {step === 2 && (
              <div>
                <h1 className="text-2xl font-black text-gray-900">Entrega e horário</h1>
                <p className="mt-1 text-sm text-gray-500">Defina taxa fixa, pedido mínimo e quando sua loja atende.</p>
                <div className="mt-6 grid gap-4 sm:grid-cols-2">
                  <label className="block">
                    <span className="label">Taxa fixa de entrega (R$)</span>
                    <input className="input" inputMode="decimal" value={deliveryFee} onChange={(e) => setDeliveryFee(e.target.value)} />
                  </label>
                  <label className="block">
                    <span className="label">Pedido mínimo (R$)</span>
                    <input className="input" inputMode="decimal" value={minOrder} onChange={(e) => setMinOrder(e.target.value)} />
                  </label>
                  <label className="block">
                    <span className="label">Abertura</span>
                    <input className="input" type="time" value={hours.open} onChange={(e) => setHours({ ...hours, open: e.target.value })} />
                  </label>
                  <label className="block">
                    <span className="label">Fechamento</span>
                    <input className="input" type="time" value={hours.close} onChange={(e) => setHours({ ...hours, close: e.target.value })} />
                  </label>
                </div>
                <div className="mt-6">
                  <span className="label">Dias de funcionamento</span>
                  <div className="flex flex-wrap gap-1.5">
                    {['D', 'S', 'T', 'Q', 'Q', 'S', 'S'].map((label, index) => {
                      const day = index;
                      return (
                        <button
                          key={`${label}-${index}`}
                          type="button"
                          onClick={() => toggleDay(day)}
                          className={classNames(
                            'h-9 w-9 rounded-xl text-xs font-bold transition',
                            hours.days.includes(day) ? 'bg-brand-primary text-white' : 'bg-gray-100 text-gray-500',
                          )}
                        >
                          {label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            {error && <p className="mt-5 rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</p>}

            <div className="mt-8 flex items-center justify-between">
              <button type="button" onClick={() => setStep((value) => Math.max(0, value - 1))} className="btn-ghost" disabled={step === 0}>
                <ArrowLeft size={16} /> Voltar
              </button>
              {step < 2 ? (
                <button type="button" onClick={() => setStep((value) => value + 1)} className="btn-primary">
                  Próximo <ArrowRight size={16} />
                </button>
              ) : (
                <button type="button" onClick={() => void save()} disabled={busy} className="btn-primary">
                  {busy ? 'Salvando…' : 'Finalizar e abrir painel'} <Check size={16} />
                </button>
              )}
            </div>
          </div>

          <aside className="hidden lg:block">
            <p className="mb-3 text-xs font-bold uppercase tracking-wide text-gray-400">Prévia da vitrine</p>
            <div className="mx-auto w-[280px] overflow-hidden rounded-[2rem] border-8 border-gray-900 bg-white shadow-xl">
              <div className="p-3 text-white" style={{ background: `linear-gradient(135deg, ${primary}, ${accent})`, color: readableText(primary) }}>
                <div className="flex items-center gap-2">
                  {logoPreview ? (
                    <img src={logoPreview} alt="Logo" className="h-8 w-8 rounded-lg bg-white object-cover" />
                  ) : (
                    <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-white/30 text-sm font-black">B</span>
                  )}
                  <div className="min-w-0">
                    <p className="truncate text-xs font-black">{brandName || merchant.store_name}</p>
                    <p className="truncate text-[9px] opacity-90">{slogan || 'Sua loja online'}</p>
                  </div>
                </div>
              </div>
              <div className="p-3" style={{ background: tone }}>
                <p className="mb-2 text-[10px] font-bold text-gray-500">Ofertas do dia</p>
                <div className="grid grid-cols-2 gap-2">
                  {[1, 2].map((item) => (
                    <div key={item} className="rounded-xl bg-white p-2 shadow-sm">
                      <div className="mb-2 h-16 rounded-lg bg-gray-100" />
                      <p className="text-[10px] font-bold text-gray-700">{catalogLabel} {item}</p>
                      <p className="text-xs font-black" style={{ color: primary }}>R$ 9,90</p>
                      <span className="mt-2 block rounded-lg py-1 text-center text-[9px] font-bold text-white" style={{ background: primary }}>
                        Adicionar
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
}
