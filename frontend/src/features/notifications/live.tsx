'use client';
import { useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';
import { useAuth } from '@/features/auth/auth-provider';
import { supabase } from '@/lib/supabase';

/**
 * Re-reads what is on screen as soon as a notification arrives for the signed-in user. Row level security
 * lets the database send a person only their own rows. Polling stays in place for lost connections.
 */
export function LiveUpdates() {
  const { userId } = useAuth();
  const queryClient = useQueryClient();

  useEffect(() => {
    if (!userId) return;
    const channel = supabase
      // A fresh name each time: a channel that is still closing cannot be subscribed again.
      .channel(`notifications:${userId}:${Date.now()}`)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'notifications', filter: `user_id=eq.${userId}` }, () => {
        void queryClient.invalidateQueries();
      })
      .subscribe();
    return () => void supabase.removeChannel(channel);
  }, [userId, queryClient]);

  return null;
}
