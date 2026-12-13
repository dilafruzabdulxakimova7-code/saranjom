import { applyDecorators, Body, type PipeTransform, Query } from '@nestjs/common';
import { ApiBody } from '@nestjs/swagger';
import { z, type ZodType } from 'zod';
import { badRequest } from './errors.js';

export class ZodPipe implements PipeTransform {
  constructor(private readonly schema: ZodType) {}
  transform(value: unknown) {
    const result = this.schema.safeParse(value ?? {});
    if (!result.success) {
      throw badRequest('validation', { issues: result.error.issues.map((i) => ({ path: i.path.join('.'), message: i.message })) });
    }
    return result.data;
  }
}

export const ZBody = (schema: ZodType) => Body(new ZodPipe(schema));
export const ZQuery = (schema: ZodType) => Query(new ZodPipe(schema));

/** Documents a zod body in Swagger. */
export const ApiZod = (schema: ZodType) =>
  applyDecorators(ApiBody({ schema: z.toJSONSchema(schema, { io: 'input', unrepresentable: 'any', target: 'openapi-3.0' }) as object }));

export const pageSchema = z.object({ page: z.coerce.number().int().min(1).max(10_000).default(1), q: z.string().trim().max(100).optional() });
export const PAGE_SIZE = 20;
