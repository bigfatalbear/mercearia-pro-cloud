/** BEARTEC COMERCIO PRO CLOUD · vitrine do cliente, carrinho e checkout · 2dfce9de-de4b-57ae-a291-a170c20195cd */
import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { ArrowLeft, MapPin, MessageCircle, Plus, Search, ShoppingBag, Store as StoreIcon, Tag, Trash2 } from 'lucide-react';
import { ProductCard } from '@/components/ProductCard';
import { StoreShell } from '@/components/Shell';
import { EmptyState, Loading, Modal, Monogram } from '@/components/ui';
import { createCheckout, getPublicProducts, getPublicStore, listCategories, reserveOrder, subscribeToProducts } from '@/core/api';
import { loadCatalog, saveCatalog } from '@/core/offline';
import { SUPPORT_WHATSAPP, SYSTEM_NAME } from '@/core/config';
import { Link } from '@/core/router';
import { DEMO_FEATURES, SUPPORT_WHATSAPP_DISPLAY, isDemoStore } from '@/core/staticCatalog';
import { applyStoreBrand } from '@/core/theme';
import type { Category, DeliveryType, Product, PublicStore, ReserveItemInput } from '@/core/types';
import { classNames, formatBRL, whatsappLink } from '@/core/utils';

interface CartLine {
  product: Product;
  quantity: number;
  notes: string;
}

interface CheckoutForm {
  name: string;
  whatsapp: string;
  deliveryType: DeliveryType;
  deliveryZone: string;
  addressLine: string;
  addressNumber: string;
  complement: string;
  neighborhood: string;
  city: string;
  state: string;
  zipCode: string;
  notes: string;
}

const EMPTY_FORM: CheckoutForm = {
  name: '', whatsapp: '', deliveryType: 'delivery', deliveryZone: '', addressLine: '', addressNumber: '',
  complement: '', neighborhood: '', city: '', state: '', zipCode: '', notes: '',
};

