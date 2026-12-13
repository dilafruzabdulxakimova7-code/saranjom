import { createHash } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import type { PhotoKind } from '@saranjom/shared';
import type { AuthUser } from '../../common/auth.js';
import { Db } from '../../common/db.js';
import { AppError, badRequest, conflict, notFound } from '../../common/errors.js';
import { detectImage } from './image-type.js';
import { StorageService } from './storage.service.js';

export const MAX_PHOTO_BYTES = 5 * 1024 * 1024;
const MAX_PHOTOS_PER_KIND = 8;

@Injectable()
export class UploadsService {
  constructor(
    private readonly db: Db,
    private readonly storage: StorageService,
  ) {}

  async addPhoto(user: AuthUser, bookingId: string, kind: PhotoKind, data: Buffer | undefined) {
    const booking = await this.db.one<{ status: string }>('select status from public.bookings where id = $1 and cleaner_id = $2', [bookingId, user.id]);
    if (!booking) throw notFound();
    const allowed = kind === 'before' ? ['accepted', 'in_progress'] : ['in_progress'];
    if (!allowed.includes(booking.status)) throw conflict('invalid_state', { status: booking.status });

    if (!data?.length) throw badRequest('file_required');
    if (data.length > MAX_PHOTO_BYTES) throw new AppError(413, 'too_large');
    const type = detectImage(data);
    if (!type) throw badRequest('bad_file_type');

    // Content hash: sending the same picture again (retry after a lost connection) is a no-op.
    const sha256 = createHash('sha256').update(data).digest('hex');
    const existing = await this.db.one<{ id: string }>('select id from public.booking_photos where booking_id = $1 and kind = $2 and sha256 = $3', [bookingId, kind, sha256]);
    if (existing) return { id: existing.id, duplicate: true };

    const count = await this.db.one<{ count: number }>('select count(*) from public.booking_photos where booking_id = $1 and kind = $2', [bookingId, kind]);
    if (count!.count >= MAX_PHOTOS_PER_KIND) throw conflict('photo_limit');

    const path = `${bookingId}/${kind}/${sha256}.${type.ext}`;
    await this.storage.upload(path, data, type.mime);
    const row = await this.db.one<{ id: string }>(
      `insert into public.booking_photos (booking_id, uploaded_by, kind, storage_path, sha256, size_bytes, mime)
       values ($1, $2, $3, $4, $5, $6, $7) on conflict (booking_id, kind, sha256) do nothing returning id`,
      [bookingId, user.id, kind, path, sha256, data.length, type.mime],
    );
    return { id: row?.id ?? null, duplicate: !row };
  }
}
