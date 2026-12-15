import { randomBytes } from 'node:crypto';
import { z } from 'zod';

const flag = (fallback: boolean) =>
  z.enum(['true', 'false']).optional().transform((v) => (v === undefined ? fallback : v === 'true'));
const optional = z.string().optional().transform((v) => v || undefined);

const schema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().default(4000),
  SUPABASE_URL: z.url().transform((v) => v.replace(/\/+$/, '')),
  SUPABASE_SECRET_KEY: z.string().min(10),
  DATABASE_URL: z.string().regex(/^postgres(ql)?:\/\//),
  DATABASE_CA_CERT: optional,
  SUPABASE_JWT_SECRET: optional,
  WEB_ORIGIN: z.string().default('http://localhost:3000,http://127.0.0.1:3000'),
  SWAGGER_ENABLED: z.enum(['true', 'false', '']).optional(),
  PAYMENTS_TEST_MODE: flag(false),
  PAYMENTS_WEBHOOK_SECRET: optional,
  VAPID_PUBLIC_KEY: optional,
  VAPID_PRIVATE_KEY: optional,
  VAPID_SUBJECT: optional.transform((v) => v ?? 'mailto:admin@example.com'),
});

export type Env = Omit<z.infer<typeof schema>, 'PAYMENTS_WEBHOOK_SECRET' | 'SWAGGER_ENABLED'> & {
  PAYMENTS_WEBHOOK_SECRET: string;
  SWAGGER_ENABLED: boolean;
};
export const ENV = Symbol('ENV');

export function loadEnv(source: NodeJS.ProcessEnv = process.env): Env {
  const parsed = schema.safeParse(source);
  if (!parsed.success) {
    // Names only: values may be secrets.
    const names = parsed.error.issues.map((i) => i.path.join('.')).join(', ');
    throw new Error(`Missing or invalid environment variables: ${names}`);
  }
  const { data } = parsed;
  return {
    ...data,
    SWAGGER_ENABLED: data.SWAGGER_ENABLED ? data.SWAGGER_ENABLED === 'true' : data.NODE_ENV !== 'production',
    PAYMENTS_WEBHOOK_SECRET: data.PAYMENTS_WEBHOOK_SECRET ?? randomBytes(32).toString('hex'),
  };
}
