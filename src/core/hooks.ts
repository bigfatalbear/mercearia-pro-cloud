/** BEARTEC COMERCIO PRO CLOUD · hooks de sessão e perfil · 2dfce9de-de4b-57ae-a291-a170c20195cd */
import { useCallback, useEffect, useState } from 'react';
import type { Session, User } from '@supabase/supabase-js';
import { getMerchant, isPlatformAdmin } from './api';
import { supabase } from './supabase';
import type { Merchant } from './types';

export interface AuthState {
  session: Session | null;
  user: User | null;
  loading: boolean;
  signOut: () => Promise<void>;
}

export function useAuth(): AuthState {
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    void supabase.auth
      .getSession()
      .then(({ data }) => {
        if (active) {
          setSession(data.session);
          setLoading(false);
        }
      })
      .catch(() => {
        // Supabase pausado/sem configuração: não travar a tela em "loading".
        if (active) setLoading(false);
      });
    const { data: listener } = supabase.auth.onAuthStateChange((_event, next) => {
      setSession(next);
      setLoading(false);
    });
    return () => {
      active = false;
      listener.subscription.unsubscribe();
    };
  }, []);

  const signOut = useCallback(async () => {
    await supabase.auth.signOut();
  }, []);

  return { session, user: session?.user ?? null, loading, signOut };
}

/** Verdadeiro apenas para a conta do dono da plataforma. */
export function useIsPlatformAdmin(): boolean {
  const { user } = useAuth();
  const [admin, setAdmin] = useState(false);

  useEffect(() => {
    let active = true;
    if (!user) {
      setAdmin(false);
      return () => {
        active = false;
      };
    }
    void isPlatformAdmin(user.id)
      .then((ok) => {
        if (active) setAdmin(ok);
      })
      .catch(() => {
        if (active) setAdmin(false);
      });
    return () => {
      active = false;
    };
  }, [user]);

  return admin;
}

export interface MerchantState {
  merchant: Merchant | null;
  loading: boolean;
  refresh: () => Promise<void>;
}

export function useMerchant(userId: string | undefined): MerchantState {
  const [merchant, setMerchant] = useState<Merchant | null>(null);
  const [loading, setLoading] = useState(Boolean(userId));

  const refresh = useCallback(async () => {
    if (!userId) {
      setMerchant(null);
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      setMerchant(await getMerchant(userId));
    } catch {
      setMerchant(null);
    } finally {
      setLoading(false);
    }
  }, [userId]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  return { merchant, loading, refresh };
}
