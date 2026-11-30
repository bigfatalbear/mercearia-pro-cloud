/** BEARTEC COMERCIO PRO CLOUD · compartilhamento da vitrine (link, WhatsApp e QR) · 2dfce9de-de4b-57ae-a291-a170c20195cd */
import { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { Check, Copy, Download, MessageCircle } from 'lucide-react';
import { Modal } from '@/components/ui';
import { buildShareMessage, storefrontUrl, whatsappShareUrl } from '@/core/links';
import type { Merchant } from '@/core/types';
import { slugify } from '@/core/utils';

interface Props {
  merchant: Merchant;
  open: boolean;
  onClose: () => void;
}

export function ShareStoreModal({ merchant, open, onClose }: Props) {
  const [qr, setQr] = useState('');
  const [copied, setCopied] = useState(false);
  const url = storefrontUrl(slugify(merchant.slug), merchant.storefront_base_url);
  const message = buildShareMessage(merchant.share_message, merchant.brand_name || merchant.store_name, url);

  useEffect(() => {
    if (!open) return;
    let active = true;
    void QRCode.toDataURL(url, {
      errorCorrectionLevel: 'M',
      margin: 1,
      width: 300,
      color: { dark: '#111827', light: '#ffffff' },
    }).then((data) => {
      if (active) setQr(data);
    });
    return () => {
      active = false;
    };
  }, [open, url]);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
    } catch {
      const area = document.createElement('textarea');
      area.value = url;
      document.body.appendChild(area);
      area.select();
      document.execCommand('copy');
      area.remove();
    }
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2200);
  };

  return (
    <Modal open={open} onClose={onClose} title="Compartilhe sua vitrine">
      <p className="text-xs text-gray-500">Envie este link para seus clientes. Cada loja tem seu próprio endereço.</p>
      <div className="mt-3 flex items-center gap-2">
        <input readOnly value={url} className="input text-[11px]" />
        <button type="button" onClick={() => void copy()} className="btn-ghost !px-3" title="Copiar link">
          {copied ? <Check size={16} /> : <Copy size={16} />}
        </button>
      </div>

      <div className="mt-4 flex flex-col items-center">
        <div className="flex h-48 w-48 items-center justify-center rounded-2xl border border-gray-100 bg-white">
          {qr ? <img src={qr} alt="QR Code da vitrine" className="h-44 w-44" /> : <span className="text-xs text-gray-400">Gerando QR…</span>}
        </div>
        {qr && (
          <a href={qr} download={`vitrine-${merchant.slug}.png`} className="btn-ghost mt-2 !py-2 text-xs">
            <Download size={14} /> Baixar QR Code
          </a>
        )}
      </div>

      <div className="mt-4 grid gap-2">
        <button type="button" onClick={() => window.open(whatsappShareUrl(message), '_blank', 'noopener,noreferrer')} className="btn-primary w-full">
          <MessageCircle size={16} /> Compartilhar no WhatsApp
        </button>
        <p className="text-center text-[10px] text-gray-400">A mensagem usa o texto personalizado configurado em Configurações.</p>
      </div>
    </Modal>
  );
}
