import { Injectable } from '@nestjs/common';
import { StorageService } from './storage.service.js';

@Injectable()
export class PhotoUrls {
  constructor(private readonly storage: StorageService) {}

  /** Swaps storage paths for signed links. Call only after the viewer was authorised. */
  async attach<T extends { photoRows: { id: string; kind: string; storage_path: string; created_at: Date }[] }>(detail: T) {
    const { photoRows, ...rest } = detail;
    const urls = await this.storage.signedUrls(photoRows.map((p) => p.storage_path));
    return { ...rest, photos: photoRows.map((p) => ({ id: p.id, kind: p.kind, url: urls.get(p.storage_path) ?? '', createdAt: p.created_at })) };
  }
}
