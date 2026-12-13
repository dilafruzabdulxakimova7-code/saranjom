/**
 * Supabase reports a taken address as an error only when "Confirm phone" is off; otherwise it answers
 * like a normal sign-up. Treat both the same, so the form never tells a stranger who has an account.
 */
export const isAlreadyRegistered = (error: { code?: string } | null): boolean =>
  error?.code === 'user_already_exists' || error?.code === 'email_exists';
