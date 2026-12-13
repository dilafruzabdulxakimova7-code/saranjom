import { Inject, Injectable, Logger } from '@nestjs/common';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { ENV, type Env } from '../../config/env.js';
import { AppError } from '../../common/errors.js';

const BUCKET = 'booking-photos';
const URL_TTL_SECONDS = 600;

@Injectable()
export class StorageService {
  private readonly logger = new Logger('Storage');
  private readonly client: SupabaseClient;

  constructor(@Inject(ENV) env: Env) {
    this.client = createClient(env.SUPABASE_URL, env.SUPABASE_SECRET_KEY, { auth: { persistSession: false, autoRefreshToken: false } });
  }

  async upload(path: string, data: Buffer, contentType: string): Promise<void> {
    const { error } = await this.client.storage.from(BUCKET).upload(path, data, { contentType, upsert: true });
    if (error) {
      this.logger.error(`upload failed: ${error.message}`);
      throw new AppError(503, 'storage_unavailable');
    }
  }

  /** Short-lived links; the bucket itself is private. */
  async signedUrls(paths: string[]): Promise<Map<string, string>> {
    if (paths.length === 0) return new Map();
    const { data, error } = await this.client.storage.from(BUCKET).createSignedUrls(paths, URL_TTL_SECONDS);
    if (error) {
      this.logger.error(`signing failed: ${error.message}`);
      return new Map();
    }
    return new Map(data.flatMap((d) => (d.path && d.signedUrl ? [[d.path, d.signedUrl] as const] : [])));
  }
}
