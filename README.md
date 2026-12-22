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
4. **Guardar** sube los cambios. Quedan guardados para todos.
5. Para modificar o borrar un proyecto, tocá **Editar** en su tarjeta. El botón **Borrar** está dentro de esa ventana y pide confirmación.
6. **Docs** muestra los documentos del proyecto (de `documentacion-central`). Cada documento se abre con un enlace común, así que funciona también en el celular y en la app instalada. El enlace dura 15 minutos; si vence, volvé a tocar **Docs**.

## Cómo funciona

- El frontend es HTML, CSS y JavaScript, sin build.
- Los datos están en un archivo JSON (`bitacora/proyectos.json`) dentro de otro repositorio de GitHub (por defecto `FABIOR1981/bd`).
- El navegador nunca habla directo con GitHub. Pasa por la Netlify Function `netlify/functions/bitacora.js`, que es la única que conoce el token y que verifica la contraseña de admin antes de guardar.

## Publicación en Netlify

Configurar estas variables de entorno en Netlify:

| Variable | Para qué sirve |
|---|---|
| `GITHUB_TOKEN` | Token de GitHub con permiso de lectura y escritura sobre el repositorio de datos. |
| `CLAVE_ADMIN` | Contraseña del modo admin. |
| `GITHUB_TOKEN_DOCUMENTACION_CENTRAL` | Token de GitHub con permiso de lectura sobre `FABIOR1981/documentacion-central`, de donde el botón **Docs** toma la documentación de cada proyecto (`<repo>/documentacion/`). Si no está, se usa `GITHUB_TOKEN`. |
| `GITHUB_REPO` | Opcional. Repositorio donde está el JSON. Si no se define, se usa `FABIOR1981/bd`. |

## Publicación en Cloudflare Pages

Proyecto de Pages conectado a este repositorio, sin comando de build y con la raíz como carpeta de salida. Se cargan los mismos secretos que en Netlify (el token de datos es `GITHUB_TOKEN_BASE_DATOS`). La función es `functions/api/bitacora.js`.

## Base de datos D1

Si el proyecto de Pages tiene una base D1 enlazada con el nombre `DB`, los datos se guardan ahí (`functions/_comun/base.js`). La primera vez que se abre crea las tablas e importa `bitacora/proyectos.json`. Sin el enlace, se sigue usando el JSON de GitHub. El botón **Exportar** (modo admin) descarga un respaldo.

## Estructura

```
index.html                     Página principal
css/estilos.css                Estilos
js/principal.js                Lógica de la página (listado, filtros, cifrado, modo admin)
netlify/functions/bitacora.js  Lee y guarda el JSON en GitHub
```
