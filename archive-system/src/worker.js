import { createApp } from './app.js';

const app = createApp();

export default {
  fetch: (request, env) => new URL(request.url).pathname.startsWith('/api/') ? app.fetch(request, env) : env.ASSETS.fetch(request)
};
