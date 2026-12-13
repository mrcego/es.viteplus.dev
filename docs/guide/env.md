# Entorno

`vp env` gestiona entornos de Node.js y de gestores de paquetes tanto de forma global como por proyecto.

## Vista General

El modo gestionado está activado por defecto, por lo que `node`, `npm`, `npx`, `pnpm`, `pnpx`, `yarn`, `yarnpkg`, `bun`, `bunx`, `vpx` y los shims relacionados se resuelven a través de Vite+ y seleccionan la versión correcta para el proyecto actual.

La versión de Node.js del proyecto se resuelve a partir de estas fuentes, en orden de prioridad:

1. `.nvmrc` cuando no se declaran fuentes de mayor prioridad y ya existía un pin antes de la migración
2. El archivo `.node-version` (directorio actual o directorios padres)
3. `devEngines.runtime` en el `package.json` (el [estándar devEngines](https://docs.npmjs.com/cli/v11/configuring-npm/package-json#devengines))
4. `engines.node` en el `package.json`
5. El valor predeterminado global (`vp env default node`), luego la última versión LTS

El alias `lts` selecciona el lanzamiento LTS más reciente. El alias `latest` selecciona el lanzamiento estable más reciente, sea LTS o no, y omite versiones preliminares como `27.0.0-alpha.0.0.0`. Para usar una versión preliminar, especifica su versión exacta.

`devEngines.runtime` tiene mayor prioridad que `engines.node` porque declara el requisito del entorno de desarrollo, mientras que `engines.node` es un rango de soporte orientado al consumidor. `vp env doctor` advierte cuando las fuentes declaradas entran en conflicto.

`devEngines.runtime.version` acepta únicamente versiones y rangos semver, al igual que npm y pnpm. Alias como `lts/*` y `latest` funcionan en `.node-version`, `.nvmrc` y argumentos de la CLI, pero no en este campo. Cuando este campo selecciona la versión de Node.js, un alias hace que el comando falle con el valor predeterminado `onFail` (`error`) o `download`. Con `warn` o `ignore`, Vite+ omite la entrada y comprueba las siguientes fuentes. Cuando un `.node-version` válido en el mismo directorio selecciona la versión, un alias en este campo solo produce una advertencia, y ninguna advertencia cuando su `onFail` es `ignore`. Para fijar la versión LTS actual allí, ejecuta `vp env pin lts`.

::: tip Usar pnpm con la administración de entornos de ejecución de Vite+
pnpm también puede administrar el entorno de ejecución declarado en `devEngines.runtime`. Cuando tanto pnpm como Vite+ administran Node.js, pueden descargar la misma versión por separado o seleccionar versiones diferentes, causando un comportamiento inconsistente entre comandos.

Si tu proyecto utiliza Vite+ para administrar las versiones de Node.js y pnpm, añade estas configuraciones al `pnpm-workspace.yaml` del proyecto (pnpm 11+):

```yaml
runtimeOnFail: ignore
pmOnFail: ignore
```

[`runtimeOnFail`](https://pnpm.io/settings/cli#runtimeonfail) desactiva la administración automática de entornos declarados por parte de pnpm. [`pmOnFail`](https://pnpm.io/settings/cli#pmonfail) evita que pnpm cambie a la versión del gestor de paquetes declarada en `package.json`. Haz commit de estas opciones para que el proyecto comparta la misma política.

`runtimeOnFail: ignore` también afecta a otros entornos declarados, incluidos Bun y Deno. Si el proyecto depende de pnpm para administrarlos, tenlo en cuenta antes de habilitar esta opción. Cambiar un proyecto existente a esta política puede modificar entradas del runtime en `pnpm-lock.yaml` en la siguiente instalación; revisa y haz commit de esos cambios junto con la configuración.
:::

Cuando un proyecto declara `packageManager` (o `devEngines.packageManager`) en `package.json`, los shims de los gestores de paquetes correspondientes también utilizan esa versión. Por ejemplo, `packageManager: "npm@10.9.4"` hace que tanto `npm` como `npx` se ejecuten mediante npm 10.9.4.

Cuando `devEngines.packageManager` declara un rango de versiones de pnpm, Vite+ selecciona la versión que `pnpm-lock.yaml` fija dentro de ese rango, porque pnpm cambia a esa versión al iniciar. pnpm 11+ la registra en el documento `env` al inicio del lockfile (`importers["."].packageManagerDependencies.pnpm`). Cuando `lockfileDir` o `--lockfile-dir` mueve el lockfile, Vite+ lo lee desde ese directorio. El lockfile corresponde al proyecto en el que pnpm ejecuta el comando: `pnpm --dir docs install` selecciona la versión para el proyecto en `docs`, y `--ignore-workspace` convierte un paquete del workspace en un proyecto independiente.

Vite+ ignora el lockfile cuando pnpm no cambia de versión:

- `pmOnFail`, o el `onFail` de la entrada de `devEngines`, no es `download`.
- `lockfile` es `false`, como ocurre con `--no-lockfile`.
- `PNPM_CONFIG_MANAGE_PACKAGE_MANAGER_VERSIONS` es `false`.
- El comando es uno que pnpm ejecuta con la versión que lo inició, como `pnpm dlx`, una instalación global o `pnpm config get` sin `--location project`.

Vite+ lee `pmOnFail`, `lockfile` y `lockfileDir` desde las mismas fuentes que pnpm, en el orden de prioridad de pnpm: la línea de comandos, las variables de entorno `PNPM_CONFIG_*` y luego `pnpm-workspace.yaml`. `pmOnFail` también proviene del `config.yaml` global de pnpm, que tiene la menor prioridad. La línea de comandos corresponde a la del shim de `pnpm`, la de un comando `vp` como `vp install --no-lockfile` o la del comando pnpm que ejecuta `vp env exec --node <version>`. Las opciones después del nombre de un script pertenecen al script: `pnpm build --dir ../dist` y `pnpm run build --dir ../dist` usan el pnpm del proyecto actual. Sin un lockfile utilizable, Vite+ selecciona la versión instalada más alta que satisfaga el rango y, en su defecto, el lanzamiento más reciente que lo cumpla.

Una selección de proyecto aplica únicamente a sus shims correspondientes. Por ejemplo, pnpm controla `pnpm`, `pnpx`, `pn` y `pnx`; invocar `npm` aún resuelve npm de forma independiente. Sin una selección de proyecto coincidente, un shim nombrado usa su versión predeterminada configurada y, de lo contrario, usa la última versión sin preguntar. El shim de npm recurre al npm incluido con Node. `vp env use npm` selecciona la última versión de npm independiente para la shell actual cuando no se ha configurado ninguna versión de proyecto ni valor predeterminado global.

Las especificaciones de gestores de paquetes siguen el orden de npm: primero una versión exacta, luego un rango semver y después una etiqueta de distribución (dist-tag). `default` es un alias de `latest`, excepto para npm, donde selecciona el `npm` en `PATH`.

::: details Caché de etiquetas de distribución (dist-tag)
Cuando se resuelve una etiqueta de distribución del gestor de paquetes como `latest` o `latest-10`, incluido un shim nombrado que recurre a la última versión, la versión resuelta se almacena en caché durante una hora. Una caché caducada sigue estando disponible cuando no se puede acceder al registro. Los registros distintos de `https://registry.npmjs.org` que tienen credenciales en `.npmrc` se consultan en cada resolución, porque sus respuestas pueden diferir entre usuarios.
:::

`pn` ejecuta el mismo binario gestionado que `pnpm`, y `pnx` ejecuta el mismo binario gestionado que `pnpx` (`pnpm dlx`). Estos alias también funcionan con versiones gestionadas de pnpm anteriores a v11.

Una instalación nueva utiliza el diseño de plataforma dividido por defecto. En Unix, Vite+ almacena los runtimes administrados y los archivos relacionados en `~/.local/share/vite-plus`. Almacena los scripts de configuración en `~/.config/vite-plus` y los enlaces binarios (shims) en `~/.local/bin`. En Windows, estos van en `%LOCALAPPDATA%\vite-plus\data`, `%LOCALAPPDATA%\vite-plus\config` y `%LOCALAPPDATA%\vite-plus\bin`.

Configura `VP_HOME` para anular la raíz de datos (por ejemplo, en entornos CI o compartidos). Consulta el [CLI Global](/guide/global-cli#variables-de-instalacion) para ver el diseño del directorio y todas las opciones de ruta.

Vite+ respeta los estándares `XDG_DATA_HOME` y `XDG_CONFIG_HOME` en Unix.

## Modos de Operación

Los shims de Vite+ operan en uno de dos modos:

### Modo Gestionado (Predeterminado)

Los shims resuelven las versiones de Node.js y del gestor de paquetes a través de Vite+. Si la versión requerida no está instalada localmente, Vite+ la descarga automáticamente.

El modo gestionado es el comportamiento predeterminado después de instalar Vite+. Puedes activarlo explícitamente con:

```bash
vp env on
```

### Modo Primero el Sistema (System-First)

Los shims buscan en tu `PATH` un ejecutable del sistema fuera del directorio de shims de Vite+. Si se encuentra uno, se utiliza directamente. Las versiones administradas por Vite+ solo se utilizan como respaldo si no hay ninguna instalación del sistema disponible.

```bash
vp env off
```

Esto cambia ambos componentes al modo primero el sistema. Vite+ prefiere las herramientas del sistema y recurre a instalaciones gestionadas como alternativa. Las configuraciones mixtas se componen: los lanzadores de gestores de paquetes que buscan Node.js a través de PATH reciben el runtime seleccionado por el modo de Node.

El uso de `pm` registra el modo seleccionado para todos los gestores de paquetes actualmente compatibles y reemplaza sus elecciones individuales. Un `on` o `off` sin alcance hace lo mismo a la vez que cambia Node.js.

## Comandos

### Configuración

- `vp env setup` crea los shims de herramientas y escribe scripts de configuración de shell.
- `vp env setup --refresh` recrea los shims de Vite+ y regenera los scripts de configuración de shell utilizando tus preferencias guardadas.
- `vp env on` / `vp env off` cambia entre el modo gestionado por Vite+ y el modo primero el sistema; añade `node`, `pm`, `npm`, `pnpm`, `yarn` o `bun` para acotar el cambio.
- `vp env print` imprime la configuración de PATH para ambos componentes; añade un selector para imprimir uno.

Las actualizaciones actualizan la configuración automáticamente. Abre una nueva terminal o recarga tu script de configuración de shell después.

#### Completado de shell

La CLI global admite completado con Tab en Bash, Zsh, Fish, Nushell y PowerShell. Ejecuta `vp env setup` y sigue las instrucciones de configuración del shell que imprime para habilitarlo. Presiona Tab para completar comandos, o nombres de tareas del proyecto después de `vp run` y `vpr`.

- **Zsh**: Ejecuta `autoload -Uz compinit; compinit` antes de cargar el script de configuración si tu shell no ha inicializado el completado.
- **Nushell**: El completado requiere `fish` en `PATH`. Usa Nushell 0.112.1 o posterior; consulta [Versión de Nushell](/guide/global-cli#version-de-nushell).

### Gestión de Versiones

- `vp env default` muestra el valor predeterminado global de Node.js y la versión de cada gestor de paquetes configurado. Las versiones solas configuran Node.js; las especificaciones calificadas como `pnpm@10.18.0` configuran el shim predeterminado de ese gestor de paquetes sin reemplazar los predeterminados de Bun, Yarn o npm. `--unset` borra todos los valores predeterminados a menos que se acote.
- `vp env default <version>` instala las versiones seleccionadas antes de guardarlas, de modo que una descarga fallida deja sin cambios los valores predeterminados anteriores. Usa `--no-install` para guardar los valores predeterminados y descargarlos en el primer uso.
- `vp env default <lts|latest>` y las etiquetas de distribución del gestor de paquetes como `pnpm@latest` o `pnpm@latest-10` se vuelven a resolver en cada uso, por lo que el valor predeterminado sigue a la etiqueta, incluyendo las nuevas versiones mayores para `latest`. Otras versiones y rangos, como `24` o `pnpm@10`, se resuelven a una versión exacta cuando se configuran.
- `vp env pin` muestra o escribe fijaciones del proyecto. Las fijaciones de Node.js utilizan el directorio actual. Las fijaciones del gestor de paquetes utilizan el `package.json` de la raíz del workspace, o el `package.json` del proyecto actual fuera de un workspace. Fijar ambos componentes puede actualizar dos archivos diferentes.

  Los campos existentes en `.node-version` y `packageManager` de nivel superior se siguen actualizando para mantener la compatibilidad. Un `.nvmrc` existente se actualiza cuando es la fuente efectiva de Node en el directorio actual. Sus comentarios y demás contenido que no sea la versión se conservan. De lo contrario, Vite+ escribe la entrada coincidente en `devEngines`.

  Vite+ solicita confirmación antes de cambiar una fijación existente cuando `stdin` es una terminal. Con `stdin` no terminal o `--force`, actualiza la fijación sin esperar una respuesta.

  Usa `--target node-version`, `--target nvmrc`, `--target dev-engines` o `--target package-manager` para elegir la fuente de fijación explícitamente. Esto no cambia el directorio del proyecto. La salida del gestor de paquetes muestra la ruta del archivo relativa al directorio de trabajo actual y el campo que se actualizó, o el objetivo antes de una confirmación de sobrescritura existente. Fijar en un directorio secundario no modifica un `.nvmrc` heredado.

- `vp env unpin` (alias de `vp env pin --unpin`) elimina ambas fijaciones efectivas de forma predeterminada. Agrega un selector para eliminar una. La eliminación de Node.js utiliza el directorio actual. La eliminación del gestor de paquetes utiliza el manifiesto de la raíz del workspace, o el manifiesto del proyecto actual fuera de un workspace. `--target` selecciona la fuente de fijación dentro de ese ámbito. La salida identifica el campo del gestor de paquetes eliminado o los campos comprobados cuando no se encuentra ninguna fijación coincidente. Las declaraciones de menor prioridad no se eliminan.
- `vp env use` activa el entorno completo del proyecto. Las especificaciones explícitas sobrescriben los componentes seleccionados; `--unset` borra ambos a menos que se acote.
- `vp env install` instala el entorno resuelto completo, un componente seleccionado o especificaciones explícitas.
- `vp env uninstall` elimina la versión de Node.js resuelta a partir de una versión o selector explícito, como `22` o `lts`. Los gestores de paquetes requieren una versión exacta calificada, como `pnpm@10.18.0`.
- `vp env clean` elimina los runtimes de Node.js no utilizados y todos los gestores de paquetes descargados. Limpiar Node.js también elimina las descargas parciales dejadas por instalaciones interrumpidas.
- `vp env exec` ejecuta un comando con una versión específica de Node.js o del gestor de paquetes.
- `vp node` utiliza el entorno de ejecución de Node.js resuelto y expone la ruta del gestor de paquetes seleccionado a los procesos secundarios. Ejecuta Node.js tal cual, por lo que los archivos TypeScript solo reciben el stripping de tipos de Node.js; [`vpx <archivo>`](/guide/vpx#ejecutar-scripts) los ejecuta en el mismo entorno de ejecución con soporte completo de TypeScript.

### Inspección

- `vp env current` muestra el entorno resuelto actual.
- `vp env which` muestra la ruta del binario resuelto.
- `vp env list` muestra todas las versiones administradas localmente, incluidas las descargas de Node.js y pnpm de la [instalación de la CLI global](/guide/global-cli#instalacion). Usa un selector como `vp env list node` para acotar la salida.
- `vp env list-remote` lista las versiones remotas disponibles.
- `vp env doctor` ejecuta diagnósticos del entorno. Agrega `node` para enfocarte en Node.js, `pm` para todos los gestores de paquetes, o `npm`, `pnpm`, `yarn` o `bun` para un gestor de paquetes específico.

## Fijar Versiones del Proyecto

Fija la versión de Node.js para un proyecto:

```bash
vp env pin 22                  # Escribe 22.x.x en .node-version
vp env pin 22.12.0             # Escribe 22.12.0 exacto en .node-version
vp env pin --target dev-engines 22 # Escribe en devEngines.runtime en package.json
vp env pin --target engines 22 # Escribe en engines.node en package.json
```

Fija versiones de gestores de paquetes:

```bash
vp env pin pnpm@10             # Escribe la última versión 10 en packageManager
vp env pin pnpm@10.18.0        # Escribe la versión exacta en packageManager
vp env pin --target dev-engines pnpm@10 # Escribe en devEngines.packageManager
```

Desfijar versiones:

```bash
vp env unpin                   # Elimina .node-version
vp env unpin --target all      # Elimina .node-version y declaraciones en package.json
vp env unpin pnpm              # Elimina la declaración de pnpm en package.json
```

## Ejemplos Rápidos

```bash
# Configuración
vp env setup                  # Crear shims de Node.js y gestores de paquetes
vp env on                     # Usar Node.js y gestores de paquetes gestionados por Vite+
vp env print                  # Imprimir fragmento de shell para esta sesión

# Fijar versiones
vp env pin 22                 # Fijar Node.js a la versión 22 para este proyecto
vp env pin pnpm@10            # Fijar pnpm a la versión 10 para este proyecto
vp env unpin                  # Desfijar la versión de Node.js

# Gestión
vp env install 22             # Instalar Node.js 22
vp env default 22             # Establecer la versión global de Node.js
vp env default pnpm@10        # Establecer la versión global de pnpm
vp env use 20 pnpm@10         # Anular ambos componentes para esta shell
vp env use --unset pm         # Eliminar todas las versiones de gestores de paquetes de la sesión

# Gestionar (global)
vp env default lts            # Usar siempre la última LTS, incluyendo nuevos majors
vp env default node@24        # Fijar el Node.js por defecto a una versión exacta
vp env default pnpm@10        # Fijar el pnpm por defecto a una versión exacta         # Eliminar solo la anulación de sesión del gestor de paquetes
vp env clean                  # Eliminar versiones no utilizadas

# Inspección
vp env current                # Mostrar el entorno resuelto actual
vp env current --json         # Salida JSON para automatización
vp env which node             # Mostrar qué binario de node se usará
vp env which npx              # Mostrar el alias del gestor de paquetes fijado
vp env list                   # Mostrar cada componente instalado localmente
vp env list node              # Mostrar solo instalaciones de Node.js
vp env list-remote --lts      # Listar solo versiones LTS de Node.js

# Ejecución
vp env exec --node lts --package-manager pnpm@10 pnpm install
vp env exec node -v           # Usar modo shim con resolución automática de versiones
vp node script.js             # Atajo: ejecutar un script de Node.js con la versión resuelta
vp node -e "console.log(1+1)" # Atajo: reenviar cualquier flag o argumento de node
```

## Salida JSON

La salida JSON para `current`, `list` y `list-remote` está organizada por componente. `current --json` devuelve objetos hermanos `node` y `package_manager`:

```json
{
  "node": {
    "version": "22.0.0",
    "source": "devEngines.runtime",
    "source_path": "/project/package.json",
    "project_root": "/project",
    "bin_path": "/home/.vite-plus/js_runtime/node/22.0.0/bin/node",
    "installed": true,
    "mode": "managed"
  },
  "package_manager": {
    "name": "pnpm",
    "version": "10.18.0",
    "source": "packageManager",
    "source_path": "/project/package.json",
    "project_root": "/project",
    "bin_paths": {
      "pnpm": "/home/.vite-plus/package_manager/pnpm/10.18.0/pnpm/bin/pnpm",
      "pnpx": "/home/.vite-plus/package_manager/pnpm/10.18.0/pnpm/bin/pnpx"
    },
    "installed": true,
    "mode": "managed"
  }
}
```

`list --json` y `list-remote --json` agrupan las versiones por componente. Este ejemplo muestra `vp env list --json` después de una instalación nueva.

```json
{
  "node": [{ "version": "24.24.0", "current": false, "default": false }],
  "package_managers": {
    "bun": [],
    "npm": [],
    "pnpm": [{ "version": "10.34.10", "current": false, "default": false }],
    "yarn": []
  }
}
```

En `vp env list --json`, `current` marca la versión que Vite+ seleccionaría en modo gestionado. En [modo primero el sistema](#modo-primero-el-sistema-system-first), ejecuta `vp env current --json` para ver si Vite+ usa una versión distinta de `PATH`. El indicador `default` marca el valor predeterminado configurado. La lista no registra cómo se instaló cada versión.

Para comprobar si las herramientas seleccionadas están instaladas, lee `node.installed` y `package_manager.installed` en `vp env current --json`. Si no hay ningún gestor de paquetes seleccionado, la salida omite `package_manager`. Usa `vp env current pnpm --json` para comprobar el shim de `pnpm` directamente.

Los selectores omiten los campos de nivel superior o las familias de gestores de paquetes no seleccionados. El listado del registro es todo-o-error: Vite+ no imprime ningún resultado parcial cuando falla cualquier solicitud al registro seleccionado.

## Espejo Personalizado de Node.js

Establece `VP_NODE_DIST_MIRROR` para usar un espejo para búsquedas y descargas de versiones de Node.js. La URL predeterminada depende de tu plataforma.

- macOS, Windows y Linux con glibc usan `https://nodejs.org/dist`.
- Linux con musl usa `https://unofficial-builds.nodejs.org/download/release`.

```bash
export VP_NODE_DIST_MIRROR="https://custom-mirror.example.com/nodejs"
```

Para reglas de firewall, consulta [Hosts de Red](/guide/global-cli#hosts-de-red).

## Verificación de Firma de Node.js

Al instalar Node.js desde la distribución oficial `nodejs.org`, Vite+ descarga el archivo `SHASUMS256.txt.asc` firmado con PGP y lo verifica contra las claves de lanzamiento de Node.js integradas antes de confiar en cualquier suma de verificación. Esto protege contra un `SHASUMS256.txt` manipulado emparejado con un archivo malicioso coincidente. La suma de verificación SHA-256 del archivo descargado siempre se verifica después.

Si falla la descarga de `SHASUMS256.txt.asc`, por ejemplo porque un proxy la bloquea, Vite+ descarga `SHASUMS256.txt` y su firma separada `SHASUMS256.txt.sig` del mismo directorio de lanzamiento y los verifica con las mismas claves. Si ninguno de los archivos firmados se descarga, la instalación se detiene y lista cada archivo fallido con su estado HTTP o error de red. Permite estos archivos en las reglas de tu proxy, o establece `VP_NODE_DIST_MIRROR` a un espejo de confianza. Una firma inválida detiene la instalación de inmediato: Vite+ no prueba el otro archivo ni recurre a la verificación solo por suma de verificación.

Los espejos personalizados (`VP_NODE_DIST_MIRROR`) que publican únicamente el archivo plano `SHASUMS256.txt` recurren a la verificación solo por suma de verificación. Un espejo que sí publica un `.asc` mantiene la verificación de su firma, y una firma inválida produce un error crítico.

Si un problema futuro de llaves o certificados bloquea las descargas, establece `VP_NODE_SKIP_SIGNATURE_VERIFY` para omitir temporalmente la verificación PGP. La suma de verificación SHA-256 sigue verificándose, y Vite+ imprime una advertencia cuando se omite la comprobación de firma.

## Reemplazar nvm o fnm

`vp env` puede reemplazar a [nvm](https://github.com/nvm-sh/nvm) y [fnm](https://github.com/Schniz/fnm) para la gestión de versiones de Node.js. Lee los archivos de versión que utilizan esas herramientas, por lo que los proyectos existentes no requieren cambios. Los comandos de `vp env` no ejecutan Node.js por sí mismos, de modo que los proyectos que usan versiones anteriores, como Node.js 16 o 18, también funcionan.

### Similitudes entre nvm o fnm y Vite+

- Los archivos `.nvmrc` y `.node-version` funcionan tal como están. Vite+ también lee `engines.node` y `devEngines.runtime` en `package.json`. Consulta la [Vista General](#vista-general) para ver el orden de estas fuentes.
- Un archivo `.nvmrc` puede contener una versión exacta como `18.20.8` o `v18.20.8`, una versión mayor como `18`, un alias LTS como `lts/*` o `lts/hydrogen`, o `node` para el lanzamiento más reciente. Vite+ ignora `system`, `default` e `iojs`, y luego comprueba la siguiente fuente.
- No necesitas un hook de cambio de directorio, como `fnm env --use-on-cd` o un script de uso automático de nvm. Los shims de `node`, `npm` y `npx` seleccionan la versión del directorio actual cada vez que se ejecutan. Un editor o un script obtiene la misma versión cuando el directorio de shims está en su `PATH`.
- Cuando un shim necesita una versión que no está instalada, Vite+ la instala. Para instalar una versión por adelantado, usa `vp env install`.

### Equivalentes de Comandos

| Tarea                                     | nvm                       | fnm                               | Vite+                               |
| ----------------------------------------- | ------------------------- | --------------------------------- | ----------------------------------- |
| Instalar una versión                      | `nvm install 18`          | `fnm install 18`                  | `vp env install 18`                 |
| Usar una versión en la shell actual       | `nvm use 18`              | `fnm use 18`                      | `vp env use 18`                     |
| Definir la versión predeterminada         | `nvm alias default 18`    | `fnm default 18`                  | `vp env default 18`                 |
| Fijar la versión del proyecto             | Editar `.nvmrc`           | Editar `.node-version`            | `vp env pin 18`                     |
| Mostrar la versión actual                 | `nvm current`             | `fnm current`                     | `vp env current`                    |
| Listar versiones instaladas               | `nvm ls`                  | `fnm list`                        | `vp env list node`                  |
| Listar versiones disponibles              | `nvm ls-remote`           | `fnm list-remote`                 | `vp env list-remote node`           |
| Ejecutar un comando con una versión       | `nvm exec 18 node app.js` | `fnm exec --using=18 node app.js` | `vp env exec --node 18 node app.js` |
| Mostrar la ruta de `node`                 | `nvm which current`       |                                   | `vp env which node`                 |
| Desinstalar una versión                   | `nvm uninstall 16.20.2`   | `fnm uninstall 16.20.2`           | `vp env uninstall 16.20.2`          |

`vp env use` cambia únicamente la shell actual y requiere la configuración de shell de `vp env setup`. En el Símbolo del sistema (Command Prompt), usa `vp-use` en su lugar. Consulta [Configuración](#configuracion).

`vp env pin` actualiza un archivo `.nvmrc` o `.node-version` existente. Consulta [Gestión de Versiones](#gestion-de-versiones) para conocer los demás destinos de fijación.

### Migrar desde nvm o fnm

1. Instala la CLI global de Vite+. Consulta [Instalación en la CLI Global](/guide/global-cli#instalacion).
2. Asegúrate de que Vite+ administre Node.js:

   ```bash
   vp env on node
   ```

3. Elimina las líneas que cargan nvm o fnm de tu perfil de shell, como `~/.zshrc`, `~/.bashrc` o `$PROFILE` en PowerShell. Esas líneas colocan el `node` de nvm o fnm antes de los shims de Vite+ en `PATH`. Por ejemplo:

   ```bash
   # nvm
   export NVM_DIR="$HOME/.nvm"
   [ -s "$NVM_DIR/nvm.sh" ] && \. "$NVM_DIR/nvm.sh"

   # fnm
   eval "$(fnm env --use-on-cd)"
   ```

4. Abre una nueva terminal y ejecuta `vp env doctor node`. En su sección `PATH`, la línea de `node` debe mostrar el shim de Vite+. Una advertencia como `node ~/.nvm/... (not vp shim)` significa que otro `node` sigue apareciendo primero.
5. En cada proyecto, ejecuta `node -v` para comprobar la versión seleccionada.
6. Vuelve a instalar las herramientas de línea de comandos globales que necesites con [`vp install -g`](/guide/package-management/global-packages). Los paquetes que instalaste con `npm install -g` bajo nvm o fnm permanecen en los directorios de esas herramientas.
7. Después de comprobar tus proyectos, puedes desinstalar nvm o fnm.

### Versiones Anteriores de Node.js

`vp env` puede instalar una versión de Node.js siempre que el proyecto Node.js publique un binario para tu sistema operativo y arquitectura de CPU.

Los gestores de paquetes y otras herramientas que ejecutes mantienen sus propios requisitos de Node.js.
