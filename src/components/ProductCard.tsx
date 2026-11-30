/** BEARTEC COMERCIO PRO CLOUD · card de produto da vitrine · 2dfce9de-de4b-57ae-a291-a170c20195cd */
import { Plus, Tag } from 'lucide-react';
import type { Product } from '@/core/types';
import { formatBRL } from '@/core/utils';
import { Monogram } from './ui';

interface Props {
  product: Product;
  inCart: number;
  onAdd: () => void;
  onOpen: () => void;
}

export function ProductCard({ product, inCart, onAdd, onOpen }: Props) {
  const available = product.stock_available;
  const blocked = available <= 0 || inCart >= available;
  const price = product.promo_price_cents && product.promo_price_cents > 0 ? product.promo_price_cents : product.price_cents;
  const lastUnit = available === 1;

  return (
    <article className="card flex flex-col gap-3 overflow-hidden p-3">
      <button type="button" onClick={onOpen} className="relative block aspect-square w-full overflow-hidden rounded-xl bg-gray-50">
        {product.image_url ? (
          <img
            src={product.image_url}
            alt={product.name}
            loading="lazy"
            className="h-full w-full object-cover transition hover:scale-105"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center">
            <Monogram name={product.name} size={64} />
          </div>
        )}
        {product.promo_price_cents && product.promo_price_cents > 0 && (
          <span className="absolute left-2 top-2 flex items-center gap-1 rounded-lg bg-brand-accent px-2 py-1 text-[10px] font-bold text-white">
            <Tag size={11} /> OFERTA
          </span>
        )}
        {lastUnit && (
          <span className="absolute bottom-2 left-2 rounded-lg bg-red-600 px-2 py-1 text-[10px] font-bold text-white">
            Última unidade
          </span>
        )}
      </button>

      <div className="flex min-h-[76px] flex-col">
        <button type="button" onClick={onOpen} className="text-left">
          <h3 className="line-clamp-2 text-sm font-bold leading-snug text-gray-900">{product.name}</h3>
          {product.package_weight_volume && (
            <p className="mt-0.5 text-[11px] text-gray-400">{product.package_weight_volume}</p>
          )}
        </button>
        <div className="mt-auto pt-2">
          {product.promo_price_cents && product.promo_price_cents > 0 ? (
            <div className="flex items-baseline gap-2">
              <span className="text-base font-black text-brand-primary">{formatBRL(price)}</span>
              <span className="text-xs text-gray-400 line-through">{formatBRL(product.price_cents)}</span>
            </div>
          ) : (
            <span className="text-base font-black text-brand-primary">{formatBRL(price)}</span>
          )}
        </div>
      </div>

      <button type="button" onClick={onAdd} disabled={blocked} className="btn-primary w-full !py-2 text-xs">
        <Plus size={15} />
        {available <= 0 ? 'Esgotado' : inCart >= available ? 'Limite atingido' : 'Adicionar'}
      </button>
    </article>
  );
}
