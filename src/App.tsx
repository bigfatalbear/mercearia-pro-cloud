/** BEARTEC COMERCIO PRO CLOUD · roteamento principal · 2dfce9de-de4b-57ae-a291-a170c20195cd */
import { useEffect, type ReactElement } from 'react';
import { SupportButton } from '@/components/SupportButton';
import { Loading } from '@/components/ui';
import { useAuth } from '@/core/hooks';
import { useRoute } from '@/core/router';
import { Admin } from '@/pages/Admin';
import { Dashboard } from '@/pages/Dashboard';
import { Kds } from '@/pages/Kds';
import { Landing } from '@/pages/Landing';
import { Login } from '@/pages/Login';
import { Onboarding } from '@/pages/Onboarding';
import { OrderStatus } from '@/pages/OrderStatus';
import { Products } from '@/pages/Products';
import { Register } from '@/pages/Register';
import { Renew } from '@/pages/Renew';
import { Settings } from '@/pages/Settings';
import { Stock } from '@/pages/Stock';
import { Store } from '@/pages/Store';

const PROTECTED: Record<string, () => ReactElement> = {
  '/painel': Dashboard,
  '/produtos': Products,
  '/estoque': Stock,
  '/pedidos': Kds,
  '/configuracoes': Settings,
  '/renovar': Renew,
  '/admin': Admin,
  '/onboarding': Onboarding,
};

export default function App() {
  const route = useRoute();
  const { user, loading } = useAuth();

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' });
  }, [route.hash]);

  let page: ReactElement;

  if (route.segments[0] === 'loja' && route.segments[1]) {
    page = <Store slug={route.segments[1]} />;
  } else if (route.segments[0] === 'pedido' && route.segments[1]) {
    page = <OrderStatus nsu={route.segments[1]} />;
  } else if (route.path === '/cadastro') {
    page = <Register />;
  } else if (route.path === '/entrar') {
    page = <Login />;
  } else if (PROTECTED[route.path]) {
    const Page = PROTECTED[route.path];
    if (loading) page = <Loading />;
    else if (!user) page = <Login />;
    else page = <Page />;
  } else {
    page = <Landing />;
  }

  return (
    <>
      {page}
      <SupportButton />
    </>
  );
}
