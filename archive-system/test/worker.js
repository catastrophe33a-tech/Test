// Test entry: the real app with a clock that a test can set. Never deployed.
import { createApp } from '../src/app.js';

const app = createApp({ clock: request => Number(request.headers.get('x-test-now')) || Date.now() });

export default {
  fetch: (request, env) => app.fetch(request, env)
};
