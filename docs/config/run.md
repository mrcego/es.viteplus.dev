# Configuración de Ejecución (Run)

Puedes configurar Vite Task bajo el campo `run` en `vite.config.ts`. Consulta [`vp run`](/guide/run) para aprender más sobre la ejecución de scripts y tareas con Vite+.

`vp run` lee los ajustes de `run` que exportas, incluidos los ajustes devueltos por una función de configuración asíncrona. Los hooks de plugins de Vite no pueden agregar ni modificar tareas. Si un plugin define tus tareas, muévelas a `run.tasks`.

<!-- prettier-ignore -->
```ts [vite.config.ts]
import { defineConfig } from 'vite-plus';

export default defineConfig({
  run: {
    enablePrePostScripts: true,
    cache: {
      /* ... */
    },
    tasks: {
      /* ... */
    },
  },
});
```

## `run.enablePrePostScripts`

- **Tipo:** `boolean | { env?: string[], untrackedEnv?: string[], input?: Array<...>, output?: Array<...> }`
- **Por defecto:** `true`

Indica si se deben ejecutar automáticamente los scripts `preX`/`postX` de `package.json` como hooks de ciclo de vida cuando se ejecuta el script `X`.

Cuando está habilitado (por defecto), ejecutar un script como `test` ejecutará automáticamente `pretest` antes y `posttest` después, si existen en el `package.json`.

```ts [vite.config.ts]
export default defineConfig({
  run: {
    enablePrePostScripts: false, // Desactivar hooks de ciclo de vida pre/post
  },
});
```

::: warning ADVERTENCIA
Esta opción solo se puede establecer en el `vite.config.ts` de la raíz del workspace. Establecerla en la configuración de un paquete individual resultará en un error.
:::

## `run.cache`

- **Tipo:** `boolean | { scripts?: boolean, tasks?: boolean, remote?: { url?: string, headers?: Record<string, string | undefined> } }`
- **Por defecto:** `{ scripts: false, tasks: true }`

Controla si los resultados de las tareas se almacenan en caché y se reproducen en ejecuciones posteriores.

```ts [vite.config.ts]
export default defineConfig({
  run: {
    cache: {
      scripts: true, // Cachear scripts de package.json (por defecto: false)
      tasks: true, // Cachear definiciones de tareas (por defecto: true)
      remote: {
        url: 'https://cache.example.com/projects/my-app',
      },
    },
  },
});
```

`cache: true` habilita tanto el caché de tareas como el de scripts, `cache: false` desactiva ambos.

