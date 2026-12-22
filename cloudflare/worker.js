import { onRequest } from '../functions/api/bitacora.js';

export default {
  fetch(request, env) {
    if (new URL(request.url).pathname === '/api/bitacora') return onRequest({ request, env });
    return env.ASSETS.fetch(request);
  }
};
