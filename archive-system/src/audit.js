// Both return prepared statements, so a record is written in the same batch as the change it describes.
// `guard` is an optional {sql, binds} condition: the row is written only if the change took effect.
const insert = (db, table, columns, values, guard) => {
  const marks = columns.map(() => '?').join(', ');
  return guard
    ? db.prepare(`INSERT INTO ${table} (${columns.join(', ')}) SELECT ${marks} WHERE ${guard.sql}`).bind(...values, ...guard.binds)
    : db.prepare(`INSERT INTO ${table} (${columns.join(', ')}) VALUES (${marks})`).bind(...values);
};

export const logStatement = (ctx, action, target = '', detail = '', guard) => insert(ctx.db, 'audit_log',
  ['at', 'user_id', 'user_name', 'role', 'action', 'target', 'detail'],
  [ctx.now, ctx.user?.id ?? null, ctx.user?.name ?? 'النظام', ctx.user?.role ?? 'system', action, String(target), String(detail)], guard);

export const notifyStatement = (ctx, userId, body, link = '', guard) => insert(ctx.db, 'notifications',
  ['user_id', 'body', 'link', 'created_at'], [userId, body, link, ctx.now], guard);
