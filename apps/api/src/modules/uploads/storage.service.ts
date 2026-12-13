import { Inject, Injectable, Logger } from '@nestjs/common';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { ENV, type Env } from '../../config/env.js';
import { AppError } from '../../common/errors.js';

export type Bucket = 'booking-photos' | 'cleaner-documents';
const PHOTOS: Bucket = 'booking-photos';
const URL_TTL_SECONDS = 600;

@Injectable()
export class StorageService {
  private readonly logger = new Logger('Storage');
  private readonly client: SupabaseClient;

  constructor(@Inject(ENV) env: Env) {
    this.client = createClient(env.SUPABASE_URL, env.SUPABASE_SECRET_KEY, { auth: { persistSession: false, autoRefreshToken: false } });
  }

  async upload(path: string, data: Buffer, contentType: string, bucket: Bucket = PHOTOS): Promise<void> {
    const { error } = await this.client.storage.from(bucket).upload(path, data, { contentType, upsert: true });
    if (error) {
      this.logger.error(`upload failed: ${error.message}`);
      throw new AppError(503, 'storage_unavailable');
    }
  }

  async remove(path: string, bucket: Bucket): Promise<void> {
    const { error } = await this.client.storage.from(bucket).remove([path]);
    if (error) this.logger.warn(`delete failed: ${error.message}`);
  }

  /** Short-lived links; the buckets themselves are private. */
  async signedUrls(paths: string[], bucket: Bucket = PHOTOS): Promise<Map<string, string>> {
    if (paths.length === 0) return new Map();
    const { data, error } = await this.client.storage.from(bucket).createSignedUrls(paths, URL_TTL_SECONDS);
    if (error) {
      this.logger.error(`signing failed: ${error.message}`);
      return new Map();
    }
    return new Map(data.flatMap((d) => (d.path && d.signedUrl ? [[d.path, d.signedUrl] as const] : [])));
  }
}
