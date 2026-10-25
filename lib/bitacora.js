// Lógica de la bitácora (Cloudflare Pages Functions). Las variables de entorno llegan por `env`.
import crypto from 'node:crypto';
import { Buffer } from 'node:buffer';

let ENV = {}; // el mismo para todas las peticiones de un despliegue

const RUTA_API = '/api/bitacora';
const RUTA = 'bitacora/proyectos.json';
const RAMA = 'main';
const MIME = { pdf: 'application/pdf', md: 'text/markdown; charset=utf-8', doc: 'application/msword', docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', txt: 'text/plain; charset=utf-8' };
const esPdf = n => /\.pdf$/i.test(String(n || ''));
const esMd = n => /\.md$/i.test(String(n || ''));
const MAX_BYTES = 4 * 1024 * 1024;
const VIGENCIA_ENLACE = 15 * 60;
const VER_EN_NAVEGADOR = ['pdf'];

const repoDatos = () => ENV.GITHUB_REPO || 'FABIOR1981/bd';
const repoDocs = () => ENV.DOCS_REPO || 'FABIOR1981/documentacion-central';
const apiDatos = () => `https://api.github.com/repos/${repoDatos()}/contents/${RUTA}`;

const cab = (x = {}) => ({ Accept: 'application/vnd.github+json', Authorization: 'Bearer ' + ENV.GITHUB_TOKEN_BASE_DATOS, 'User-Agent': 'bitacora', ...x });
const cabDocs = (x = {}) => cab({ Authorization: 'Bearer ' + (ENV.GITHUB_TOKEN_DOCUMENTACION_CENTRAL || ENV.GITHUB_TOKEN_BASE_DATOS), ...x });
const resp = (c, o) => ({ statusCode: c, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }, body: typeof o === 'string' ? o : JSON.stringify(o) });
const igual = (a, b) => { const x = Buffer.from(String(a)), y = Buffer.from(String(b)); return x.length === y.length && crypto.timingSafeEqual(x, y); };
const claveOk = c => !!ENV.CLAVE_ADMIN && igual(c || '', ENV.CLAVE_ADMIN);
const repoOk = r => /^FABIOR1981\/[\w.-]+$/.test(r || '');
const nombreRepo = repo => repo.split('/')[1].replace(/\.git$/, '');
const carpetaDocs = repo => nombreRepo(repo) + '/documentacion';
const carpetaRespaldo = repo => nombreRepo(repo) + '/respaldo_MD';
const permitido = ruta => /^[\w.-]+\/(documentacion|respaldo_MD)\/[^/]+$/.test(ruta) && !ruta.includes('..') && (ruta.split('/')[1] === 'documentacion' ? esPdf(ruta) : esMd(ruta));
const firma = (ruta, exp) => crypto.createHmac('sha256', ENV.CLAVE_ADMIN || '').update(ruta + '|' + exp).digest('hex');
const enlace = ruta => { const exp = Math.floor(Date.now() / 1000) + VIGENCIA_ENLACE; return `${RUTA_API}?doc=${encodeURIComponent(ruta)}&exp=${exp}&f=${firma(ruta, exp)}`; };
const enlaceOk = q => permitido(q.doc || '') && Number(q.exp) > Date.now() / 1000 && igual(q.f || '', firma(q.doc, q.exp));
const rutaOk = (repo, p) => permitido(String(p || '')) && String(p).startsWith(nombreRepo(repo) + '/');

async function fechaArchivo(ruta) {
  try {
    const r = await fetch(`https://api.github.com/repos/${repoDocs()}/commits?path=${encodeURIComponent(ruta)}&per_page=1`, { headers: cabDocs() });
    if (!r.ok) return null;
    const c = await r.json();
    return (Array.isArray(c) && c[0] && c[0].commit && c[0].commit.committer && c[0].commit.committer.date) || null;
  } catch (e) { return null; }
}

async function listarCarpeta(carpeta, permitidoFn, conFecha) {
  const r = await fetch(`https://api.github.com/repos/${repoDocs()}/contents/${carpeta.split('/').map(encodeURIComponent).join('/')}`, { headers: cabDocs() });
  if (r.status === 404) return [];
  if (!r.ok) throw new Error('GitHub respondió ' + r.status + ' (¿el token tiene acceso a documentacion-central?)');
  const lista = await r.json();
  const archivos = (Array.isArray(lista) ? lista : []).filter(f => f.type === 'file' && permitidoFn(f.name));
  const filas = await Promise.all(archivos.map(async f => ({ nombre: f.name, ruta: f.path, tam: f.size, url: enlace(f.path), fecha: conFecha ? await fechaArchivo(f.path) : null })));
  return filas.sort((x, y) => x.nombre.localeCompare(y.nombre, 'es'));
}

