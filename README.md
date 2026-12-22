# Bitácora de proyectos

Página para llevar el registro de proyectos propios. Para cada uno guarda en qué fase está, una descripción, el link al sitio publicado y el repositorio de GitHub.

## Documentación

El manual de usuario está en [documentacion-central](https://github.com/FABIOR1981/documentacion-central/tree/main/bitacora-proyectos/documentacion) ([PDF](https://github.com/FABIOR1981/documentacion-central/blob/main/bitacora-proyectos/documentacion/MANUAL_USUARIO.pdf)). También se puede consultar desde la bitácora de proyectos.

## Funcionalidades

- **Listado de proyectos** con nombre, descripción, fase, link al sitio y link al repositorio.
- **Filtro por fase**: En producción, En desarrollo, Prototipo, En pausa e Idea. Cada filtro muestra cuántos proyectos tiene.
- **Orden** por nombre, ascendente o descendente.
- **Modo admin** protegido con contraseña, para crear, editar y borrar proyectos.
- **Repositorios privados**: si un proyecto se marca como privado, la dirección del repositorio se guarda cifrada (AES-GCM con clave derivada por PBKDF2), así que solo se ve en modo admin.
- Tema claro / oscuro.

## Cómo se usa

1. Abrí la página. Sin iniciar sesión, cualquiera puede ver los proyectos.
2. Para editar, tocá **Admin** e ingresá la contraseña.
3. Con **+ Nuevo** agregás un proyecto: nombre, descripción, repositorio, URL del sitio, fase y si el repositorio es privado.
4. **Guardar** graba los cambios. Quedan guardados para todos.
5. Para modificar o borrar un proyecto, tocá **Editar** en su tarjeta. El botón **Borrar** está dentro de esa ventana y pide confirmación.
6. **Docs** muestra los documentos del proyecto (de `documentacion-central`). Cada documento se abre con un enlace común, así que funciona también en el celular y en la app instalada. El enlace dura 15 minutos; si vence, volvé a tocar **Docs**.

## Cómo funciona

- El frontend es HTML, CSS y JavaScript, sin build.
- Los datos están en Cloudflare D1, enlazada al proyecto de Pages con el nombre `DB` (`db/esquema.sql`).
- La función `functions/api/bitacora.js` verifica la contraseña antes de leer o guardar. GitHub se usa para leer los documentos de `documentacion-central` y, en modo Admin, para avisar qué repos ya no existen (la tarjeta muestra "Repo no encontrado"; no se borra nada).

## Publicación en Cloudflare Pages

Proyecto de Pages conectado a este repositorio, sin comando de build y con la raíz como carpeta de salida.

| Secreto | Para qué sirve |
|---|---|
| `CLAVE_ADMIN` | Contraseña de acceso. |
| `GITHUB_TOKEN_DOCUMENTACION_CENTRAL` | Lectura de `documentacion-central`. Si no está, se usa `GITHUB_TOKEN_BASE_DATOS`. |
| `GITHUB_TOKEN_REPOS` | Opcional. Token con permiso Metadata (lectura) sobre todos los repos, para detectar los eliminados o renombrados. Sin él no se revisa. |

## Estructura

```
index.html                  Página principal
css/estilos.css             Estilos
js/principal.js             Listado, filtros, cifrado y modo admin
functions/api/bitacora.js   Acceso, datos y documentos
functions/_comun/base.js    Consultas a D1
db/esquema.sql              Tablas y fases
```
