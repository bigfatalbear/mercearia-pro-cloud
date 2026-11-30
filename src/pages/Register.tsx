/** BEARTEC COMERCIO PRO CLOUD · autocadastro do comerciante · 2dfce9de-de4b-57ae-a291-a170c20195cd */
import { useState, type FormEvent } from 'react';
import { ArrowLeft } from 'lucide-react';
import { Link, navigate } from '@/core/router';
import { supabase } from '@/core/supabase';
import { slugify } from '@/core/utils';
import { SYSTEM_NAME } from '@/core/config';

interface Form {
  email: string;
  password: string;
  storeName: string;
  whatsapp: string;
  slug: string;
  infiniteTag: string;
}

const INITIAL: Form = { email: '', password: '', storeName: '', whatsapp: '', slug: '', infiniteTag: '' };

export function Register() {
  const [form, setForm] = useState<Form>(INITIAL);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [confirmation, setConfirmation] = useState(false);

  const set = (key: keyof Form, value: string) => setForm((prev) => ({ ...prev, [key]: value }));

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setError('');
    if (form.password.length < 6) {
      setError('A senha precisa ter pelo menos 6 caracteres.');
      return;
    }
    setBusy(true);
    try {
      const { data, error: signUpError } = await supabase.auth.signUp({
        email: form.email.trim(),
        password: form.password,
        options: {
          data: {
            store_name: form.storeName.trim(),
            whatsapp: form.whatsapp.trim(),
            slug: slugify(form.slug || form.storeName),
            infinite_tag: form.infiniteTag.trim(),
          },
        },
      });
      if (signUpError) throw signUpError;
      if (data.session) navigate('/onboarding');
      else setConfirmation(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não foi possível criar a conta.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-gray-50 px-4 py-10">
      <div className="mx-auto max-w-md">
        <Link to="/" className="mb-6 inline-flex items-center gap-1 text-sm text-gray-500 hover:text-gray-800">
          <ArrowLeft size={16} /> Voltar
        </Link>
        <div className="card">
          <h1 className="text-2xl font-black text-gray-900">Crie sua loja</h1>
          <p className="mt-1 text-sm text-gray-500">20 dias grátis. Personalize tudo em seguida.</p>

          {confirmation ? (
            <div className="mt-6 rounded-xl bg-emerald-50 p-4 text-sm text-emerald-800">
              Conta criada! Confirme seu e-mail para continuar. Depois acesse <b>{SYSTEM_NAME}</b> e faça login.
            </div>
          ) : (
            <form onSubmit={(event) => void submit(event)} className="mt-6 space-y-4">
              <div>
                <label className="label" htmlFor="storeName">Nome do estabelecimento</label>
                <input id="storeName" className="input" required value={form.storeName} onChange={(e) => set('storeName', e.target.value)} placeholder="Mercado do Bairro" />
              </div>
              <div>
                <label className="label" htmlFor="whatsapp">WhatsApp de atendimento</label>
                <input id="whatsapp" className="input" required value={form.whatsapp} onChange={(e) => set('whatsapp', e.target.value)} placeholder="11999999999" />
              </div>
              <div>
                <label className="label" htmlFor="slug">Endereço da loja</label>
                <div className="flex items-center gap-2">
                  <span className="text-xs text-gray-400">#/loja/</span>
                  <input id="slug" className="input" required value={form.slug} onChange={(e) => set('slug', slugify(e.target.value))} placeholder="mercado-do-bairro" />
                </div>
              </div>
              <div>
                <label className="label" htmlFor="infiniteTag">Sua InfiniteTag (recebimento das vendas)</label>
                <input id="infiniteTag" className="input" required value={form.infiniteTag} onChange={(e) => set('infiniteTag', e.target.value)} placeholder="$seu_perfil" />
                <p className="mt-1 text-[11px] text-gray-400">O dinheiro das vendas cai direto na sua conta InfinitePay. Você pode alterar isso depois em Configurações.</p>
              </div>
              <div>
                <label className="label" htmlFor="email">E-mail</label>
                <input id="email" className="input" type="email" required value={form.email} onChange={(e) => set('email', e.target.value)} placeholder="voce@email.com" />
              </div>
              <div>
                <label className="label" htmlFor="password">Senha</label>
                <input id="password" className="input" type="password" required minLength={6} value={form.password} onChange={(e) => set('password', e.target.value)} placeholder="mínimo 6 caracteres" />
              </div>
              {error && <p className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</p>}
              <button type="submit" disabled={busy} className="btn-primary w-full">
                {busy ? 'Criando…' : 'Criar conta e personalizar'}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
