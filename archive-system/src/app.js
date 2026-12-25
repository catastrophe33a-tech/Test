import { HttpError, forbidden, json } from './http.js';
import { localNow } from '../public/js/dates.js';
import { authRoutes, cookieSession, loadContext } from './auth.js';
import { adminRoutes } from './admin.js';
import { backupRoutes } from './backup.js';
import { entryRoutes } from './entries.js';
import { fileRoutes } from './files.js';
import { readerRoutes } from './reports.js';
import { weekRoutes } from './weeks.js';

export const routes = [...authRoutes, ...entryRoutes, ...fileRoutes, ...readerRoutes, ...weekRoutes, ...adminRoutes, ...backupRoutes];

const compile = route => ({
  ...route,
  pattern: new RegExp(`^${route.path.replace(/:(\w+)/g, '(?<$1>[^/]+)')}$`)
});

// Browsers say where a request comes from. A write from any other site is refused.
function checkOrigin(request, url) {
  if (request.method === 'GET' || request.method === 'HEAD') return;
  const site = request.headers.get('sec-fetch-site');
  const origin = request.headers.get('origin');
  if ((site && site !== 'same-origin') || (origin && origin !== url.origin)) throw forbidden('طلب من موقع آخر.', 'cross_site');
}

export function createApp({ clock = () => Date.now(), session = cookieSession } = {}) {
  const table = routes.map(compile);

  async function handle(request, env) {
    const url = new URL(request.url);
    const sharing = table.filter(route => route.pattern.test(url.pathname));
    if (!sharing.length) throw new HttpError(404, 'not_found', 'غير موجود.');
    const route = sharing.find(candidate => candidate.method === request.method);
    if (!route) throw new HttpError(405, 'method', 'طلب غير مدعوم.');
    checkOrigin(request, url);

    const now = clock(request);
    const { settings, user } = await loadContext(env.DB, session.read(request), now);
    if (route.roles !== null) {
      if (!user) throw new HttpError(401, 'signed_out', 'انتهت الجلسة. سجّل الدخول من جديد.');
      if (user.must_change && !route.early) throw forbidden('غيّر كلمة المرور المؤقتة أولاً.', 'must_change');
      if (route.roles !== 'any' && !route.roles.includes(user.role)) throw forbidden();
    }
    const params = Object.fromEntries(Object.entries(route.pattern.exec(url.pathname).groups ?? {}).map(([key, value]) => [key, decode(value)]));
    return route.run({
      env, db: env.DB, session, request, user, settings, now, params, query: url.searchParams,
      today: localNow(now, settings.time_zone).day
    });
  }

  return {
    async fetch(request, env) {
      try {
        return await handle(request, env);
      } catch (error) {
        if (error instanceof HttpError) {
          return json({ error: error.message, code: error.code, ...error.extra }, { status: error.status });
        }
        // The archive lock in the database can win a race with a save.
        if (/week_archived/.test(error?.message)) {
          return json({ error: 'هذا الأسبوع مؤرشف ومقفل.', code: 'week_archived' }, { status: 409 });
        }
        console.error(error);
        return json({ error: 'حدث خطأ في الخادم. حاول من جديد.', code: 'server' }, { status: 500 });
      }
    }
  };
}

function decode(value) {
  try { return decodeURIComponent(value); } catch { throw new HttpError(404, 'not_found', 'غير موجود.'); }
}
