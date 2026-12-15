'use client';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { useToast } from '@/components/ui/toast';
import { useAuth } from '@/features/auth/auth-provider';
import { api } from '@/lib/api';
import { useErrorText } from '@/lib/errors';

/** The signed-in user's favourite services, by slug. */
export function useFavorites() {
  const { userId } = useAuth();
  const t = useTranslations('cust');
  const toast = useToast();
  const errorText = useErrorText();
  const queryClient = useQueryClient();
  const key = ['favorites', userId];
  const query = useQuery({ queryKey: key, enabled: !!userId, queryFn: () => api<string[]>('/favorites') });
  const toggle = useMutation({
    mutationFn: ({ slug, on }: { slug: string; on: boolean }) => api(`/favorites/${slug}`, { method: on ? 'PUT' : 'DELETE' }),
    onMutate: ({ slug, on }) => {
      const before = queryClient.getQueryData<string[]>(key);
      queryClient.setQueryData<string[]>(key, (all = []) => (on ? [slug, ...all.filter((s) => s !== slug)] : all.filter((s) => s !== slug)));
      return before;
    },
    onSuccess: (_, { on }) => toast(t(on ? 'favoriteSaved' : 'favoriteRemoved')),
    onError: (error, _, before) => {
      queryClient.setQueryData(key, before);
      toast(errorText(error), 'error');
    },
    onSettled: () => Promise.all([['favorites'], ['dashboard']].map((queryKey) => queryClient.invalidateQueries({ queryKey }))),
  });
  return { query, slugs: query.data, toggle };
}
