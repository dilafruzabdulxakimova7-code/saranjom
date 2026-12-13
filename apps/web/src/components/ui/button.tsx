'use client';
import { LoaderCircle } from 'lucide-react';
import type { ComponentProps } from 'react';

const VARIANTS = { primary: 'btn-primary', gold: 'btn-gold', outline: 'btn-outline', ghost: 'btn-ghost', danger: 'btn-danger' };

type Props = ComponentProps<'button'> & { variant?: keyof typeof VARIANTS; busy?: boolean };

/** `busy` shows a spinner and blocks double submits. */
export function Button({ variant = 'primary', busy, disabled, className = '', children, type = 'button', ...props }: Props) {
  return (
    <button type={type} className={`btn ${VARIANTS[variant]} ${className}`} disabled={disabled || busy} aria-busy={busy} {...props}>
      {busy && <LoaderCircle className="size-4 animate-spin" aria-hidden />}
      {children}
    </button>
  );
}
