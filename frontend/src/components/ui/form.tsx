'use client';
import { type ComponentProps, type ReactNode, useId } from 'react';
import { useTranslations } from 'next-intl';

interface FieldProps {
  label: string;
  error?: string | null;
  hint?: string;
  optional?: boolean;
  children: (props: { id: string; 'aria-invalid': boolean; 'aria-describedby': string | undefined }) => ReactNode;
}

/** Label, control, hint and error wired together for screen readers. */
export function Field({ label, error, hint, optional, children }: FieldProps) {
  const id = useId();
  const t = useTranslations('common');
  const describedBy = error ? `${id}-error` : hint ? `${id}-hint` : undefined;
  return (
    <div>
      <label htmlFor={id} className="label">
        {label}
        {optional && <span className="ml-1 font-normal text-muted">({t('optional')})</span>}
      </label>
      {children({ id, 'aria-invalid': !!error, 'aria-describedby': describedBy })}
      {error ? (
        <p id={`${id}-error`} role="alert" className="mt-1 text-sm text-danger">{error}</p>
      ) : (
        hint && <p id={`${id}-hint`} className="mt-1 text-sm text-muted">{hint}</p>
      )}
    </div>
  );
}

type Extra = { label: string; error?: string | null; hint?: string; optional?: boolean };

export function TextField({ label, error, hint, optional, ...props }: Extra & ComponentProps<'input'>) {
  return <Field label={label} error={error} hint={hint} optional={optional}>{(a) => <input className="input" {...a} {...props} />}</Field>;
}

export function TextArea({ label, error, hint, optional, ...props }: Extra & ComponentProps<'textarea'>) {
  return <Field label={label} error={error} hint={hint} optional={optional}>{(a) => <textarea className="input min-h-28" {...a} {...props} />}</Field>;
}

export function SelectField({ label, error, hint, optional, children, ...props }: Extra & ComponentProps<'select'>) {
  return (
    <Field label={label} error={error} hint={hint} optional={optional}>
      {(a) => <select className="input" {...a} {...props}>{children}</select>}
    </Field>
  );
}
