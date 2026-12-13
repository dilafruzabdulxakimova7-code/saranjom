'use client';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { CleanerSettingsInput } from '@saranjom/shared';
import { useToast } from '@/components/ui/toast';
import { api } from '@/lib/api';

export interface CleanerProfile {
  bio: string;
  experienceYears: number;
  isAvailable: boolean;
  showPublicly: boolean;
  ratingAvg: number;
  ratingCount: number;
  areaIds: string[];
  serviceIds: string[];
  schedule: { weekday: number; startTime: string; endTime: string }[];
  reviews: { rating: number; comment: string | null; createdAt: string }[];
}

export const useCleanerProfile = () => useQuery({ queryKey: ['cleaner-profile'], queryFn: () => api<CleanerProfile>('/cleaner/profile') });

/** The API stores the settings as one document, so each page sends the current one with its own change. */
export function useSaveCleaner(profile: CleanerProfile, savedText: string) {
  const queryClient = useQueryClient();
  const toast = useToast();
  return useMutation({
    mutationFn: (change: Partial<CleanerSettingsInput>) => {
      const { bio, experienceYears, isAvailable, showPublicly, areaIds, serviceIds } = profile;
      return api<CleanerProfile>('/cleaner/profile', { method: 'PUT', body: { bio, experienceYears, isAvailable, showPublicly, areaIds, serviceIds, ...change } });
    },
    onSuccess: (saved) => {
      queryClient.setQueryData(['cleaner-profile'], saved);
      toast(savedText);
      return Promise.all([['jobs'], ['dashboard']].map((queryKey) => queryClient.invalidateQueries({ queryKey })));
    },
  });
}
