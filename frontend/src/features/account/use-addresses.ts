'use client';
import { useQuery } from '@tanstack/react-query';
import type { Address } from '@saranjom/shared';
import { useAuth } from '@/features/auth/auth-provider';
import { api } from '@/lib/api';

export function useAddresses() {
  const { userId } = useAuth();
  return useQuery({ queryKey: ['addresses', userId], enabled: !!userId, queryFn: () => api<Address[]>('/addresses') });
}
