/** BEARTEC COMERCIO PRO CLOUD · componentes de UI compartilhados · 2dfce9de-de4b-57ae-a291-a170c20195cd */
import type { ReactNode } from 'react';
import { Loader2, X } from 'lucide-react';
import { readableText } from '@/core/theme';

export function Loading({ label = 'Carregando…' }: { label?: string }) {
  return (
    <div className="flex min-h-[40vh] flex-col items-center justify-center gap-3 text-sm text-gray-500">
      <Loader2 className="animate-spin text-brand-primary" size={28} />
      {label}
    </div>
  );
}

export function Monogram({ name, size = 40 }: { name: string; size?: number }) {
  const initials = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => word[0]?.toUpperCase() ?? '')
    .join('');
  return (
    <div
      className="flex shrink-0 items-center justify-center rounded-2xl font-black"
      style={{
        width: size,
        height: size,
        background: 'var(--brand-primary)',
        color: readableText(getComputedStyle(document.documentElement).getPropertyValue('--brand-primary').trim() || '#16a34a'),
        fontSize: size * 0.38,
      }}
    >
      {initials || 'BT'}
    </div>
  );
}

interface ModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  wide?: boolean;
}

export function Modal({ open, onClose, title, children, wide = false }: ModalProps) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-0 sm:items-center sm:p-4" onClick={onClose} role="presentation">
      <div
        className={`max-h-[92vh] w-full overflow-y-auto rounded-t-3xl bg-white p-5 shadow-2xl sm:rounded-3xl ${wide ? 'sm:max-w-2xl' : 'sm:max-w-md'}`}
        onClick={(event) => event.stopPropagation()}
        role="dialog"
        aria-modal="true"
      >
        <div className="mb-4 flex items-center justify-between gap-4">
          <h2 className="text-lg font-bold text-gray-900">{title}</h2>
          <button type="button" onClick={onClose} className="rounded-full p-1 text-gray-400 hover:bg-gray-100" aria-label="Fechar">
            <X size={20} />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function EmptyState({ title, description }: { title: string; description?: string }) {
  return (
    <div className="rounded-2xl border border-dashed border-gray-200 bg-white/60 p-10 text-center">
      <p className="font-semibold text-gray-700">{title}</p>
      {description && <p className="mt-1 text-sm text-gray-500">{description}</p>}
    </div>
  );
}
