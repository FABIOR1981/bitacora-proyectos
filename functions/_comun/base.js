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

export async function listar(db) {
  const { results } = await db.prepare(
    `SELECT p.*, f.clave AS fase FROM proyectos p JOIN fases f ON f.id = p.fase_id ORDER BY p.rowid`
  ).all();
  return {
    verificador: await leerVerificador(db),
    proyectos: results.map(({ fase_id, repo_cifrado, url_cifrado, privado, ...p }) => ({
      ...p, privado: !!privado, repoCifrado: repo_cifrado, urlCifrado: url_cifrado
    }))
  };
}

export const guardar = (db, proyecto) => guardarSentencia(db, proyecto).run();
export const borrar = (db, id) => db.prepare(`DELETE FROM proyectos WHERE id = ?`).bind(id).run();
