// Puts sample people and work in the local database, for `npm run dev`. All accounts use the password below.
// `npm run seed -- <folder>` uses another folder than .wrangler/state.
import { getPlatformProxy } from 'wrangler';
import { stretch } from '../public/js/password.js';
import { ACCOUNTS, PEOPLE, seedSample } from './sample.js';

export const PASSWORD = 'تجربة-النظام-2026';

const { env, dispose } = await getPlatformProxy(process.argv[2] ? { persist: { path: `${process.argv[2]}/v3` } } : {});
try {
  const { n } = await env.DB.prepare('SELECT COUNT(*) AS n FROM users').first();
  if (n) {
    console.log('The local database already has accounts, so nothing was added. To start again, delete .wrangler/state and run `npm run migrate`.');
  } else {
    const secrets = Object.fromEntries(await Promise.all(PEOPLE.map(async ({ username }) => [username, await stretch(username, PASSWORD)])));
    await seedSample(env, Date.now(), secrets);
    console.log(`Sample data is in. Accounts: ${ACCOUNTS.map(account => account.username).join(', ')}. Password for all: ${PASSWORD}`);
  }
} finally {
  await dispose();
}
