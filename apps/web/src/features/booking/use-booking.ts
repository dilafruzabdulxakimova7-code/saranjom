'use client';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { BookingDetail } from '@saranjom/shared';
import { api } from '@/lib/api';

export function useBooking(id: string) {
  return useQuery({
    queryKey: ['booking', id],
    queryFn: () => api<BookingDetail>(`/bookings/${id}`),
    // Follow progress live until the order is finished.
    refetchInterval: (query) => (query.state.data && ['completed', 'cancelled'].includes(query.state.data.status) ? false : 15_000),
  });
}

/** A change to a booking: refetches it and every list it appears in. */
export function useBookingAction<T = void>(id: string, run: (input: T) => Promise<unknown>) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: run,
    onSettled: () =>
      Promise.all(['booking', 'bookings', 'jobs', 'admin-bookings', 'candidates', 'dashboard', 'conversations', 'payments', 'my-reviews', 'analytics'].map((key) => queryClient.invalidateQueries({ queryKey: key === 'booking' ? [key, id] : [key] }))),
  });
}
