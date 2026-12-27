export const notify = (db, userIds, title, link) =>
  db.query('insert into notifications (user_id, title, link) select unnest($1::int[]), $2, $3', [
    [...new Set([].concat(userIds))], title, link ?? null,
  ]);

export const audit = (db, actorId, action, entity, entityId, detail) =>
  db.query('insert into audit_log (actor_id, action, entity, entity_id, detail) values ($1, $2, $3, $4, $5)', [
    actorId, action, entity, entityId ?? null, detail ?? null,
  ]);