export function Store({ slug }: { slug: string }) {
  const [store, setStore] = useState<PublicStore | null>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [offline, setOffline] = useState(!navigator.onLine);
  const [search, setSearch] = useState('');
  const [categoryId, setCategoryId] = useState<string>('all');
  const [onlyOffers, setOnlyOffers] = useState(false);
  const [detail, setDetail] = useState<Product | null>(null);
  const [detailNotes, setDetailNotes] = useState('');
  const [cart, setCart] = useState<Record<string, CartLine>>({});
  const [cartOpen, setCartOpen] = useState(false);
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [form, setForm] = useState<CheckoutForm>(EMPTY_FORM);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      // getPublicStore nunca lança: sem Supabase, "demo" usa o fallback
      // estático rotulado e outros slugs retornam null (estado honesto).
      const found = await getPublicStore(slug);
      if (!found) {
        const cached = await loadCatalog(slug).catch(() => undefined);
        if (cached) {
          setStore(cached.store);
          setProducts(cached.products);
          setCategories(cached.categories);
          setOffline(true);
        } else {
          setStore(null);
        }
        return;
      }
      setStore(found);
      applyStoreBrand(found);
      sessionStorage.setItem('mercearia_pro_cloud_store_name', found.store_name);
      const [list, cats] = await Promise.all([
        getPublicProducts(found.id).catch(() => [] as Product[]),
        listCategories(found.id).catch(() => [] as Category[]),
      ]);
      setProducts(list);
      setCategories(cats);
      if (!isDemoStore(found)) {
        await saveCatalog({ slug, store: found, products: list, categories: cats, savedAt: new Date().toISOString() }).catch(() => undefined);
      }
    } catch {
      const cached = await loadCatalog(slug).catch(() => undefined);
      if (cached) {
        setStore(cached.store);
        setProducts(cached.products);
        setCategories(cached.categories);
        setOffline(true);
      } else {
        setStore(null);
      }
    } finally {
      setLoading(false);
    }
  }, [slug]);

  useEffect(() => {
    void load().catch(() => setLoading(false));
    const onOnline = () => {
      setOffline(false);
      void load().catch(() => undefined);
    };
    const onOffline = () => setOffline(true);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, [load]);

  useEffect(() => {
    if (!store || offline || isDemoStore(store)) return;
    return subscribeToProducts(store.id, (updated) => {
      setProducts((prev) => {
        const index = prev.findIndex((item) => item.id === updated.id);
        const next = [...prev];
        if (index >= 0) next[index] = updated;
        else if (updated.is_active) next.push(updated);
        return next.sort((a, b) => a.name.localeCompare(b.name));
      });
      setCart((prev) => {
        if (!prev[updated.id]) return prev;
        if (!updated.is_active || updated.stock_available < prev[updated.id].quantity) {
          const copy = { ...prev };
          delete copy[updated.id];
          return copy;
        }
        return { ...prev, [updated.id]: { ...prev[updated.id], product: updated } };
      });
    });
  }, [store, offline]);

  const lines = useMemo(() => Object.values(cart), [cart]);
  const itemCount = lines.reduce((sum, line) => sum + line.quantity, 0);
  const subtotal = lines.reduce((sum, line) => sum + (line.product.promo_price_cents || line.product.price_cents) * line.quantity, 0);
  const selectedRegion = store?.delivery_regions?.find((region) => region.name === form.deliveryZone);
  const deliveryFee = store && form.deliveryType === 'delivery' ? (selectedRegion?.fee_cents ?? store.delivery_fee_cents) : 0;
  const total = subtotal + deliveryFee;
  const belowMinimum = Boolean(store && form.deliveryType === 'delivery' && subtotal < store.min_order_cents);

  const filtered = products.filter((product) => {
    const matchSearch = `${product.name} ${product.brand ?? ''}`.toLowerCase().includes(search.toLowerCase());
    const matchCategory = categoryId === 'all' || product.category_id === categoryId;
    const matchOffer = !onlyOffers || Boolean(product.promo_price_cents && product.promo_price_cents > 0);
    return matchSearch && matchCategory && matchOffer && product.stock_available > 0;
  });

  const addToCart = (product: Product, notes = '') => {
    setCart((prev) => {
      const current = prev[product.id];
      if (current && current.quantity >= product.stock_available) return prev;
      return {
        ...prev,
        [product.id]: {
          product,
          quantity: (current?.quantity ?? 0) + 1,
          notes: notes || current?.notes || '',
        },
      };
    });
  };

  const changeQuantity = (productId: string, delta: number) => {
    setCart((prev) => {
      const line = prev[productId];
      if (!line) return prev;
      const quantity = line.quantity + delta;
      if (quantity <= 0) {
        const copy = { ...prev };
        delete copy[productId];
        return copy;
      }
      if (quantity > line.product.stock_available) return prev;
      return { ...prev, [productId]: { ...line, quantity } };
    });
  };

  const submitOrder = async (event: FormEvent) => {
    event.preventDefault();
    if (!store || lines.length === 0) return;
    if (isDemoStore(store)) {
      setError(`Esta é uma vitrine de demonstração, sem pedidos reais. Fale no WhatsApp ${SUPPORT_WHATSAPP_DISPLAY} para criar a sua loja.`);
      return;
    }
    setBusy(true);
    setError('');
    try {
      const items: ReserveItemInput[] = lines.map((line) => ({
        productId: line.product.id,
        quantity: line.quantity,
        notes: line.notes || null,
      }));
      const reserved = await reserveOrder({
        p_merchant: store.id,
        p_items: items,
        p_customer_name: form.name.trim(),
        p_customer_whatsapp: form.whatsapp.trim(),
        p_delivery_type: form.deliveryType,
        p_address_line: form.addressLine.trim(),
        p_address_number: form.addressNumber.trim(),
        p_complement: form.complement.trim() || null,
        p_neighborhood: form.neighborhood.trim() || null,
        p_city: form.city.trim() || null,
        p_state: form.state.trim() || null,
        p_zip_code: form.zipCode.trim() || null,
        p_delivery_zone: form.deliveryType === 'delivery' ? form.deliveryZone || null : null,
        p_notes: form.notes.trim() || null,
      });
      const checkout = await createCheckout({
        action: 'order',
        merchantId: store.id,
        orderNsu: reserved.order_nsu,
        origin: `${window.location.origin}${window.location.pathname}`,
      });
      setCart({});
      window.location.href = checkout.url;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não foi possível finalizar o pedido.');
    } finally {
      setBusy(false);
    }
  };

  if (loading) return <Loading label="Abrindo vitrine…" />;

  if (!store) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-gray-50 p-6 text-center">
        <StoreIcon size={40} className="text-gray-300" />
        <h1 className="text-xl font-black text-gray-900">Vitrine indisponível no momento</h1>
        <p className="max-w-md text-sm text-gray-500">
          Não conseguimos carregar a loja “{slug}”. Confira o endereço — ou o sistema pode estar em
          manutenção. O {SYSTEM_NAME} continua apresentável: veja a vitrine de demonstração ou fale
          com o suporte no WhatsApp {SUPPORT_WHATSAPP_DISPLAY}.
        </p>
        <div className="flex flex-col gap-2 sm:flex-row">
          <Link to="/loja/demo" className="btn-primary"><StoreIcon size={16} /> Ver vitrine de demonstração</Link>
          <a
            href={whatsappLink(SUPPORT_WHATSAPP, `Olá! Preciso de ajuda com a vitrine "${slug}" do ${SYSTEM_NAME}.`)}
            target="_blank"
            rel="noopener noreferrer"
            className="btn-ghost"
          >
            <MessageCircle size={16} /> WhatsApp {SUPPORT_WHATSAPP_DISPLAY}
          </a>
          <Link to="/" className="btn-ghost"><ArrowLeft size={16} /> Início</Link>
        </div>
      </div>
    );
  }

  const demo = isDemoStore(store);

  return (
    <StoreShell store={store}>
      {offline && (
        <div className="mb-4 rounded-xl bg-amber-50 px-3 py-2 text-center text-xs font-semibold text-amber-800">
          Você está offline — exibindo o catálogo salvo neste dispositivo.
        </div>
      )}
      {demo && (
        <div className="mb-4 rounded-xl bg-amber-50 px-3 py-2 text-center text-xs font-bold text-amber-800">
          DEMONSTRAÇÃO — loja de exemplo do {SYSTEM_NAME}, sem produtos reais à venda.
        </div>
      )}
      {store.slogan && <p className="mb-4 rounded-xl bg-emerald-50 px-3 py-2 text-center text-xs font-semibold text-emerald-800">{store.slogan}</p>}

      <div className="sticky top-[62px] z-20 -mx-4 mb-4 bg-[var(--brand-tone)] px-4 py-2">
        <div className="relative mb-2">
          <Search className="absolute left-3 top-3 text-gray-400" size={17} />
          <input className="input pl-10" placeholder={`Buscar ${store.catalog_item_label}s...`} value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        <div className="scrollbar-hide flex gap-2 overflow-x-auto pb-1">
          <button type="button" onClick={() => setCategoryId('all')} className={classNames('chip', categoryId === 'all' && 'chip-active')}>Todos</button>
          <button
            type="button"
            onClick={() => setOnlyOffers((value) => !value)}
            className={classNames('chip flex items-center gap-1', onlyOffers && 'chip-active')}
          >
            <Tag size={12} /> Ofertas
          </button>
          {categories.map((category) => (
            <button
              key={category.id}
              type="button"
              onClick={() => setCategoryId(category.id)}
              className={classNames('chip', categoryId === category.id && 'chip-active')}
            >
              {category.name}
            </button>
          ))}
        </div>
      </div>

      {products.length === 0 ? (
        <section className="card text-center">
          <StoreIcon size={36} className="mx-auto text-brand-primary" />
          <h2 className="mt-3 text-lg font-black text-gray-900">
            {demo ? 'Assim fica a vitrine do seu comércio' : `Nenhum ${store.catalog_item_label} cadastrado ainda`}
          </h2>
          <p className="mx-auto mt-2 max-w-md text-sm text-gray-500">
            {demo
              ? 'Esta é a tela que o cliente vê. Quando o lojista cadastra produtos no painel, eles aparecem aqui com busca, categorias, ofertas e carrinho.'
              : 'Esta loja ainda não publicou itens, ou o catálogo está temporariamente indisponível. Fale com a loja pelo WhatsApp abaixo.'}
          </p>
          <div className="mx-auto mt-5 grid max-w-lg gap-3 text-left sm:grid-cols-2">
            {DEMO_FEATURES.map((feature) => (
              <div key={feature.title} className="rounded-xl bg-gray-50 p-3">
                <h3 className="text-sm font-bold text-gray-900">{feature.title}</h3>
                <p className="mt-1 text-xs leading-relaxed text-gray-500">{feature.text}</p>
              </div>
            ))}
          </div>
          <div className="mt-6 flex flex-col justify-center gap-2 sm:flex-row">
            <a
              href={whatsappLink(SUPPORT_WHATSAPP, `Olá! Quero criar minha loja no ${SYSTEM_NAME}.`)}
              target="_blank"
              rel="noopener noreferrer"
              className="btn-primary"
            >
              <MessageCircle size={16} /> WhatsApp {SUPPORT_WHATSAPP_DISPLAY}
            </a>
            <Link to="/cadastro" className="btn-ghost">Criar minha loja</Link>
          </div>
        </section>
      ) : filtered.length === 0 ? (
        <EmptyState title={`Nenhum ${store.catalog_item_label} disponível`} description="Tente outra busca ou categoria." />
      ) : (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {filtered.map((product) => (
            <ProductCard
              key={product.id}
              product={product}
              inCart={cart[product.id]?.quantity ?? 0}
              onAdd={() => addToCart(product)}
              onOpen={() => {
                setDetail(product);
                setDetailNotes(cart[product.id]?.notes ?? '');
              }}
            />
          ))}
        </div>
      )}

      <div className="mt-6 flex items-center justify-center gap-2 text-xs text-gray-500">
        <MapPin size={14} />
        {store.opening_hours?.open} às {store.opening_hours?.close} · WhatsApp{' '}
        <a href={whatsappLink(store.whatsapp, `Olá! Vim pela vitrine ${store.store_name}.`)} className="font-bold text-brand-primary">
          {store.whatsapp}
        </a>
      </div>

      {products.length > 0 && (
        <button
          type="button"
          onClick={() => setCartOpen(true)}
          className="fixed bottom-16 right-4 z-30 flex items-center gap-2 rounded-full bg-brand-primary px-5 py-3.5 text-sm font-bold text-white shadow-xl active:scale-95"
        >
          <ShoppingBag size={18} />
          {itemCount} {itemCount === 1 ? 'item' : 'itens'} · {formatBRL(subtotal)}
        </button>
      )}

      <Modal open={Boolean(detail)} onClose={() => setDetail(null)} title={detail?.name ?? ''} wide>
        {detail && (
          <div>
            <div className="mb-4 aspect-square w-full overflow-hidden rounded-2xl bg-gray-50">
              {detail.image_url ? (
                <img src={detail.image_url} alt={detail.name} className="h-full w-full object-cover" />
              ) : (
                <div className="flex h-full items-center justify-center"><Monogram name={detail.name} size={96} /></div>
              )}
            </div>
            <p className="text-2xl font-black text-brand-primary">
              {formatBRL(detail.promo_price_cents || detail.price_cents)}
            </p>
            {detail.promo_price_cents ? <p className="text-sm text-gray-400 line-through">{formatBRL(detail.price_cents)}</p> : null}
            <dl className="mt-4 grid grid-cols-2 gap-3 text-xs">
              <div><dt className="font-bold text-gray-400">Marca</dt><dd>{detail.brand ?? '—'}</dd></div>
              <div><dt className="font-bold text-gray-400">Unidade</dt><dd>{detail.unit_type} {detail.package_weight_volume ?? ''}</dd></div>
              <div><dt className="font-bold text-gray-400">EAN</dt><dd>{detail.ean_barcode ?? '—'}</dd></div>
              <div><dt className="font-bold text-gray-400">Disponível</dt><dd>{detail.stock_available}</dd></div>
            </dl>
            {detail.description && <p className="mt-4 text-sm text-gray-600">{detail.description}</p>}
            {detail.ingredients_allergens && (
              <p className="mt-3 rounded-xl bg-amber-50 p-3 text-xs text-amber-800"><b>Ingredientes / alérgenos:</b> {detail.ingredients_allergens}</p>
            )}
            <label className="mt-4 block">
              <span className="label">Observação (ex.: escolher frutas mais maduras)</span>
              <textarea className="input" rows={2} value={detailNotes} onChange={(e) => setDetailNotes(e.target.value)} />
            </label>
            <button
              type="button"
              disabled={detail.stock_available <= 0 || (cart[detail.id]?.quantity ?? 0) >= detail.stock_available}
              onClick={() => {
                addToCart(detail, detailNotes);
                setDetail(null);
              }}
              className="btn-primary mt-4 w-full"
            >
              <Plus size={16} /> Adicionar ao carrinho
            </button>
          </div>
        )}
      </Modal>

      <Modal open={cartOpen} onClose={() => setCartOpen(false)} title="Seu carrinho">
        {lines.length === 0 ? (
          <EmptyState title="Carrinho vazio" description="Adicione produtos na vitrine." />
        ) : (
          <div>
            <ul className="divide-y divide-gray-100">
              {lines.map((line) => (
                <li key={line.product.id} className="flex items-center gap-3 py-3">
                  <div className="h-12 w-12 shrink-0 overflow-hidden rounded-lg bg-gray-100">
                    {line.product.image_url && <img src={line.product.image_url} alt={line.product.name} className="h-full w-full object-cover" />}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-bold text-gray-800">{line.product.name}</p>
                    <p className="text-[11px] text-gray-400">{formatBRL((line.product.promo_price_cents || line.product.price_cents) * line.quantity)}</p>
                    {line.notes && <p className="text-[11px] italic text-amber-700">“{line.notes}”</p>}
                  </div>
                  <div className="flex items-center gap-1">
                    <button type="button" onClick={() => changeQuantity(line.product.id, -1)} className="h-8 w-8 rounded-lg bg-gray-100 font-bold">−</button>
                    <span className="w-6 text-center text-sm font-bold">{line.quantity}</span>
                    <button
                      type="button"
                      disabled={line.quantity >= line.product.stock_available}
                      onClick={() => changeQuantity(line.product.id, 1)}
                      className="h-8 w-8 rounded-lg bg-gray-100 font-bold disabled:opacity-40"
                    >
                      +
                    </button>
                  </div>
                  <button type="button" onClick={() => changeQuantity(line.product.id, -line.quantity)} className="text-gray-300 hover:text-red-500"><Trash2 size={15} /></button>
                </li>
              ))}
            </ul>
            <div className="mt-3 flex items-center justify-between border-t border-gray-100 pt-3 text-sm font-bold">
              <span>Subtotal</span><span>{formatBRL(subtotal)}</span>
            </div>
            <button type="button" onClick={() => { setCartOpen(false); setCheckoutOpen(true); }} className="btn-primary mt-4 w-full">
              Finalizar pedido
            </button>
          </div>
        )}
      </Modal>

      <Modal open={checkoutOpen} onClose={() => setCheckoutOpen(false)} title="Finalizar pedido" wide>
        <form onSubmit={(event) => void submitOrder(event)} className="space-y-3">
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block"><span className="label">Nome *</span><input className="input" required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></label>
            <label className="block"><span className="label">WhatsApp *</span><input className="input" required value={form.whatsapp} onChange={(e) => setForm({ ...form, whatsapp: e.target.value })} /></label>
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setForm({ ...form, deliveryType: 'delivery' })}
              className={classNames('flex-1 rounded-xl border px-3 py-2 text-xs font-bold', form.deliveryType === 'delivery' ? 'border-brand-primary bg-emerald-50 text-brand-primary' : 'border-gray-200 text-gray-500')}
            >
              Entrega local
            </button>
            <button
              type="button"
              onClick={() => setForm({ ...form, deliveryType: 'pickup' })}
              className={classNames('flex-1 rounded-xl border px-3 py-2 text-xs font-bold', form.deliveryType === 'pickup' ? 'border-brand-primary bg-emerald-50 text-brand-primary' : 'border-gray-200 text-gray-500')}
            >
              Retirada na loja
            </button>
          </div>
          {form.deliveryType === 'delivery' && store.delivery_regions.length > 0 && (
            <label className="block">
              <span className="label">Região de entrega</span>
              <select className="input" value={form.deliveryZone} onChange={(e) => setForm({ ...form, deliveryZone: e.target.value })}>
                <option value="">Taxa padrão — {formatBRL(store.delivery_fee_cents)}</option>
                {store.delivery_regions.map((region) => (
                  <option key={region.name} value={region.name}>
                    {region.name} — {formatBRL(region.fee_cents)}
                  </option>
                ))}
              </select>
            </label>
          )}

          {form.deliveryType === 'delivery' && (
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block sm:col-span-2"><span className="label">Rua / Avenida *</span><input className="input" required value={form.addressLine} onChange={(e) => setForm({ ...form, addressLine: e.target.value })} /></label>
              <label className="block"><span className="label">Número *</span><input className="input" required value={form.addressNumber} onChange={(e) => setForm({ ...form, addressNumber: e.target.value })} /></label>
              <label className="block"><span className="label">Complemento</span><input className="input" value={form.complement} onChange={(e) => setForm({ ...form, complement: e.target.value })} /></label>
              <label className="block"><span className="label">Bairro</span><input className="input" value={form.neighborhood} onChange={(e) => setForm({ ...form, neighborhood: e.target.value })} /></label>
              <label className="block"><span className="label">CEP</span><input className="input" value={form.zipCode} onChange={(e) => setForm({ ...form, zipCode: e.target.value })} /></label>
              <label className="block"><span className="label">Cidade</span><input className="input" value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} /></label>
              <label className="block"><span className="label">UF</span><input className="input" value={form.state} onChange={(e) => setForm({ ...form, state: e.target.value })} /></label>
            </div>
          )}
          <label className="block"><span className="label">Observação geral</span><textarea className="input" rows={2} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} /></label>
          <div className="rounded-xl bg-gray-50 p-3 text-sm">
            <div className="flex justify-between"><span>Produtos</span><span>{formatBRL(subtotal)}</span></div>
            {form.deliveryType === 'delivery' && <div className="flex justify-between"><span>Entrega{selectedRegion ? ` · ${selectedRegion.name}` : ''}</span><span>{formatBRL(deliveryFee)}</span></div>}
            <div className="mt-1 flex justify-between border-t border-gray-200 pt-1 font-black"><span>Total</span><span>{formatBRL(total)}</span></div>
          </div>
          {belowMinimum && <p className="rounded-xl bg-amber-50 p-3 text-xs font-semibold text-amber-800">Pedido mínimo para entrega: {formatBRL(store.min_order_cents)}.</p>}
          {error && <p className="rounded-xl bg-red-50 p-3 text-xs text-red-700">{error}</p>}
          <button type="submit" disabled={busy || belowMinimum} className="btn-primary w-full">
            {busy ? 'Reservando estoque…' : 'Pagar com InfinitePay'}
          </button>
          <p className="text-center text-[10px] text-gray-400">Estoque reservado por 15 minutos. O pagamento vai direto para a conta do lojista.</p>
        </form>
      </Modal>
    </StoreShell>
  );
}
