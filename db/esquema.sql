CREATE TABLE IF NOT EXISTS fases (id INTEGER PRIMARY KEY, clave TEXT NOT NULL UNIQUE, nombre TEXT NOT NULL);

CREATE TABLE IF NOT EXISTS etiquetas (id INTEGER PRIMARY KEY, nombre TEXT NOT NULL UNIQUE);

CREATE TABLE IF NOT EXISTS proyectos (
    id TEXT PRIMARY KEY, nombre TEXT NOT NULL, nombre_fantasia TEXT, descripcion TEXT,
    fase_id INTEGER NOT NULL REFERENCES fases(id), grupo TEXT, privado INTEGER NOT NULL DEFAULT 0,
    repo_cifrado TEXT, url TEXT, url_cifrado TEXT, docs TEXT);

CREATE TABLE IF NOT EXISTS proyecto_etiqueta (
    proyecto_id TEXT NOT NULL REFERENCES proyectos(id) ON DELETE CASCADE,
    etiqueta_id INTEGER NOT NULL REFERENCES etiquetas(id) ON DELETE CASCADE,
    PRIMARY KEY (proyecto_id, etiqueta_id));

CREATE TABLE IF NOT EXISTS ajustes (clave TEXT PRIMARY KEY, valor TEXT NOT NULL);

INSERT OR IGNORE INTO fases (id, clave, nombre) VALUES
  (1, 'produccion', 'En producción'),
  (2, 'desarrollo', 'En desarrollo'),
  (3, 'prototipo', 'Prototipo'),
  (4, 'pausa', 'En pausa'),
  (5, 'idea', 'Idea');
