const FASES = [
  ['produccion', 'En producción'],
  ['desarrollo', 'En desarrollo'],
  ['prototipo', 'Prototipo'],
  ['pausa', 'En pausa'],
  ['idea', 'Idea']
];

const ESQUEMA = [
  `CREATE TABLE IF NOT EXISTS fases (id INTEGER PRIMARY KEY, clave TEXT NOT NULL UNIQUE, nombre TEXT NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS etiquetas (id INTEGER PRIMARY KEY, nombre TEXT NOT NULL UNIQUE)`,
  `CREATE TABLE IF NOT EXISTS proyectos (
    id TEXT PRIMARY KEY, nombre TEXT NOT NULL, nombre_fantasia TEXT, descripcion TEXT,
    fase_id INTEGER NOT NULL REFERENCES fases(id), grupo TEXT, privado INTEGER NOT NULL DEFAULT 0,
    repo_cifrado TEXT, url TEXT, url_cifrado TEXT, docs TEXT)`,
  `CREATE TABLE IF NOT EXISTS proyecto_etiqueta (
    proyecto_id TEXT NOT NULL REFERENCES proyectos(id) ON DELETE CASCADE,
    etiqueta_id INTEGER NOT NULL REFERENCES etiquetas(id) ON DELETE CASCADE,
    PRIMARY KEY (proyecto_id, etiqueta_id))`,
  `CREATE TABLE IF NOT EXISTS ajustes (clave TEXT PRIMARY KEY, valor TEXT NOT NULL)`
];

const COLUMNAS = ['id', 'nombre', 'nombre_fantasia', 'descripcion', 'grupo', 'privado', 'repo_cifrado', 'url', 'url_cifrado', 'docs'];

function guardarSentencia(db, p) {
  const valores = [p.id, p.nombre, p.nombre_fantasia, p.descripcion, p.grupo, p.privado ? 1 : 0, p.repoCifrado, p.url, p.urlCifrado, p.docs].map(v => v ?? '');
  const columnas = [...COLUMNAS, 'fase_id'];
  return db.prepare(
    `INSERT INTO proyectos (${columnas.join(', ')})
     VALUES (${COLUMNAS.map(() => '?').join(', ')}, COALESCE((SELECT id FROM fases WHERE clave = ?), 2))
     ON CONFLICT(id) DO UPDATE SET ${columnas.slice(1).map(c => `${c} = excluded.${c}`).join(', ')}`
  ).bind(...valores, p.fase ?? '');
}

const leerVerificador = db => db.prepare(`SELECT valor FROM ajustes WHERE clave = 'verificador'`).first('valor');

// La primera vez crea las tablas y trae lo que había en el JSON de GitHub
export async function preparar(db, leerJson) {
  await db.batch(ESQUEMA.map(sql => db.prepare(sql)));
  if (await leerVerificador(db) !== null) return;

  const { verificador, proyectos } = await leerJson();
  // En un solo batch: si algo falla no queda una importación a medias
  await db.batch([
    ...FASES.map(([clave, nombre], i) => db.prepare(`INSERT OR IGNORE INTO fases (id, clave, nombre) VALUES (?, ?, ?)`).bind(i + 1, clave, nombre)),
    ...proyectos.map(p => guardarSentencia(db, p)),
    db.prepare(`INSERT OR IGNORE INTO ajustes (clave, valor) VALUES ('verificador', ?)`).bind(verificador)
  ]);
}

export async function listar(db) {
  const { results } = await db.prepare(
    `SELECT p.*, f.clave AS fase FROM proyectos p JOIN fases f ON f.id = p.fase_id ORDER BY p.rowid`
  ).all();
  return {
    base: 'd1',
    verificador: await leerVerificador(db),
    proyectos: results.map(({ fase_id, repo_cifrado, url_cifrado, privado, ...p }) => ({
      ...p, privado: !!privado, repoCifrado: repo_cifrado, urlCifrado: url_cifrado
    }))
  };
}

export const guardar = (db, proyecto) => guardarSentencia(db, proyecto).run();
export const borrar = (db, id) => db.prepare(`DELETE FROM proyectos WHERE id = ?`).bind(id).run();
