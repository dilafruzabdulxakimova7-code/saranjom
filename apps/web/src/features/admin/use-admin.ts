'use client';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';

export const useAdminList = <T>(key: string, path: string) => useQuery({ queryKey: [key, path], queryFn: () => api<T>(path) });

/** A write from the admin panel; refreshes the list it belongs to. */
export function useAdminAction<T>(key: string, run: (input: T) => Promise<unknown>) {
  const queryClient = useQueryClient();
  return useMutation({ mutationFn: run, onSuccess: () => queryClient.invalidateQueries({ queryKey: [key] }) });
}