Los scripts de `package.json` almacenados en caché usan los ajustes de caché predeterminados. Los scripts no pueden definir `cache.env` ni `cache.untrackedEnv`, por lo que el comando hereda únicamente las [variables de entorno no rastreadas predeterminadas](#cache-untrackedenv). Las herramientas que usan [rastreo cooperativo](/guide/automatic-data-tracking#rastreo-cooperativo) siguen rastreando las variables que informan. Por ejemplo, un script `vp build` en caché rastrea `VITE_*` y `NODE_ENV`, así que puede permanecer en `package.json`. Si el comando debe heredar otras variables directamente, mueve el comando de `package.json` a una [tarea](#run-tasks) con un `command` explícito.

::: warning
No almacenes en caché scripts de `package.json` que tengan efectos secundarios, como `publish` o `deploy`. En un acierto de caché, Vite Task omite el comando y reproduce su salida de terminal. Ejecuta estos scripts con `vp run --no-cache <script>`, o defínelos como tareas con [`cache: false`](#cache).
:::

::: warning
Esta opción solo se puede establecer en el `vite.config.ts` de la raíz del espacio de trabajo. Establecerla en la configuración de un paquete provocará un error.
:::

### `run.cache.remote`

- **Tipo:** `{ url?: string, headers?: Record<string, string | undefined> }`

::: warning Experimental
La caché remota es experimental y actualmente está pensada para compartir resultados de tareas entre ejecuciones de CI (compartir con máquinas de desarrolladores aún no está soportado). Las opciones de configuración, el comportamiento en tiempo de ejecución y las APIs HTTP están sujetos a cambios.
:::

Configura la [caché remota](/guide/remote-caching) para que `vp run` pueda compartir salidas de tareas en caché entre ejecuciones de CI.

Cuando se configura un endpoint remoto (mediante `run.cache.remote.url` o `VP_REMOTE_CACHE_URL`), `vp run` usa el modo `read` por defecto (descarga aciertos de caché sin subir entradas). Habilita las subidas en CI de confianza con `VP_REMOTE_CACHE=read-write` o `--remote-cache read-write`, o desactiva la caché remota con `off`. Los errores de caché remota no son fatales; inspecciona los detalles con `vp run --last-details`.

```ts [vite.config.ts]
export default defineConfig({
  run: {
    cache: {
      remote: {
        url: 'https://cache.example.com/projects/my-app',
        headers: {
          'CF-Access-Client-Id': process.env.CF_ACCESS_CLIENT_ID,
          'CF-Access-Client-Secret': process.env.CF_ACCESS_CLIENT_SECRET,
        },
      },
    },
  },
});
```

### `run.cache.remote.url`

- **Tipo:** `string`

Endpoint HTTP o HTTPS de espacio de nombres para la caché remota (por ejemplo, `https://cache.example.com/projects/my-app`).

Opcional si `VP_REMOTE_CACHE_URL` está definido en el entorno. Cuando ambos están definidos, `VP_REMOTE_CACHE_URL` sobrescribe a `run.cache.remote.url`.

### `run.cache.remote.headers`

- **Tipo:** `Record<string, string | undefined>`

Encabezados HTTP adicionales enviados en todas las solicitudes de caché remota (tanto lecturas como escrituras). Las entradas con valores `undefined` se omiten, mientras que las cadenas vacías (`''`) se conservan.

Nunca codifiques secretos directamente en `vite.config.ts`. Para las credenciales, pasa variables de entorno `VP_REMOTE_CACHE_HEADER_<NAME>` directamente, o lee `process.env` en `vite.config.ts` (las variables no definidas evalúan a `undefined` y se omiten automáticamente):

```ts [vite.config.ts]
headers: {
  'CF-Access-Client-Id': process.env.CF_ACCESS_CLIENT_ID,
  'CF-Access-Client-Secret': process.env.CF_ACCESS_CLIENT_SECRET,
  Authorization: process.env.REMOTE_CACHE_TOKEN
    ? `Bearer ${process.env.REMOTE_CACHE_TOKEN}`
    : undefined,
}
```

Los encabezados también pueden establecerse o sobrescribirse mediante variables de entorno `VP_REMOTE_CACHE_HEADER_<NAME>`, donde los guiones bajos se convierten en guiones (por ejemplo, `VP_REMOTE_CACHE_HEADER_CF_ACCESS_CLIENT_ID` envía `CF-Access-Client-Id`). Los encabezados de entorno sobrescriben las entradas coincidentes en `run.cache.remote.headers`.

Establecer un encabezado `Authorization` desactiva la autenticación automática OIDC de GitHub Actions. Establecer encabezados de transporte HTTP o de trama (como `Host`, `Content-Type`, `Content-Length` o `Transfer-Encoding`) falla con un error de configuración porque son administrados por el cliente HTTP.

## `run.tasks`

- **Tipo:** `Record<string, TaskConfig>`

Define las tareas que se pueden ejecutar con `vp run <tarea>`.

### `command`

- **Tipo:** `string | string[]`

Define el comando a ejecutar para la tarea.

::: info
Vite Task analiza comandos simples y cadenas con `&&` por sí mismo en lugar de pasarlos a una shell, por lo que se comportan igual en todas las plataformas. Otra sintaxis de shell, como tuberías (pipes) o redirecciones, puede comportarse de manera diferente según la plataforma.
:::

```ts [vite.config.ts]
tasks: {
  build: {
    command: 'vp build',
  },
}
```

Cada tarea definida en `vite.config.ts` debe incluir su propio `command`. No puedes definir una tarea con el mismo nombre tanto en `vite.config.ts` como en `package.json`.

Las entradas de arreglo y las cadenas con `&&` sin otra sintaxis de shell se dividen automáticamente en subtareas almacenadas en caché de forma independiente. Consulta [Comandos Compuestos](/guide/run#comandos-compuestos).

### `dependsOn`

- **Tipo:** `Array<string | { task: string, from: DependsOnFrom }>`
- **Por defecto:** `[]`

`from` acepta los tipos de dependencia `"dependencies"`, `"devDependencies"`, `"peerDependencies"`, o un array de esos valores, como `["dependencies", "devDependencies"]`.

Tareas que deben completarse con éxito antes de que comience esta.

```ts [vite.config.ts]
tasks: {
  deploy: {
    command: 'deploy-script --prod',
    dependsOn: ['build', 'test'],
  },
}
```

Las dependencias pueden hacer referencia a tareas en otros paquetes utilizando el formato `paquete#tarea`:

```ts [vite.config.ts]
dependsOn: ["@my/core#build", "@my/utils#lint"];
```

Usa la forma de objeto `{ task: string, from: DependsOnFrom }` para hacer referencia a las tareas de todas las dependencias:

```ts [vite.config.ts]
tasks: {
  test: {
    command: 'vp test',
    dependsOn: [{ task: 'build', from: ['dependencies', 'devDependencies'] }],
  },
}
```

Para el ejemplo anterior, Vite Task lee las `dependencies` y `devDependencies` directas del paquete declarante y ejecuta la tarea `build` en cada dependencia que la defina. Los paquetes sin `build` se omiten.

Consulta [Dependencias de Tareas](/guide/run#dependencias-de-tareas) para obtener detalles sobre cómo interactúan las dependencias explícitamente y las topológicas.

### `cache`

- **Tipo:** `boolean | { env?: string[], untrackedEnv?: string[], input?: Array<...>, output?: Array<...>, remote?: boolean }`
- **Por defecto:** `true`

Indica si se debe almacenar en caché la salida de esta tarea. El almacenamiento en caché está habilitado con los ajustes por defecto cuando se omite `cache` o se establece en `true` o `{}`.

Usa un objeto para configurar cómo se almacena en caché la tarea con [`cache.env`](#cache-env), [`cache.untrackedEnv`](#cache-untrackedenv), [`cache.input`](#cache-input), [`cache.output`](#cache-output) y [`cache.remote`](#cache-remote):

```ts [vite.config.ts]
tasks: {
  dev: {
    command: 'vp dev',
    cache: false,
  },
}
```

### `cache.env`

- **Tipo:** `string[]`
- **Por defecto:** `[]`

Variables de entorno incluidas en la huella digital (fingerprint) del caché. Cuando el valor de cualquier variable listada cambia, el caché se invalida.

```ts [vite.config.ts]
tasks: {
  build: {
    command: 'node build.mjs',
    env: ['NODE_ENV'],
  },
}
```

Se admiten patrones de comodines y patrones de exclusión `!`: `VITE_*` coincide con todas las variables que comienzan con `VITE_`, y `!VITE_SECRET` excluye la variable `VITE_SECRET` de la coincidencia.

Para `vp build`, Vite informa automáticamente las variables de entorno de Vite a través del [rastreo automático](/guide/automatic-data-tracking#rastreo-cooperativo). No agregues `VITE_*` o `NODE_ENV` aquí para una compilación de Vite estándar a menos que tu proyecto tenga un comportamiento de compilación adicional que Vite no pueda informar.

```bash
$ NODE_ENV=development vp run build    # primera ejecución
$ NODE_ENV=production vp run build     # fallo de caché: env 'NODE_ENV' cambió
```

### `cache.untrackedEnv`

- **Tipo:** `string[]`
- **Por defecto:** ver abajo

Variables de entorno que se pasan al proceso de la tarea pero que **no** se incluyen en la huella digital del caché. Cambiar estos valores no invalidará el caché.

```ts [vite.config.ts]
tasks: {
  build: {
    command: 'node build.mjs',
    untrackedEnv: ['CI', 'GITHUB_ACTIONS'],
  },
}
```

`untrackedEnv` acepta los mismos patrones de comodines y de exclusión `!` que [`env`](#env).

No coloques una variable en `untrackedEnv` si su valor cambia el resultado de la tarea. Si una herramienta que informa a la caché cubre la variable a través del [rastreo automático](/guide/automatic-data-tracking#rastreo-cooperativo), déjala fuera tanto de `env` como de `untrackedEnv`.

Las variables de entorno comunes del sistema, herramientas y `VP_*` se pasan sin rastrear por defecto. Consulta [`DEFAULT_UNTRACKED_ENV`](https://github.com/voidzero-dev/vite-task/blob/ddfa02ff8ea7eaf535b215db7f3e1b622201943f/crates/vt_graph/src/config/mod.rs#L473) y [`vp_untracked_env_vars`](https://github.com/voidzero-dev/vite-plus/blob/main/packages/cli/binding/src/cli/mod.rs#L270) para ver la lista completa.

Los valores predeterminados no incluyen variables de plataforma, contenedor ni credenciales como `GITHUB_*`, `VERCEL_*`, `NEXT_*`, `DOCKER_*` o `*_TOKEN`. Agrega cada una que lea una tarea a `env` si su valor cambia el resultado de la tarea, o a `untrackedEnv` si no lo cambia.

Las variables de color como `FORCE_COLOR`, `NO_COLOR`, `COLORTERM`, `TERM` y `TERM_PROGRAM` requieren una entrada explícita en `env` o `untrackedEnv`. Si `FORCE_COLOR` no aparece en la lista, Vite Task establece `FORCE_COLOR=1` para mantener los logs almacenados en caché a color. Los colores se eliminan al mostrarlos cuando la terminal no puede renderizarlos.

### `cache.input`

- **Tipo:** `Array<string | { auto: boolean } | { pattern: string, base: "workspace" | "package" }>`
- **Por defecto:** `[{ auto: true }]` (inferido automáticamente)

Vite Task detecta automáticamente qué archivos utiliza un comando. Consulta [Rastreo Automático de Datos](/guide/automatic-data-tracking) para obtener detalles y saber cuándo agregar configuración manual.

**Excluir archivos** del rastreo automático:

```ts [vite.config.ts]
tasks: {
  lint: {
    command: 'vp lint',
    // Usa `{ auto: true }` para usar la huella digital automática (por defecto).
    // Evita que la carpeta `dist` de la tarea de compilación afecte a esta tarea.
    input: [{ auto: true }, '!dist/**'],
  },
}
```

**Especificar archivos explícitos** únicamente, sin rastreo automático:

```ts [vite.config.ts]
tasks: {
  build: {
    command: 'vp build',
    input: ['src/**/*.ts', 'vite.config.ts'],
  },
}
```

**Resolver patrones relativos a la raíz del workspace** usando la forma de objeto:

```ts [vite.config.ts]
tasks: {
  build: {
    command: 'vp build',
    input: [
      { auto: true },
      { pattern: 'shared-config/**', base: 'workspace' },
    ],
  },
}
```

El campo `base` es obligatorio y controla cómo se resuelve el patrón glob:

- `"package"`: relativo al directorio del paquete
- `"workspace"`: relativo a la raíz del workspace

**Desactivar el rastreo de archivos** por completo y cachear solo por cambios en el comando o el entorno:

```ts [vite.config.ts]
tasks: {
  greet: {
    command: 'node greet.mjs',
    input: [],
  },
}
```

::: tip CONSEJO
Por defecto, los patrones glob de cadenas se resuelven de forma relativa al directorio del paquete. Usa la forma de objeto con `base: "workspace"` para resolverlos de forma relativa a la raíz del workspace.
:::

### `cache.output`

- **Tipo:** `Array<string | { auto: boolean } | { pattern: string, base: "workspace" | "package" }>`
- **Por defecto:** rastreo automático de escritura

Vite Task archiva automáticamente los archivos generados por la ejecución exitosa de una tarea y los restaura cuando hay un acierto en la caché.

Si omites `output`, Vite Task utiliza el rastreo automático de escritura para elegir esos archivos. Un glob de salida como `dist/**` captura los archivos coincidentes que existen cuando la tarea finaliza. Usa un glob para [generadores que omiten archivos sin cambios](/guide/automatic-data-tracking#generadores-que-omiten-archivos-sin-cambios).

```ts [vite.config.ts]
tasks: {
  build: {
    command: 'node build.mjs',
    output: ['dist/**', '!dist/cache/**'],
  },
}
```

Usa `{ auto: true }` para mantener el rastreo automático de escritura mientras agregas globs de salida explícitos.

Esto es útil cuando una tarea escribe archivos que no deben restaurarse desde la caché, como un archivo de registro (log) de depuración:

```ts [vite.config.ts]
tasks: {
  build: {
    command: 'node build.mjs',
    output: [{ auto: true }, '!build.log'],
  },
}
```

Si una tarea escribe fuera de su propio paquete, utiliza la forma de objeto con `base: "workspace"`:

```ts [vite.config.ts]
tasks: {
  build: {
    command: 'node build.mjs',
    output: [
      'dist/**',
      { pattern: 'shared-artifacts/**', base: 'workspace' },
    ],
  },
}
```

Establece `output: []` para deshabilitar la restauración de salida para una tarea almacenada en caché:

```ts [vite.config.ts]
tasks: {
  report: {
    command: 'node scripts/report.mjs',
    output: [],
  },
}
```

A diferencia de `cache: false`, `output: []` todavía permite que Vite Task registre la huella digital de la tarea. En un acierto de caché, Vite Task omite el comando y reproduce su salida de terminal. Usa esto para cachés locales cuando los archivos de salida de la tarea ya están allí y no necesitan ser restaurados.

### `cache.remote`

- **Tipo:** `boolean`
- **Por defecto:** `true`

Indica si esta tarea participa en la [caché remota](/guide/remote-caching) experimental cuando hay una caché remota configurada.

Establece `remote: false` para mantener una tarea almacenada en caché localmente sin leer ni escribir en la caché remota:

```ts [vite.config.ts]
tasks: {
  'local-setup': {
    command: 'node scripts/local-setup.mjs',
    cache: {
      remote: false,
    },
  },
}
```

### `cwd`

- **Tipo:** `string`
- **Por defecto:** raíz del paquete

Directorio de trabajo para la tarea, relativo a la raíz del paquete.

```ts [vite.config.ts]
tasks: {
  'test-e2e': {
    command: 'vp test',
    cwd: 'tests/e2e',
  },
}
```
