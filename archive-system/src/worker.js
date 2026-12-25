import { createApp } from './app.js';
import { runJobs } from './jobs.js';

const app = createApp();

export default {
  fetch: (request, env) => new URL(request.url).pathname.startsWith('/api/') ? app.fetch(request, env) : env.ASSETS.fetch(request),
  scheduled: (event, env, context) => context.waitUntil(runJobs(env, event.scheduledTime))
};
