import { useEffect, useState } from 'react';
import { createMockProvider } from './mock';
import { createSupabaseProvider } from './supabase';
import type {
  Auth,
  Data,
  ProviderBundle,
  ProviderMode,
  Session,
  UseSessionResult,
} from './types';

export * from './types';

function readEnv(key: 'VITE_SUPABASE_URL' | 'VITE_SUPABASE_ANON_KEY'): string {
  const value = import.meta.env[key];
  return typeof value === 'string' ? value.trim() : '';
}

const supabaseUrl = readEnv('VITE_SUPABASE_URL');
const supabaseAnonKey = readEnv('VITE_SUPABASE_ANON_KEY');

export const isSupabaseConfigured = Boolean(supabaseUrl && supabaseAnonKey);

const provider: ProviderBundle = isSupabaseConfigured
  ? createSupabaseProvider(supabaseUrl, supabaseAnonKey)
  : createMockProvider();

export const providerMode: ProviderMode = provider.mode;
export const auth: Auth = provider.auth;
export const data: Data = provider.data;

export function useSession(): UseSessionResult {
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;

    auth
      .session()
      .then((initial) => {
        if (!active) return;
        setSession(initial);
        setLoading(false);
      })
      .catch(() => {
        if (!active) return;
        setSession(null);
        setLoading(false);
      });

    const unsubscribe = auth.onChange((next) => {
      if (!active) return;
      setSession(next);
      setLoading(false);
    });

    return () => {
      active = false;
      unsubscribe();
    };
  }, []);

  return {
    session,
    user: session?.user ?? null,
    loading,
  };
}
