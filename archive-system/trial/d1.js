// Stands in for Cloudflare D1 inside a browser page, on top of sql.js. Only what the server code uses.

const open = (SQL, bytes) => {
  const raw = new SQL.Database(bytes);
  raw.run('PRAGMA foreign_keys = ON');
  return raw;
};

export function createD1(SQL, bytes) {
  let raw = open(SQL, bytes);
  const number = sql => raw.exec(sql)[0].values[0][0];

  function execute({ sql, values }) {
    const statement = raw.prepare(sql);
    try {
      if (values.some(value => value === undefined)) throw new Error('D1_TYPE_ERROR: undefined cannot be bound');
      statement.bind(values);
      const results = [];
      const before = number('SELECT total_changes()');
      while (statement.step()) results.push(statement.getAsObject());
      const changes = number('SELECT total_changes()') - before;
      return { success: true, results, meta: { changes, last_row_id: number('SELECT last_insert_rowid()') } };
    } finally {
      statement.free();
    }
  }

  // All of the statements or none, as in D1.
  function together(statements) {
    raw.run('BEGIN');
    try {
      const results = statements.map(execute);
      raw.run('COMMIT');
      return results;
    } catch (error) {
      raw.run('ROLLBACK');
      throw error;
    }
  }

  const statement = (sql, values = []) => ({
    sql, values,
    bind: (...next) => statement(sql, next),
    all: async () => execute({ sql, values }),
    run: async () => execute({ sql, values }),
    first: async () => execute({ sql, values }).results[0] ?? null
  });

  return {
    prepare: sql => statement(sql),
    batch: async statements => together(statements),
    /** Several statements at once, for the migrations. */
    script: sql => { raw.run(sql); },
    total: () => number('SELECT total_changes()'),
    /** The whole database as one file. sql.js closes and opens it again to do this, which forgets the PRAGMA. */
    bytes() {
      const copy = raw.export();
      raw.run('PRAGMA foreign_keys = ON');
      return copy;
    },
    replace(next) {
      raw.close();
      raw = open(SQL, next);
    }
  };
}

/** Runs the migrations a database has not had yet. */
export function migrate(db, migrations, done) {
  for (const sql of migrations.slice(done)) db.script(sql);
}
