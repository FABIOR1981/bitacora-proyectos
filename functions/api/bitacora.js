// Cloudflare Pages Function: único lugar que conoce el token de GitHub.
// Secretos: GITHUB_TOKEN_BASE_DATOS, CLAVE_ADMIN, GITHUB_TOKEN_DOCUMENTACION_CENTRAL (opcionales GITHUB_REPO, DOCS_REPO)
import * as base from '../_comun/base.js';

const RUTA = 'bitacora/proyectos.json';
const RAMA = 'main';
const MIME = { pdf: 'application/pdf' };
const MAX_BYTES = 4 * 1024 * 1024;
const VIGENCIA_ENLACE = 15 * 60;
const VER_EN_NAVEGADOR = ['pdf'];

const esPdf = n => /\.pdf$/i.test(String(n || ''));
const esMd = n => /\.md$/i.test(String(n || ''));
const texto = new TextEncoder();
const rutaUrl = ruta => ruta.split('/').map(encodeURIComponent).join('/');
const repoDatos = env => env.GITHUB_REPO || 'FABIOR1981/bd';
const repoDocs = env => env.DOCS_REPO || 'FABIOR1981/documentacion-central';

const cab = (env, x = {}) => ({ Accept: 'application/vnd.github+json', Authorization: 'Bearer ' + env.GITHUB_TOKEN_BASE_DATOS, 'User-Agent': 'bitacora', ...x });
const cabDocs = (env, x = {}) => cab(env, { Authorization: 'Bearer ' + (env.GITHUB_TOKEN_DOCUMENTACION_CENTRAL || env.GITHUB_TOKEN_BASE_DATOS), ...x });
const resp = (status, o) => new Response(typeof o === 'string' ? o : JSON.stringify(o), { status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });

const aBase64 = cadena => {
  let binario = '';
  for (const b of texto.encode(cadena)) binario += String.fromCharCode(b);
  return btoa(binario);
};
const deBase64 = b64 => new TextDecoder().decode(Uint8Array.from(atob(b64.replace(/\s/g, '')), c => c.charCodeAt(0)));

// Comparación en tiempo constante
const igual = (a, b) => {
  const x = texto.encode(String(a)), y = texto.encode(String(b));
  if (x.length !== y.length) return false;
  let dif = 0;
  for (let i = 0; i < x.length; i++) dif |= x[i] ^ y[i];
  return dif === 0;
};

const repoOk = r => /^FABIOR1981\/[\w.-]+$/.test(r || '');
const nombreRepo = repo => repo.split('/')[1].replace(/\.git$/, '');
const permitido = ruta => /^[\w.-]+\/(documentacion|respaldo_MD)\/[^/]+$/.test(ruta) && !ruta.includes('..') && (ruta.split('/')[1] === 'documentacion' ? esPdf(ruta) : esMd(ruta));
const rutaOk = (repo, p) => permitido(String(p || '')) && String(p).startsWith(nombreRepo(repo) + '/');

