// Ruta /api/bitacora en Cloudflare Pages
import { manejar } from '../../lib/bitacora.js';

export const onRequest = ({ request, env }) => manejar(request, env);
