/** BEARTEC COMERCIO PRO CLOUD · landing · 2dfce9de-de4b-57ae-a291-a170c20195cd */
import { ArrowRight, Boxes, MapPin, MessageCircle, ShieldCheck, Smartphone, Store, Zap } from 'lucide-react';
import { Link } from '@/core/router';
import { SupportButton } from '@/components/SupportButton';
import {
  LEGACY_STATEMENT,
  SUPPORT_NAME,
  SUPPORT_WHATSAPP,
  SYSTEM_NAME,
} from '@/core/config';
import { whatsappLink } from '@/core/utils';
import { useIsPlatformAdmin } from '@/core/hooks';

const FEATURES = [
  { icon: Store, title: 'Vitrine digital', text: 'Catálogo de produtos ou serviços, busca, ofertas e pedido pelo celular.' },
  { icon: Zap, title: 'Estoque realtime', text: 'Ajustes no corredor da loja refletidos na hora na vitrine.' },
  { icon: Boxes, title: 'Separação inteligente', text: 'Pedidos organizados por corredor, com foto e observações.' },
  { icon: Smartphone, title: 'PWA + Desktop', text: 'Instale no celular ou no Windows. Funciona offline.' },
  { icon: MapPin, title: 'Seu bairro', text: 'Entrega local ou retirada, com taxa e pedido mínimo.' },
];

export function Landing() {
  const isAdmin = useIsPlatformAdmin();

  return (
    <div className="min-h-screen bg-gradient-to-b from-emerald-50 to-white">
      <header className="mx-auto flex max-w-6xl items-center justify-between px-5 py-5">
        <div className="flex items-center gap-2">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-primary text-lg font-black text-white">B</span>
          <span className="font-black text-gray-900">{SYSTEM_NAME}</span>
        </div>
        <nav className="flex items-center gap-2">
          <Link to="/loja/demo" className="btn-ghost !py-2 text-xs">Ver vitrine</Link>
          {isAdmin && <Link to="/admin" className="btn-ghost !py-2 text-xs"><ShieldCheck size={14} /> Admin</Link>}
          <Link to="/cadastro" className="btn-primary !py-2 text-xs">Começar grátis</Link>
        </nav>
      </header>

      <main className="mx-auto max-w-6xl px-5 pb-20 pt-10">
        <section className="mx-auto max-w-3xl text-center">
          <span className="inline-flex items-center gap-2 rounded-full bg-white px-4 py-1.5 text-xs font-bold text-brand-primary shadow-sm">
            <Zap size={13} /> 20 dias grátis · sem cartão para testar
          </span>
          <h1 className="mt-6 text-4xl font-black leading-[1.1] tracking-tight text-gray-900 sm:text-6xl">
            Seu comércio,
            <span className="block text-brand-primary">vendendo online hoje.</span>
          </h1>
          <p className="mx-auto mt-5 max-w-2xl text-base leading-relaxed text-gray-600 sm:text-lg">
            Vitrine digital, estoque em tempo real e pagamento direto na sua conta InfinitePay.
            Feito para qualquer comércio: lojas, mercearias, moda, saúde, serviços, educação e muito mais.
          </p>
          <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
            <Link to="/cadastro" className="btn-primary !px-6 !py-3.5 text-sm">
              Criar minha loja <ArrowRight size={17} />
            </Link>
            <Link to="/loja/demo" className="btn-ghost !px-6 !py-3.5 text-sm">
              Explorar uma vitrine
            </Link>
            {isAdmin && (
              <Link to="/admin" className="btn-ghost !px-6 !py-3.5 text-sm">
                <ShieldCheck size={16} /> Área do administrador
              </Link>
            )}
          </div>
        </section>

        <section className="mt-12 rounded-3xl border-2 border-amber-300 bg-gradient-to-r from-amber-50 via-white to-emerald-50 px-6 py-8 text-center shadow-card">
          <p className="text-[11px] font-bold uppercase tracking-[0.25em] text-amber-600">Legado & Princípio</p>
          <h2 className="mx-auto mt-3 max-w-4xl text-lg font-black uppercase leading-relaxed tracking-wide text-gray-900 sm:text-2xl">
            {LEGACY_STATEMENT}
          </h2>
          <p className="mt-4 text-xs font-semibold text-gray-500">— Fabio Silva dos Anjos</p>
        </section>

        <section className="mt-16 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map(({ icon: Icon, title, text }) => (
            <div key={title} className="card">
              <span className="mb-3 inline-flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-brand-primary">
                <Icon size={20} />
              </span>
              <h2 className="font-bold text-gray-900">{title}</h2>
              <p className="mt-1 text-sm text-gray-500">{text}</p>
            </div>
          ))}
        </section>

        <section className="mt-14 rounded-3xl bg-emerald-600 p-8 text-center text-white">
          <h2 className="text-2xl font-black">Precisa de ajuda?</h2>
          <p className="mt-2 text-sm text-emerald-50">Suporte técnico: <b>{SUPPORT_NAME}</b></p>
          <a
            href={whatsappLink(SUPPORT_WHATSAPP, `Olá! Preciso de suporte técnico no ${SYSTEM_NAME}.`)}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-5 inline-flex items-center gap-2 rounded-xl bg-white px-5 py-3 text-sm font-bold text-emerald-700 transition hover:scale-105"
          >
            <MessageCircle size={17} /> Falar com suporte no WhatsApp
          </a>
          <p className="mt-3 text-xs text-emerald-50">WhatsApp: {SUPPORT_WHATSAPP}</p>
        </section>
      </main>

      <footer className="border-t border-gray-100 py-8 text-center text-xs text-gray-400">
        {SYSTEM_NAME} · Suporte técnico: {SUPPORT_NAME} · WhatsApp {SUPPORT_WHATSAPP}
        <div className="mt-3">
          <SupportButton inline />
        </div>
      </footer>
    </div>
  );
}
