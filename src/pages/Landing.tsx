/** Mercearia Pro Cloud · landing · 2dfce9de-de4b-57ae-a291-a170c20195cd */
import { ArrowRight, Boxes, MapPin, Smartphone, Store, Zap } from 'lucide-react';
import { Link } from '@/core/router';
import { SupportButton } from '@/components/SupportButton';
import { SYSTEM_NAME } from '@/core/config';

const FEATURES = [
  { icon: Store, title: 'Vitrine digital', text: 'Catálogo de produtos ou serviços, busca, ofertas e pedido pelo celular.' },
  { icon: Zap, title: 'Estoque realtime', text: 'Ajustes no corredor da loja refletidos na hora na vitrine.' },
  { icon: Boxes, title: 'Separação inteligente', text: 'Pedidos organizados por corredor, com foto e observações.' },
  { icon: Smartphone, title: 'PWA + Desktop', text: 'Instale no celular ou no Windows. Funciona offline.' },
  { icon: MapPin, title: 'Seu bairro', text: 'Entrega local ou retirada, com taxa e pedido mínimo.' },
];

export function Landing() {
  return (
    <div className="min-h-screen bg-gradient-to-b from-emerald-50 to-white">
      <header className="mx-auto flex max-w-6xl items-center justify-between px-5 py-5">
        <div className="flex items-center gap-2">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-primary text-lg font-black text-white">M</span>
          <span className="font-black text-gray-900">{SYSTEM_NAME}</span>
        </div>
        <nav className="flex items-center gap-2">
          <Link to="/loja/demo" className="btn-ghost !py-2 text-xs">Ver vitrine</Link>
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
          </div>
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

        <section className="mt-14 rounded-3xl bg-gray-900 p-8 text-center text-white">
          <h2 className="text-2xl font-black">Infraestrutura de custo zero</h2>
          <p className="mx-auto mt-2 max-w-2xl text-sm text-gray-300">
            Supabase, Cloudflare R2, GitHub Pages e Checkout Integrado InfinitePay.
            Seus dados relacionais ficam no PostgreSQL (schema <code>public</code> com RLS), as imagens WebP no bucket R2 e o cache offline no IndexedDB <code>mercearia_pro_cloud_db</code>.
          </p>
        </section>
      </main>

      <footer className="border-t border-gray-100 py-8 text-center text-xs text-gray-400">
        {SYSTEM_NAME} · UUID 2dfce9de-de4b-57ae-a291-a170c20195cd
        <div className="mt-3">
          <SupportButton inline />
        </div>
      </footer>
    </div>
  );
}
