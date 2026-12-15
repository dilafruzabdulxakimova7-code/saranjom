'use client';
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '@/features/auth/auth-provider';
import { supabase } from '@/lib/supabase';

/** Read straight from Supabase (own rows via RLS), so polling does not keep the API awake. */
function useUnreadTypes<T>(select: (types: string[]) => T) {
  const { userId } = useAuth();
  return useQuery({
    queryKey: ['unread', userId],
    enabled: !!userId,
    refetchInterval: 30_000,
    queryFn: async () => {
      const { data } = await supabase.from('notifications').select('type').is('read_at', null).limit(100);
      return (data ?? []).map((row) => String(row.type));
    },
    select,
  });
}

export const useUnread = () => useUnreadTypes((types) => types.length);
export const useUnreadMessages = () => useUnreadTypes((types) => types.filter((type) => type === 'message').length).data ?? 0;