async function firma(env, ruta, exp) {
  const k = await crypto.subtle.importKey('raw', texto.encode(env.CLAVE_ADMIN), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const mac = await crypto.subtle.sign('HMAC', k, texto.encode(ruta + '|' + exp));
  return [...new Uint8Array(mac)].map(b => b.toString(16).padStart(2, '0')).join('');
}

async function enlace(env, ruta) {
  const exp = Math.floor(Date.now() / 1000) + VIGENCIA_ENLACE;
  return `/api/bitacora?doc=${encodeURIComponent(ruta)}&exp=${exp}&f=${await firma(env, ruta, exp)}`;
}

async function fechaArchivo(env, ruta) {
  try {
    const r = await fetch(`https://api.github.com/repos/${repoDocs(env)}/commits?path=${encodeURIComponent(ruta)}&per_page=1`, { headers: cabDocs(env) });
    if (!r.ok) return null;
    const c = await r.json();
    return c?.[0]?.commit?.committer?.date || null;
  } catch {
    // La fecha es opcional: sin ella el documento se lista igual
    return null;
  }
}

async function listarCarpeta(env, carpeta, permitidoFn, conFecha) {
  const r = await fetch(`https://api.github.com/repos/${repoDocs(env)}/contents/${rutaUrl(carpeta)}`, { headers: cabDocs(env) });
  if (r.status === 404) return [];
  if (!r.ok) throw new Error('GitHub respondió ' + r.status + ' (¿el token tiene acceso a documentacion-central?)');
  const lista = await r.json();
  const archivos = (Array.isArray(lista) ? lista : []).filter(f => f.type === 'file' && permitidoFn(f.name));
  const filas = await Promise.all(archivos.map(async f => ({ nombre: f.name, ruta: f.path, tam: f.size, url: await enlace(env, f.path), fecha: conFecha ? await fechaArchivo(env, f.path) : null })));
  return filas.sort((x, y) => x.nombre.localeCompare(y.nombre, 'es'));
}

async function listar(env, repo) {
  try {
    const [pdf, md] = await Promise.all([
      listarCarpeta(env, nombreRepo(repo) + '/documentacion', esPdf, false),
      listarCarpeta(env, nombreRepo(repo) + '/respaldo_MD', esMd, true)
    ]);
    return resp(200, { archivos: [...pdf, ...md] });
  } catch (e) {
    return resp(502, { error: e.message });
  }
}

async function leer(env, ruta, disposicion) {
  const r = await fetch(`https://api.github.com/repos/${repoDocs(env)}/contents/${rutaUrl(ruta)}`, { headers: cabDocs(env, { Accept: 'application/vnd.github.raw+json' }) });
  if (!r.ok) return resp(502, { error: 'No se pudo leer el archivo (GitHub ' + r.status + ')' });
  const contenido = await r.arrayBuffer();
  if (contenido.byteLength > MAX_BYTES) return resp(413, { error: 'El archivo supera 4 MB: descargalo desde GitHub' });
  const nombre = ruta.split('/').pop(), ext = nombre.split('.').pop().toLowerCase();
  const tipo = disposicion === 'attachment' ? 'application/octet-stream' : MIME[ext] || 'application/octet-stream';
  const simple = nombre.replace(/[^\w.-]/g, '_');
  return new Response(contenido, { headers: { 'Content-Type': tipo, 'Content-Disposition': `${disposicion}; filename="${simple}"; filename*=UTF-8''${encodeURIComponent(nombre)}`, 'X-Content-Type-Options': 'nosniff', 'Cache-Control': 'no-store' } });
}

async function abrir(env, q) {
  const ruta = q.get('doc'), exp = q.get('exp');
  const valido = env.CLAVE_ADMIN && permitido(ruta) && Number(exp) > Date.now() / 1000 && igual(q.get('f') || '', await firma(env, ruta, exp));
  if (!valido) return resp(403, { error: 'Enlace vencido o inválido: volvé a abrir Docs en la bitácora' });
  const ext = ruta.split('.').pop().toLowerCase();
  return leer(env, ruta, VER_EN_NAVEGADOR.includes(ext) ? 'inline' : 'attachment');
}

export async function onRequest({ request, env }) {
  try {
    const q = new URL(request.url).searchParams;
    if (request.method === 'GET' && q.get('doc')) return await abrir(env, q);
    if (request.method !== 'POST') return resp(405, { error: 'Método no permitido' });

    const cuerpo = await request.json();
    if (!env.CLAVE_ADMIN || !igual(cuerpo.clave || '', env.CLAVE_ADMIN)) return resp(401, { error: 'Clave inválida' });

    if (cuerpo.accion === 'docs' || cuerpo.accion === 'bajar') {
      if (!repoOk(cuerpo.repo)) return resp(400, { error: 'Repositorio inválido' });
      if (cuerpo.accion === 'docs') return await listar(env, cuerpo.repo);
      if (!rutaOk(cuerpo.repo, cuerpo.ruta)) return resp(400, { error: 'Ruta inválida' });
      return await leer(env, cuerpo.ruta, 'attachment');
    }

    const api = `https://api.github.com/repos/${repoDatos(env)}/contents/${RUTA}`;

    // Con la base D1 enlazada, el JSON de GitHub solo se usa para la importación inicial
    if (env.DB) {
      if (cuerpo.accion === 'listar') {
        await base.preparar(env.DB, async () => {
          const r = await fetch(`${api}?ref=${RAMA}`, { headers: cab(env, { Accept: 'application/vnd.github.raw+json' }) });
          if (!r.ok) throw new Error('GitHub respondió ' + r.status);
          return r.json();
        });
        return resp(200, await base.listar(env.DB));
      }
      if (cuerpo.accion === 'guardar' && cuerpo.proyecto?.id && cuerpo.proyecto.nombre) {
        await base.guardar(env.DB, cuerpo.proyecto);
        return resp(200, { ok: true });
      }
      if (cuerpo.accion === 'borrar' && cuerpo.id) {
        await base.borrar(env.DB, cuerpo.id);
        return resp(200, { ok: true });
      }
      return resp(400, { error: 'Datos inválidos' });
    }

    const meta = await fetch(`${api}?ref=${RAMA}`, { headers: cab(env) });
    if (!meta.ok) return resp(502, { error: 'GitHub respondió ' + meta.status });
    const m = await meta.json();
    if (cuerpo.accion === 'listar') return resp(200, deBase64(m.content));

    const { datos } = cuerpo;
    if (!datos || !Array.isArray(datos.proyectos)) return resp(400, { error: 'Datos inválidos' });

    const put = await fetch(api, {
      method: 'PUT', headers: cab(env, { 'Content-Type': 'application/json' }),
      body: JSON.stringify({ message: 'bitacora: actualizar proyectos', content: aBase64(JSON.stringify(datos, null, 2)), sha: m.sha, branch: RAMA })
    });
    if (!put.ok) return resp(502, { error: 'No se pudo guardar (GitHub ' + put.status + ')' });
    return resp(200, { ok: true });
  } catch {
    return resp(500, { error: 'Error del servidor' });
  }
}
