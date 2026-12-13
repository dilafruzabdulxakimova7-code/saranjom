import type { Messages } from '@/messages/uz';

declare module 'next-intl' {
  interface AppConfig {
    Messages: Messages; // makes a wrong translation key a type error
  }
}
