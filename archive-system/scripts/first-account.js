// Makes the account of the first technical manager. The others are made from inside the system.
//   npm run first-account -- <username> "<name>"            in the local database
//   npm run first-account -- <username> "<name>" --remote   in the hosted one
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { localNow } from '../public/js/dates.js';
import { stretch, temporaryPassword } from '../public/js/password.js';
import { checkName, checkUsername } from '../src/admin.js';
import { hashSecret } from '../src/auth.js';

const quote = value => `'${String(value).replaceAll("'", "''")}'`;

/** The SQL that adds the account if there is no technical manager yet, and its temporary password. */
export async function firstAccount({ username: asked, name: given, now }) {
  const username = checkUsername(asked);
  const name = checkName(given);
  const password = temporaryPassword();
  const { hash, salt, rounds } = await hashSecret(await stretch(username, password));
  const values = [username, name, 'tech', hash, salt, rounds, localNow(now, 'Asia/Baghdad').day, now].map(quote).join(', ');
  return {
    username, password,
    sql: `INSERT INTO users (username, name, role, hash, salt, rounds, start_day, created_at) SELECT ${values} WHERE NOT EXISTS (SELECT 1 FROM users WHERE role = 'tech')`
  };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const options = process.argv.slice(2).filter(word => word.startsWith('--'));
  const [asked, name] = process.argv.slice(2).filter(word => !word.startsWith('--'));
  try {
    const { sql, username, password } = await firstAccount({ username: asked, name, now: Date.now() });
    const root = fileURLToPath(new URL('..', import.meta.url));
    const where = options.length ? options : ['--local'];
    const out = execFileSync(process.execPath, [`${root}node_modules/wrangler/bin/wrangler.js`, 'd1', 'execute', 'archive', ...where, '--json', '--command', `${sql} RETURNING id`],
      { cwd: root, encoding: 'utf8', stdio: ['inherit', 'pipe', 'inherit'] });
    const made = JSON.parse(out)[0].results.length > 0;
    console.log(made
      ? `Username: ${username}\nTemporary password: ${password}\nIt is shown only now. The first sign-in asks for a new one.`
      : 'There is a technical manager already, so nothing was added. They can make accounts and reset passwords from inside the system.');
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
