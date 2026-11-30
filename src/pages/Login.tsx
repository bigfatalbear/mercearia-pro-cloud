/** BEARTEC COMERCIO PRO CLOUD · login do lojista · 2dfce9de-de4b-57ae-a291-a170c20195cd */
import { useState, type FormEvent } from 'react';
import { ArrowLeft } from 'lucide-react';
import { Link, navigate } from '@/core/router';
import { supabase } from '@/core/supabase';

export function Login() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      const { error: signInError } = await supabase.auth.signInWithPassword({ email, password });
      if (signInError) throw signInError;
      navigate('/painel');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Falha no login.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-gray-50 px-4">
      <div className="w-full max-w-sm">
        <Link to="/" className="mb-6 inline-flex items-center gap-1 text-sm text-gray-500"><ArrowLeft size={16} /> Voltar</Link>
        <div className="card">
          <h1 className="text-2xl font-black text-gray-900">Entrar na minha loja</h1>
          <p className="mt-1 text-sm text-gray-500">Acesse o painel do seu estabelecimento.</p>
          <form onSubmit={(event) => void submit(event)} className="mt-6 space-y-4">
            <label className="block"><span className="label">E-mail</span><input className="input" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} /></label>
            <label className="block"><span className="label">Senha</span><input className="input" type="password" required value={password} onChange={(e) => setPassword(e.target.value)} /></label>
            {error && <p className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</p>}
            <button type="submit" disabled={busy} className="btn-primary w-full">{busy ? 'Entrando…' : 'Entrar'}</button>
          </form>
          <p className="mt-4 text-center text-xs text-gray-500">
            Ainda não tem loja? <Link to="/cadastro" className="font-bold text-brand-primary">Cadastre-se grátis</Link>
          </p>
        </div>
      </div>
    </div>
  );
}
