/** BEARTEC COMERCIO PRO CLOUD · botão de apoio (QR PIX gerado localmente) · 2dfce9de-de4b-57ae-a291-a170c20195cd */
import { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { Check, Copy, Heart, X } from 'lucide-react';
import { PIX_COPIA_COLA, SUPPORT_BUTTON_LABEL } from '@/core/config';

interface Props {
  inline?: boolean;
}

export function SupportButton({ inline = false }: Props) {
  const [open, setOpen] = useState(false);
  const [qr, setQr] = useState<string>('');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let active = true;
    void QRCode.toDataURL(PIX_COPIA_COLA, {
      errorCorrectionLevel: 'M',
      margin: 1,
      width: 280,
      color: { dark: '#111827', light: '#ffffff' },
    }).then((url) => {
      if (active) setQr(url);
    });
    return () => {
      active = false;
    };
  }, []);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(PIX_COPIA_COLA);
    } catch {
      const area = document.createElement('textarea');
      area.value = PIX_COPIA_COLA;
      document.body.appendChild(area);
      area.select();
      document.execCommand('copy');
      area.remove();
    }
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2500);
  };

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={
          inline
            ? 'inline-flex items-center gap-2 rounded-xl bg-brand-accent px-4 py-2 text-xs font-bold text-white transition hover:opacity-90'
            : 'fixed bottom-4 right-4 z-40 flex items-center gap-2 rounded-full bg-brand-accent px-4 py-3 text-xs font-bold text-white shadow-lg transition hover:scale-105'
        }
        aria-label={SUPPORT_BUTTON_LABEL}
      >
        <Heart size={16} fill="currentColor" />
        {SUPPORT_BUTTON_LABEL}
      </button>

      {open && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          onClick={() => setOpen(false)}
          role="presentation"
        >
          <div
            className="w-full max-w-sm rounded-3xl bg-white p-6 text-center shadow-2xl"
            onClick={(event) => event.stopPropagation()}
            role="dialog"
            aria-modal="true"
          >
            <div className="mb-2 flex items-center justify-between">
              <h2 className="text-lg font-bold text-gray-900">Apoie o desenvolvimento</h2>
              <button type="button" onClick={() => setOpen(false)} className="rounded-full p-1 text-gray-400 hover:bg-gray-100">
                <X size={20} />
              </button>
            </div>
            <p className="mb-4 text-sm text-gray-500">Pix copia e cola · QR Code gerado localmente</p>
            <div className="mx-auto mb-4 flex h-64 w-64 items-center justify-center rounded-2xl border border-gray-100 bg-white">
              {qr ? <img src={qr} alt="QR Code PIX" className="h-56 w-56" /> : <span className="text-sm text-gray-400">Gerando…</span>}
            </div>
            <button type="button" onClick={() => void copy()} className="btn-primary w-full">
              {copied ? <Check size={16} /> : <Copy size={16} />}
              {copied ? 'Código copiado!' : 'Copiar Código PIX'}
            </button>
            <p className="mt-4 break-all rounded-xl bg-gray-50 p-2 text-[10px] leading-relaxed text-gray-400">
              {PIX_COPIA_COLA}
            </p>
          </div>
        </div>
      )}
    </>
  );
}
