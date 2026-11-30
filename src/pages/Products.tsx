/** BEARTEC COMERCIO PRO CLOUD · gestão de produtos · 2dfce9de-de4b-57ae-a291-a170c20195cd */
import { useEffect, useState, type FormEvent } from 'react';
import { Pencil, Plus, Search, Trash2 } from 'lucide-react';
import { AppShell } from '@/components/Shell';
import { EmptyState, Loading, Modal } from '@/components/ui';
import { createProduct, deleteProduct, listCategories, listProducts, updateProduct } from '@/core/api';
import { useAuth, useMerchant } from '@/core/hooks';
import { uploadWebP } from '@/core/image';
import type { Category, Product, ProductInput, UnitType } from '@/core/types';
import { UNIT_TYPES } from '@/core/config';
import { formatBRL } from '@/core/utils';

interface FormState {
  name: string;
  brand: string;
  ean_barcode: string;
  category_id: string;
  description: string;
  ingredients_allergens: string;
  unit_type: UnitType;
  package_weight_volume: string;
  price: string;
  promo: string;
  aisle_location: string;
  stock_physical: string;
  stock_safety_margin: string;
  is_active: boolean;
}

const EMPTY: FormState = {
  name: '', brand: '', ean_barcode: '', category_id: '', description: '', ingredients_allergens: '',
  unit_type: 'un', package_weight_volume: '', price: '', promo: '', aisle_location: '',
  stock_physical: '0', stock_safety_margin: '0', is_active: true,
};

