'use client';
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '@/features/auth/auth-provider';
import { supabase } from '@/lib/supabase';

/** Counted straight from Supabase (own rows via RLS), so polling does not keep the API awake. */
export function useUnread() {
  const { userId } = useAuth();
  return useQuery({
    queryKey: ['unread', userId],
    enabled: !!userId,
    refetchInterval: 30_000,
    queryFn: async () => {
      const { count } = await supabase.from('notifications').select('id', { count: 'exact', head: true }).is('read_at', null);
      return count ?? 0;
    },
  });
}