async function listar(repo) {
  try {
    const [pdf, md] = await Promise.all([
      listarCarpeta(carpetaDocs(repo), esPdf, false),
      listarCarpeta(carpetaRespaldo(repo), esMd, true)
    ]);
    return resp(200, { archivos: [...pdf, ...md] });
  } catch (e) {
    return resp(502, { error: e.message });
  }
}

async function bajar(repo, ruta) {
  if (!rutaOk(repo, ruta)) return resp(400, { error: 'Ruta inválida' });
  return leer(ruta, 'attachment');
}

async function abrir(q) {
  if (!ENV.CLAVE_ADMIN || !enlaceOk(q)) return resp(403, { error: 'Enlace vencido o inválido: volvé a abrir Docs en la bitácora' });
  const ext = q.doc.split('.').pop().toLowerCase();
  return leer(q.doc, VER_EN_NAVEGADOR.includes(ext) ? 'inline' : 'attachment');
}

async function leer(ruta, disposicion) {
  const r = await fetch(`https://api.github.com/repos/${repoDocs()}/contents/${ruta.split('/').map(encodeURIComponent).join('/')}`, { headers: cabDocs({ Accept: 'application/vnd.github.raw+json' }) });
  if (!r.ok) return resp(502, { error: 'No se pudo leer el archivo (GitHub ' + r.status + ')' });
  const buf = Buffer.from(await r.arrayBuffer());
  if (buf.length > MAX_BYTES) return resp(413, { error: 'El archivo supera 4 MB: descargalo desde GitHub' });
  const nombre = ruta.split('/').pop(), ext = nombre.split('.').pop().toLowerCase();
  const tipo = disposicion === 'attachment' ? 'application/octet-stream' : MIME[ext] || 'application/octet-stream';
  const simple = nombre.replace(/[^\w.-]/g, '_');
  return { statusCode: 200, isBase64Encoded: true, body: buf.toString('base64'),
    headers: { 'Content-Type': tipo, 'Content-Disposition': `${disposicion}; filename="${simple}"; filename*=UTF-8''${encodeURIComponent(nombre)}`, 'X-Content-Type-Options': 'nosniff', 'Cache-Control': 'no-store' } };
}

async function manejarEvento(ev) {
  try {
    const q = ev.queryStringParameters || {};
    if (ev.httpMethod === 'GET' && q.doc) return await abrir(q);
    const cuerpo = ev.httpMethod === 'POST' ? JSON.parse(ev.body || '{}') : {};

    if (ev.httpMethod !== 'POST') return resp(405, { error: 'Método no permitido' });
    if (!claveOk(cuerpo.clave)) return resp(401, { error: 'Clave inválida' });

    if (cuerpo.accion === 'docs' || cuerpo.accion === 'bajar') {
      if (!repoOk(cuerpo.repo)) return resp(400, { error: 'Repositorio inválido' });
      return cuerpo.accion === 'docs' ? await listar(cuerpo.repo) : await bajar(cuerpo.repo, cuerpo.ruta);
    }

    const meta = await fetch(`${apiDatos()}?ref=${RAMA}`, { headers: cab() });
    if (!meta.ok) return resp(502, { error: 'GitHub respondió ' + meta.status });
    const m = await meta.json();
    if (cuerpo.accion === 'listar') return resp(200, Buffer.from(m.content, 'base64').toString('utf8'));

    const { datos } = cuerpo;
    if (!datos || !Array.isArray(datos.proyectos)) return resp(400, { error: 'Datos inválidos' });

    const put = await fetch(apiDatos(), {
      method: 'PUT', headers: cab({ 'Content-Type': 'application/json' }),
      body: JSON.stringify({ message: 'bitacora: actualizar proyectos', content: Buffer.from(JSON.stringify(datos, null, 2)).toString('base64'), sha: m.sha, branch: RAMA })
    });
    if (!put.ok) return resp(502, { error: 'No se pudo guardar (GitHub ' + put.status + ')' });
    return resp(200, { ok: true });
  } catch (e) {
    return resp(500, { error: 'Error del servidor' });
  }
}

// Adapta una Request de Cloudflare al formato que usaba la función de Netlify
export async function manejar(request, env) {
  ENV = env;
  const url = new URL(request.url);
  const ev = {
    httpMethod: request.method,
    queryStringParameters: Object.fromEntries(url.searchParams),
    body: request.method === 'POST' ? await request.text() : ''
  };
  const r = await manejarEvento(ev);
  const cuerpo = r.isBase64Encoded ? Uint8Array.from(atob(r.body), c => c.charCodeAt(0)) : r.body;
  return new Response(cuerpo, { status: r.statusCode, headers: r.headers });
}