export function Products() {
  const { user } = useAuth();
  const { merchant, loading } = useMerchant(user?.id);
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [search, setSearch] = useState('');
  const [editing, setEditing] = useState<Product | null>(null);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState<FormState>(EMPTY);
  const [image, setImage] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const load = async (merchantId: string) => {
    const [p, c] = await Promise.all([listProducts(merchantId), listCategories(merchantId)]);
    setProducts(p);
    setCategories(c);
  };

  useEffect(() => {
    if (merchant) void load(merchant.id).catch(() => undefined);
  }, [merchant]);

  const openForm = (product: Product | null) => {
    setEditing(product);
    setForm(
      product
        ? {
            name: product.name,
            brand: product.brand ?? '',
            ean_barcode: product.ean_barcode ?? '',
            category_id: product.category_id ?? '',
            description: product.description ?? '',
            ingredients_allergens: product.ingredients_allergens ?? '',
            unit_type: product.unit_type,
            package_weight_volume: product.package_weight_volume ?? '',
            price: (product.price_cents / 100).toFixed(2),
            promo: product.promo_price_cents ? (product.promo_price_cents / 100).toFixed(2) : '',
            aisle_location: product.aisle_location ?? '',
            stock_physical: String(product.stock_physical),
            stock_safety_margin: String(product.stock_safety_margin),
            is_active: product.is_active,
          }
        : EMPTY,
    );
    setImage(null);
    setError('');
    setOpen(true);
  };

  const set = (key: keyof FormState, value: string | boolean) => setForm((prev) => ({ ...prev, [key]: value }));

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!merchant) return;
    setBusy(true);
    setError('');
    try {
      const input: ProductInput = {
        name: form.name.trim(),
        brand: form.brand.trim() || null,
        ean_barcode: form.ean_barcode.trim() || null,
        category_id: form.category_id || null,
        description: form.description.trim() || null,
        ingredients_allergens: form.ingredients_allergens.trim() || null,
        unit_type: form.unit_type,
        package_weight_volume: form.package_weight_volume.trim() || null,
        price_cents: Math.max(0, Math.round(Number(form.price || 0) * 100)),
        promo_price_cents: form.promo ? Math.max(0, Math.round(Number(form.promo) * 100)) : null,
        image_url: editing?.image_url ?? null,
        aisle_location: form.aisle_location.trim() || null,
        stock_physical: Math.max(0, Number(form.stock_physical || 0)),
        stock_safety_margin: Math.max(0, Number(form.stock_safety_margin || 0)),
        is_active: form.is_active,
      };
      let saved: Product;
      if (editing) {
        saved = await updateProduct(editing.id, input);
      } else {
        saved = await createProduct(merchant.id, input);
      }
      if (image) {
        const uploaded = await uploadWebP(image, merchant.id, 'product', saved.id);
        saved = await updateProduct(saved.id, { image_url: uploaded.publicUrl });
      }
      setOpen(false);
      await load(merchant.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Falha ao salvar produto.');
    } finally {
      setBusy(false);
    }
  };

  const remove = async (product: Product) => {
    if (!merchant || !window.confirm(`Remover "${product.name}"?`)) return;
    await deleteProduct(product.id);
    await load(merchant.id);
  };

  if (loading || !merchant) return <Loading label="Carregando produtos…" />;

  const filtered = products.filter((product) =>
    `${product.name} ${product.brand ?? ''} ${product.ean_barcode ?? ''}`.toLowerCase().includes(search.toLowerCase()),
  );

  return (
    <AppShell merchant={merchant} title="Produtos">
      <div className="mb-5 flex flex-col gap-3 sm:flex-row">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-3 text-gray-400" size={17} />
          <input className="input pl-10" placeholder="Buscar por nome, marca ou EAN" value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        <button type="button" onClick={() => openForm(null)} className="btn-primary"><Plus size={16} /> Novo produto</button>
      </div>

      {filtered.length === 0 ? (
        <EmptyState title="Nenhum produto encontrado" description="Cadastre seu primeiro produto para começar a vender." />
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((product) => (
            <article key={product.id} className="card flex gap-3">
              <div className="h-20 w-20 shrink-0 overflow-hidden rounded-xl bg-gray-100">
                {product.image_url ? (
                  <img src={product.image_url} alt={product.name} loading="lazy" className="h-full w-full object-cover" />
                ) : (
                  <div className="flex h-full items-center justify-center text-2xl font-black text-gray-300">B</div>
                )}
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-bold text-gray-900">{product.name}</p>
                <p className="text-[11px] text-gray-400">{product.brand || product.unit_type} · {product.aisle_location || 'sem corredor'}</p>
                <p className="mt-1 text-sm font-black text-brand-primary">{formatBRL(product.promo_price_cents || product.price_cents)}</p>
                <p className="text-[11px] text-gray-500">Disponível: {product.stock_available}</p>
              </div>
              <div className="flex flex-col justify-between">
                <button type="button" onClick={() => openForm(product)} className="p-1 text-gray-400 hover:text-brand-primary" title="Editar"><Pencil size={16} /></button>
                <button type="button" onClick={() => void remove(product)} className="p-1 text-gray-400 hover:text-red-600" title="Excluir"><Trash2 size={16} /></button>
              </div>
            </article>
          ))}
        </div>
      )}

      <Modal open={open} onClose={() => setOpen(false)} title={editing ? 'Editar produto' : 'Novo produto'} wide>
        <form onSubmit={(event) => void submit(event)} className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block sm:col-span-2"><span className="label">Nome *</span><input className="input" required value={form.name} onChange={(e) => set('name', e.target.value)} /></label>
            <label className="block"><span className="label">Marca</span><input className="input" value={form.brand} onChange={(e) => set('brand', e.target.value)} /></label>
            <label className="block"><span className="label">EAN / código de barras</span><input className="input" value={form.ean_barcode} onChange={(e) => set('ean_barcode', e.target.value)} /></label>
            <label className="block">
              <span className="label">Categoria</span>
              <select className="input" value={form.category_id} onChange={(e) => set('category_id', e.target.value)}>
                <option value="">Sem categoria</option>
                {categories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}
              </select>
            </label>
            <label className="block">
              <span className="label">Unidade</span>
              <select className="input" value={form.unit_type} onChange={(e) => set('unit_type', e.target.value as UnitType)}>
                {UNIT_TYPES.map((unit) => <option key={unit} value={unit}>{unit}</option>)}
              </select>
            </label>
            <label className="block"><span className="label">Peso / medida</span><input className="input" value={form.package_weight_volume} onChange={(e) => set('package_weight_volume', e.target.value)} placeholder="500 g" /></label>
            <label className="block"><span className="label">Corredor / prateleira</span><input className="input" value={form.aisle_location} onChange={(e) => set('aisle_location', e.target.value)} placeholder="A2" /></label>
            <label className="block"><span className="label">Preço (R$)</span><input className="input" required inputMode="decimal" value={form.price} onChange={(e) => set('price', e.target.value)} /></label>
            <label className="block"><span className="label">Preço promocional (R$)</span><input className="input" inputMode="decimal" value={form.promo} onChange={(e) => set('promo', e.target.value)} /></label>
            <label className="block"><span className="label">Estoque físico</span><input className="input" type="number" value={form.stock_physical} onChange={(e) => set('stock_physical', e.target.value)} /></label>
            <label className="block"><span className="label">Margem de segurança</span><input className="input" type="number" value={form.stock_safety_margin} onChange={(e) => set('stock_safety_margin', e.target.value)} /></label>
            <label className="block sm:col-span-2"><span className="label">Descrição</span><textarea className="input" rows={2} value={form.description} onChange={(e) => set('description', e.target.value)} /></label>
            <label className="block sm:col-span-2"><span className="label">Ingredientes / alérgenos</span><textarea className="input" rows={2} value={form.ingredients_allergens} onChange={(e) => set('ingredients_allergens', e.target.value)} /></label>
            <label className="block sm:col-span-2"><span className="label">Foto (comprimida para WebP 600×600)</span><input className="input" type="file" accept="image/*" onChange={(e) => setImage(e.target.files?.[0] ?? null)} /></label>
            <label className="flex items-center gap-2 sm:col-span-2 text-sm text-gray-700">
              <input type="checkbox" checked={form.is_active} onChange={(e) => set('is_active', e.target.checked)} />
              Produto ativo na vitrine
            </label>
          </div>
          {error && <p className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</p>}
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setOpen(false)} className="btn-ghost">Cancelar</button>
            <button type="submit" disabled={busy} className="btn-primary">{busy ? 'Salvando…' : 'Salvar produto'}</button>
          </div>
        </form>
      </Modal>
    </AppShell>
  );
}
