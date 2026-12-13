'use client';
import { useQuery } from '@tanstack/react-query';
import type { Area, BookingRulesConfig, ContactConfig, Extra, Service } from '@saranjom/shared';
import { supabase } from './supabase';

export interface Catalog {
  services: Service[];
  extras: Extra[];
  areas: Area[];
  booking: BookingRulesConfig;
  contact: ContactConfig | null;
}

const camel = <T>(row: Record<string, unknown>): T =>
  Object.fromEntries(Object.entries(row).map(([k, v]) => [k.replace(/_([a-z])/g, (_, c: string) => c.toUpperCase()), v])) as T;

const DEFAULT_RULES: BookingRulesConfig = { minLeadHours: 3, maxDaysAhead: 60, workStartHour: 8, workEndHour: 20, freeCancelHours: 12 };

async function fetchCatalog(): Promise<Catalog> {
  // Read straight from Supabase (public rows only, enforced by RLS): no waiting for the API to wake.
  const [services, extras, areas, settings] = await Promise.all([
    supabase.from('services').select('*').order('sort'),
    supabase.from('service_extras').select('*').order('sort'),
    supabase.from('areas').select('*').order('sort'),
    supabase.from('system_settings').select('key, value'),
  ]);
  const error = services.error ?? extras.error ?? areas.error ?? settings.error;
  if (error) throw { code: 'network' };
  const setting = (key: string) => settings.data?.find((s) => s.key === key)?.value;
  return {
    services: services.data!.map((r) => camel<Service>(r)),
    extras: extras.data!.map((r) => camel<Extra>(r)),
    areas: areas.data!.map((r) => camel<Area>(r)),
    booking: { ...DEFAULT_RULES, ...setting('booking') },
    contact: setting('contact') ?? null,
  };
}

export const useCatalog = () => useQuery({ queryKey: ['catalog'], queryFn: fetchCatalog, staleTime: 5 * 60_000 });
