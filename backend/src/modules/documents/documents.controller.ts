import { createHash } from 'node:crypto';
import { Controller, Delete, Get, HttpCode, Param, ParseEnumPipe, ParseUUIDPipe, Post, UploadedFile, UseInterceptors } from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiBearerAuth, ApiBody, ApiConsumes, ApiTags } from '@nestjs/swagger';
import { DOCUMENT_KINDS, type DocumentKind, type ReviewDocumentInput, reviewDocumentSchema } from '@saranjom/shared';
import { z } from 'zod';
import { audit } from '../../common/audit.js';
import { type AuthUser, CurrentUser, Roles } from '../../common/auth.js';
import { camelAll } from '../../common/case.js';
import { Db } from '../../common/db.js';
import { AppError, badRequest, conflict, forbidden, notFound } from '../../common/errors.js';
import { ApiZod, ZBody, ZQuery } from '../../common/zod.js';
import { NotificationsService } from '../notifications/notifications.service.js';
import { detectImage } from '../uploads/image-type.js';
import { StorageService } from '../uploads/storage.service.js';
import { MAX_PHOTO_BYTES } from '../uploads/uploads.service.js';

const MAX_DOCUMENTS = 8;
const filterSchema = z.object({ status: z.enum(['pending', 'approved', 'rejected']).optional(), userId: z.uuid().optional() });
const SELECT = `select d.id, d.user_id, p.full_name as user_name, d.kind, d.status, d.note, d.created_at, d.storage_path
  from public.cleaner_documents d join public.profiles p on p.id = d.user_id`;

/** Identity papers of cleaners and applicants. Private: seen only by their owner and admins. */
@ApiTags('documents')
@ApiBearerAuth()
@Controller()
export class DocumentsController {
  constructor(
    private readonly db: Db,
    private readonly storage: StorageService,
    private readonly notifications: NotificationsService,
  ) {}

  /** Swaps storage paths for short-lived links. */
  private async withLinks(rows: Record<string, unknown>[]) {
    const urls = await this.storage.signedUrls(rows.map((r) => r.storage_path as string), 'cleaner-documents');
    return camelAll(rows.map(({ storage_path, ...rest }) => ({ ...rest, url: urls.get(storage_path as string) ?? '' })));
  }

  @Get('documents')
  async mine(@CurrentUser() user: AuthUser) {
    return this.withLinks(await this.db.query(`${SELECT} where d.user_id = $1 order by d.created_at desc`, [user.id]));
  }

  @Post('documents/:kind')
  @UseInterceptors(FileInterceptor('file', { limits: { fileSize: MAX_PHOTO_BYTES, files: 1, fields: 0 } }))
  @ApiConsumes('multipart/form-data')
  @ApiBody({ schema: { type: 'object', properties: { file: { type: 'string', format: 'binary' } } } })
  async add(
    @CurrentUser() user: AuthUser,
    @Param('kind', new ParseEnumPipe(DOCUMENT_KINDS)) kind: DocumentKind,
    @UploadedFile() file?: Express.Multer.File,
  ) {
    if (user.role !== 'cleaner') {
      const applying = await this.db.one(`select 1 from public.cleaner_applications where user_id = $1 and status = 'pending'`, [user.id]);
      if (!applying) throw forbidden();
    }
    const data = file?.buffer;
    if (!data?.length) throw badRequest('file_required');
    if (data.length > MAX_PHOTO_BYTES) throw new AppError(413, 'too_large');
    const type = detectImage(data);
    if (!type) throw badRequest('bad_file_type');

    const sha256 = createHash('sha256').update(data).digest('hex');
    const existing = await this.db.one<{ id: string }>('select id from public.cleaner_documents where user_id = $1 and sha256 = $2', [user.id, sha256]);
    if (existing) return { id: existing.id, duplicate: true };
    const count = await this.db.one<{ count: number }>('select count(*) from public.cleaner_documents where user_id = $1', [user.id]);
    if (count!.count >= MAX_DOCUMENTS) throw conflict('document_limit');

    const path = `${user.id}/${sha256}.${type.ext}`;
    await this.storage.upload(path, data, type.mime, 'cleaner-documents');
    return this.db.tx(async (tx) => {
      const row = await tx.one<{ id: string }>(
        `insert into public.cleaner_documents (user_id, kind, storage_path, sha256, size_bytes, mime)
         values ($1, $2, $3, $4, $5, $6) on conflict (user_id, sha256) do nothing returning id`,
        [user.id, kind, path, sha256, data.length, type.mime],
      );
      if (row) await this.notifications.notify(tx, await this.notifications.adminIds(tx), 'document_new', { userId: user.id });
      return { id: row?.id ?? null, duplicate: !row };
    });
  }

  /** Only a document nobody has judged yet can be withdrawn. */
  @Delete('documents/:id')
  @HttpCode(204)
  async remove(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string) {
    const row = await this.db.one<{ storage_path: string }>(
      `delete from public.cleaner_documents where id = $1 and user_id = $2 and status = 'pending' returning storage_path`,
      [id, user.id],
    );
    if (!row) throw notFound();
    await this.storage.remove(row.storage_path, 'cleaner-documents');
  }

  @Roles('admin')
  @Get('admin/documents')
  async all(@ZQuery(filterSchema) query: z.infer<typeof filterSchema>) {
    return this.withLinks(
      await this.db.query(
        `${SELECT} where ($1::public.document_status is null or d.status = $1) and ($2::uuid is null or d.user_id = $2)
         order by d.created_at desc limit 60`,
        [query.status ?? null, query.userId ?? null],
      ),
    );
  }

  @Roles('admin')
  @Post('admin/documents/:id/review')
  @HttpCode(200)
  @ApiZod(reviewDocumentSchema)
  async review(@CurrentUser() admin: AuthUser, @Param('id', ParseUUIDPipe) id: string, @ZBody(reviewDocumentSchema) body: ReviewDocumentInput) {
    const status = body.decision === 'approve' ? 'approved' : 'rejected';
    await this.db.tx(async (tx) => {
      const row = await tx.one<{ user_id: string }>(
        `update public.cleaner_documents set status = $2, note = $3, reviewed_by = $4, reviewed_at = now()
         where id = $1 returning user_id`,
        [id, status, body.note, admin.id],
      );
      if (!row) throw notFound();
      await audit(tx, admin.id, `document.${body.decision}`, 'cleaner_document', id, { userId: row.user_id });
      await this.notifications.notify(tx, [row.user_id], 'document_reviewed', { status });
    });
    return { ok: true };
  }
}
