import type { Queryable } from './db.js';

export async function audit(db: Queryable, actorId: string | null, action: string, entity: string, entityId: string | null, meta: object = {}): Promise<void> {
  await db.query('insert into public.audit_logs (actor_id, action, entity, entity_id, meta) values ($1, $2, $3, $4, $5)', [
    actorId,
    action,
    entity,
    entityId,
    JSON.stringify(meta),
  ]);
}
