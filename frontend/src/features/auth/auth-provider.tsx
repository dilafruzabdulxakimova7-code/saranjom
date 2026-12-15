'use client';
import type { Session } from '@supabase/supabase-js';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import type { Locale, Role } from '@saranjom/shared';
import { createContext, type ReactNode, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { leavesAccount } from './switched-account';

export interface Me {
  id: string;
  full_name: string;
  phone: string | null;
  role: Role;
  locale: Locale;
  is_blocked: boolean;
}

interface Auth {
  status: 'loading' | 'guest' | 'user';
  userId: string | null;
  email: string;
  profile: Me | null;
  refreshProfile: () => Promise<unknown>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<Auth | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const [session, setSession] = useState<Session | null | undefined>(undefined);
  const userId = session?.user.id ?? null;

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSession(data.session));
    let previous: string | null = null;
    const { data } = supabase.auth.onAuthStateChange((event, next) => {
      setSession(next);
      // Nothing from one account may stay on screen for the next one.
      if (leavesAccount(event, previous, next?.user.id ?? null)) queryClient.clear();
      previous = next?.user.id ?? null;
    });
    return () => data.subscription.unsubscribe();
  }, [queryClient]);

  const profile = useQuery({
    queryKey: ['me', userId],
    enabled: !!userId,
    queryFn: async () => {
      // Read directly from Supabase (own row only, via RLS), so the header does not wait for the API.
      const { data, error } = await supabase.from('profiles').select('id, full_name, phone, role, locale, is_blocked').eq('id', userId!).single();
      if (error) throw { code: 'network' };
      return data as Me;
    },
  });

  const signOut = useCallback(async () => {
    await supabase.auth.signOut();
  }, []);

  const value = useMemo<Auth>(
    () => ({
      status: session === undefined ? 'loading' : session ? 'user' : 'guest',
      userId,
      email: session?.user.email ?? '',
      profile: profile.data ?? null,
      refreshProfile: () => profile.refetch(),
      signOut,
    }),
    [session, userId, profile, signOut],
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): Auth {
  const value = useContext(AuthContext);
  if (!value) throw new Error('AuthProvider is missing');
  return value;
}
