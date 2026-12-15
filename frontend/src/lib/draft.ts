'use client';
import { useCallback, useEffect, useState } from 'react';

/** The order being composed. Kept in localStorage so signing up does not lose it. */
export interface Draft {
  serviceSlug: string;
  rooms: number;
  bathrooms: number;
  extraSlugs: string[];
  areaId: string;
  addressId: string;
  label: string;
  street: string;
  apartment: string;
  date: string;
  time: string;
  note: string;
  paymentMethod: 'cash' | 'test_card';
  idempotencyKey: string;
  step: number;
}

const KEY = 'saranjom.draft';

const fresh = (): Draft => ({
  serviceSlug: '', rooms: 2, bathrooms: 1, extraSlugs: [], areaId: '', addressId: '', label: '', street: '', apartment: '', date: '', time: '', note: '',
  paymentMethod: 'cash', idempotencyKey: crypto.randomUUID(), step: 1,
});

function read(): Draft {
  try {
    const stored = JSON.parse(localStorage.getItem(KEY) ?? 'null');
    return stored && typeof stored === 'object' ? { ...fresh(), ...stored } : fresh();
  } catch {
    return fresh();
  }
}

export function useDraft() {
  const [draft, setDraft] = useState<Draft | null>(null);
  useEffect(() => setDraft(read()), []);

  const update = useCallback((patch: Partial<Draft>) => {
    setDraft((current) => {
      const next = { ...(current ?? read()), ...patch };
      localStorage.setItem(KEY, JSON.stringify(next));
      return next;
    });
  }, []);

  // A new idempotency key for the next order; the chosen service and size are dropped too.
  const reset = useCallback(() => {
    localStorage.removeItem(KEY);
    setDraft(fresh());
  }, []);

  return { draft, update, reset };
}
