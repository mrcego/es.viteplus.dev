# Ejecutar (Run)

`vp run` ejecuta tareas y scripts de `package.json` definidos en `vite.config.ts`. Funciona como `pnpm run`, con caché, orden de dependencias y ejecución consciente del workspace de forma integrada.

::: tip
`vpr` está disponible como un atajo independiente para `vp run`. Todos los ejemplos a continuación funcionan tanto con `vp run` como con `vpr`.
:::

::: info
Vite Task analiza comandos simples y cadenas con `&&` por sí mismo en lugar de pasarlos a una shell, por lo que se comportan igual en todas las plataformas. Otra sintaxis de shell, como tuberías (pipes) o redirecciones, puede comportarse de manera diferente según la plataforma.
:::

## Vista General

Usa `vp run` con scripts de `package.json` existentes:

```json [package.json]
{
  "scripts": {
    "build": "node compile-legacy-app.js",
    "test": "jest"
  }
}
```

`vp run build` ejecuta el script de construcción asociado:

```
$ node compile-legacy-app.js

building legacy app for production...

✓ built in 69s
```

Usa `vp run` sin un nombre de tarea para usar el ejecutor interactivo de tareas:

```
Select a task (↑/↓, Enter to run, type to search):

  › build: node compile-legacy-app.js
    test: jest
```

Con el [completado de shell](/guide/env#completado-de-shell) habilitado, presiona Tab después de `vp run ` o `vpr ` para completar los nombres de tareas de tu proyecto.

## Comandos Integrados frente a Scripts

Vite+ tiene comandos integrados como `vp dev`, `vp build`, `vp test`, `vp lint`, `vp fmt`, `vp check` y `vp pack`. `vp <nombre>` siempre ejecuta el comando integrado y nunca ejecuta un script con el mismo nombre en `package.json`.

`build`, `preview`, `lint`, `fmt`, `check` y `pack` funcionan de la misma manera.

Si el proyecto define ese script o tarea, ejecútalo con `vp run <nombre>`. Por ejemplo, con un script `"dev": "astro dev"`, `vp run dev` inicia Astro, mientras que `vp dev` ignora el script e inicia Vite.

## Pasar Argumentos

Coloca las opciones del ejecutor **antes** del nombre de la tarea y los argumentos de la tarea **después**:

```bash
vp run --dry-run build    # Previsualizar la compilación sin ejecutarla
vp run test --runInBand   # Pasar --runInBand al script de Jest anterior
```

A diferencia de [`vp create`](/guide/create#opciones-de-plantilla), `vp run` no necesita un separador `--` después del nombre de la tarea. Si escribes `vp run test -- --runInBand`, el script recibe tanto `--` como `--runInBand`.

## Caché

Los scripts de `package.json` no se almacenan en caché por defecto. Usa `--cache` para habilitar el almacenamiento en caché:

```bash
vp run --cache build
```

```
$ node compile-legacy-app.js
✓ built in 69s
```

Si nada cambia, la salida se reproduce desde el caché en la siguiente ejecución:

```
$ node compile-legacy-app.js ◉ cache hit, replaying
✓ built in 69s

---
vp run: cache hit, 69s saved.
```

Si un archivo de entrada cambia, la tarea se ejecuta de nuevo:

```
$ node compile-legacy-app.js ○ cache miss: 'legacy/index.js' modified, executing
```

## Definiciones de Tareas

Vite Task [rastrea automáticamente](/guide/automatic-data-tracking) lo que cada tarea necesita para el almacenamiento en caché. Puedes definir tareas directamente en `vite.config.ts` para habilitar el caché por defecto o controlar qué archivos y variables de entorno afectan al comportamiento del caché.

```ts [vite.config.ts]
import { defineConfig } from 'vite-plus';

export default defineConfig({
  run: {
    tasks: {
      build: {
        command: 'vp build',
        dependsOn: ['lint'],
        cache: {
          env: ['NODE_ENV'],
        },
      },
      deploy: {
        command: 'deploy-script --prod',
        cache: false,
        dependsOn: ['build', 'test'],
      },
    },
  },
});
```

Si deseas ejecutar un script de `package.json` existente tal cual, usa `vp run <script>`. Si deseas caché a nivel de tarea, dependencias o controles de entorno/entrada, define una tarea con un `command` explícito. El nombre de una tarea puede provenir de `vite.config.ts` o `package.json`, pero no de ambos.

::: info
Las tareas definidas en `vite.config.ts` se almacenan en caché por defecto. Los scripts de `package.json` no. Consulta [¿Cuándo se habilita el caché?](/guide/cache#¿cuándo-se-habilita-el-caché?) para ver el orden de resolución completo.
:::

Consulta [Configuración de Ejecución](/config/run) para ver la referencia completa del bloque `run`.

## Dependencias de Tareas

Usa [`dependsOn`](/config/run#dependson) para ejecutar las tareas en el orden correcto. Ejecutar `vp run deploy` con la configuración anterior ejecuta primero `build` y `test`.

Los nombres de tareas como cadenas (strings) en `dependsOn` hacen referencia a tareas en el paquete actual o en otro paquete:

```ts [vite.config.ts]
dependsOn: [
  'build', // mismo paquete
  '@my/core#build', // otro paquete
];
```

Usa la forma de objeto cuando necesites hacer referencia a todas las tareas con un nombre dado a partir de las dependencias del paquete actual:

```ts [vite.config.ts]
import { defineConfig } from 'vite-plus';

export default defineConfig({
  run: {
    tasks: {
      test: {
        command: 'vp test',
        dependsOn: [{ task: 'build', from: 'dependencies' }],
      },
    },
  },
});
```

En este ejemplo, `vp run test` comprueba las `dependencies` del paquete actual. Para cada dependencia directa del workspace que define `build`, Vite Task ejecuta la tarea `build` de esa dependencia antes de `test`.

Usa un array cuando necesites más de un campo de dependencias:

```ts [vite.config.ts]
dependsOn: [{ task: 'build', from: ['dependencies', 'devDependencies'] }];
```

## Ejecutar en un Workspace

Sin parámetros de selección de paquetes, `vp run` ejecuta la tarea en el paquete de tu directorio de trabajo actual:

```bash
cd packages/app
vp run build
```

También puedes dirigirte a un paquete explícitamente desde cualquier lugar:

```bash
vp run @my/app#build
```

El orden de los paquetes del workspace se basa en el grafo de dependencias normal del monorepo declarado en el `package.json` de cada paquete. En otras palabras, cuando Vite+ habla de dependencias de paquetes, se refiere a las relaciones de `dependencies` regulares entre los paquetes del workspace, no a un grafo separado específico del ejecutor de tareas.

### Recursivo (`-r`)

Ejecuta la tarea en cada paquete del workspace, en su orden de dependencia:

```bash
vp run -r build
```

Ese orden de dependencia proviene de los paquetes del workspace referenciados a través de las dependencias del `package.json`.

### Transitivo (`-t`)

Ejecuta la tarea en un paquete y en todas sus dependencias:

```bash
vp run -t @my/app#build
```

Si `@my/app` depende de `@my/utils`, que a su vez depende de `@my/core`, esto ejecuta los tres en orden. Vite+ resuelve esa cadena desde las dependencias normales de los paquetes del workspace declaradas en `package.json`.

### Filtro (`--filter`)

Selecciona paquetes por nombre, directorio o patrón glob. La sintaxis coincide con la de `--filter` de pnpm:

```bash
# Por nombre
vp run --filter @my/app build

# Por glob
vp run --filter "@my/*" build

# Por directorio
vp run --filter ./packages/app build

# Incluir dependencias
vp run --filter "@my/app..." build

# Incluir dependientes
vp run --filter "...@my/core" build

# Excluir paquetes
vp run --filter "@my/*" --filter "!@my/utils" build
```

Múltiples parámetros `--filter` se combinan como una unión. Los filtros de exclusión se aplican después de todas las inclusiones.

Cuando un `--filter` no coincide con ningún paquete, Vite+ imprime una advertencia y finaliza con éxito. En su lugar, pasa `--fail-if-no-match` para abortar la ejecución si algún filtro no coincide con nada.

### Raíz del Workspace (`-w`)

Ejecuta explícitamente la tarea en el paquete de la raíz del workspace:

```bash
vp run -w build
```

## Comandos Compuestos

Los comandos unidos con `&&` se dividen en subtareas independientes, a menos que también utilicen otra sintaxis de shell. Cada subtarea se almacena en caché por separado cuando el [caché está habilitado](/guide/cache#cuando-se-habilita-el-cache). Esto funciona tanto para tareas de `vite.config.ts` como para scripts de `package.json`:

```json [package.json]
{
  "scripts": {
    "check": "vp lint && vp build"
  }
}
```

Ahora, ejecuta `vp run --cache check`:

```
$ vp lint
Found 0 warnings and 0 errors.

$ vp build
✓ built in 28ms

---
vp run: 0/2 cache hit (0%), 2/2 successful.
```

Cada subtarea tiene su propia entrada de caché. Si solo cambiaron los archivos `.ts` pero lint aún pasa, solo `vp build` se ejecutará de nuevo la próxima vez que se llame a `vp run --cache check`:

```
$ vp lint ◉ cache hit, replaying
$ vp build ○ cache miss: 'index.html' modified, executing
✓ built in 30ms

---
vp run: 1/2 cache hit (50%), 2/2 successful, 120ms saved.
```

### Prefijos de Variables de Entorno

Los prefijos de variables de entorno como `FOO=bar comando` funcionan en todas las plataformas, sin necesidad de herramientas adicionales como `cross-env`:

```json [package.json]
{
  "scripts": {
    "build": "NODE_ENV=production node build.js"
  }
}
```

Un prefijo se aplica únicamente al comando que precede directamente. En `FOO=1 a && b`, `FOO` se define para `a` pero no para `b`.

::: warning
Es posible que los prefijos no funcionen en todas las plataformas cuando el comando también utiliza otra sintaxis de shell.
:::

### `vp run` Anidado

Cuando un comando contiene `vp run`, Vite Task lo integra como tareas separadas en lugar de generar un proceso anidado. Cada subtarea se almacena en caché de forma independiente y la salida se mantiene plana:

```json [package.json]
{
  "scripts": {
    "ci": "vp run lint && vp run test && vp run build"
  }
}
```

Ejecutar `vp run ci` se expande en tres tareas:

```mermaid
graph LR
  lint --> test --> build
```

Los parámetros también funcionan dentro de los scripts anidados. Por ejemplo, `vp run -r build` dentro de un script se expande en tareas de construcción individuales para cada paquete.

::: info
Un patrón común en monorepos es un script en la raíz que ejecuta una tarea de forma recursiva:

```json [package.json (raíz) ~vscode-icons:file-type-node~]
{
  "scripts": {
    "build": "vp run -r build"
  }
}
```

Esto crea una potencial recursión: `build` de la raíz -> `vp run -r build` -> incluye `build` de la raíz -> ...

Vite Task detecta esto y poda la autorreferencia automáticamente, para que los demás paquetes se construyan normalmente.
:::

## Resumen de Ejecución

Usa `-v` para mostrar un resumen de ejecución detallado:

```bash
vp run -r -v build
```

```
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
    Vite+ Task Runner • Resumen de Ejecución
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

Estadísticas:  3 tareas • 3 aciertos de caché • 0 fallos de caché
Rendimiento:   100% de tasa de aciertos, 468ms ahorrados en total

Detalles de Tarea:
────────────────────────────────────────────────
  [1] @my/core#build: ~/packages/core$ vp build ✓
      → Acierto de caché - salida reproducida - 200ms ahorrados
  ·······················································
  [2] @my/utils#build: ~/packages/utils$ vp build ✓
      → Acierto de caché - salida reproducida - 1500ms ahorrados
  ·······················································
  [3] @my/app#build: ~/packages/app$ vp build ✓
      → Acierto de caché - salida reproducida - 118ms ahorrados
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
```

Cuando una tarea falla en la caché (cache miss), el resumen lista cada cambio que provocó dicho fallo. Usa `-vv` (o `--verbose --verbose`) para listar también las entradas sin cambios de cada ejecución en caché, bajo `Unchanged:`, y los archivos que restaura un acierto en caché, bajo `Outputs:`. Si una ejecución acierta en la caché cuando esperabas un fallo, `-vv` muestra si el archivo que editaste es en absoluto una entrada.

Usa `--last-details` para mostrar el resumen de la última ejecución sin volver a ejecutar las tareas:

```bash
vp run --last-details
```

## Ejecuciones de Prueba y Salida JSON

`--dry-run` muestra lo que haría una ejecución sin ejecutar nada. Imprime cada comando con su estado de caché y luego el resumen. Vite Task comprueba la caché como lo haría una ejecución real, pero no escribe nada:

```bash
vp run --dry-run -r build
```

`--json` imprime JSON en lugar de texto, para scripts y agentes:

- `vp run --json`, sin tarea ni otras banderas, imprime cada paquete y tarea en el espacio de trabajo con los `dependsOn` de cada tarea resueltos, y no ejecuta nada. Consulta el [esquema del grafo de tareas](https://github.com/voidzero-dev/vite-task/blob/ddfa02ff8ea7eaf535b215db7f3e1b622201943f/crates/vt/schemas/task-graph.json).
- `vp run --dry-run --json build` imprime el plan para una ejecución: cada tarea que ejecutaría, las tareas que espera cada una, el comando de cada paso y si cada paso acertaría en la caché. Con una tarea, `--json` solo funciona junto con `--dry-run`. Consulta el [esquema del plan de ejecución](https://github.com/voidzero-dev/vite-task/blob/ddfa02ff8ea7eaf535b215db7f3e1b622201943f/crates/vt/schemas/run-plan.json).

Añade `-v` o `-vv` para obtener más detalles:

- Por sí solo, `--dry-run` muestra el primer cambio que encuentra detrás de cada fallo de caché. Con `-v`, el resumen lista cada cambio.
- `-vv` con `--dry-run --json` añade `baseline.fingerprint` y `baseline.outputs` de cada paso: las entradas que registró su ejecución en caché y las salidas que restauraría un acierto.

Coloca estas banderas antes del nombre de la tarea. Cualquier argumento posterior al nombre de la tarea se pasa directamente a la tarea.

## Inspeccionar Tareas en DevTools

[Vite DevTools](https://devtools.vite.dev/vite-task/) muestra el grafo de tareas, el plan de ejecución de cada tarea y el motivo de cada fallo de caché. Construye el plan con `vp run --dry-run --json`, por lo que no necesitas un servidor de desarrollo de Vite.

Instala los paquetes de DevTools en tu proyecto:

```bash
vp add -D @vitejs/devtools @vitejs/devtools-vite-task
```

Luego inicia DevTools:

```bash
vp exec vite-devtools
```

```
⬢ Vite DevTools started at http://localhost:9999
```

Abre la URL y selecciona **Vite Task** en el dock.

::: tip
Agrega [`@vitejs/devtools-oxc`](https://devtools.vite.dev/oxc/) para inspeccionar los resultados de `vp lint` y `vp fmt` en el mismo DevTools.
:::

::: info
Instala los paquetes como dependencias de tu proyecto. DevTools carga las integraciones desde el `node_modules` del proyecto y ejecuta el `vp` local del proyecto, por lo que `vp dlx` no puede encontrar `@vitejs/devtools-vite-task`. Usa la misma versión para todos los paquetes `@vitejs/devtools*`.
:::

## Concurrencia

Por defecto, se ejecutan hasta 4 tareas al mismo tiempo. Usa `--concurrency-limit` para cambiar esto:

```bash
# Ejecutar hasta 8 tareas a la vez
vp run -r --concurrency-limit 8 build

# Ejecutar las tareas una por una
vp run -r --concurrency-limit 1 build
```

El límite también puede establecerse mediante la variable de entorno `VP_RUN_CONCURRENCY_LIMIT`. El flag `--concurrency-limit` tiene prioridad sobre la variable de entorno.

### Modo Paralelo

Usa `--parallel` para ignorar las dependencias de tareas y ejecutar todas a la vez con concurrencia ilimitada:

```bash
vp run -r --parallel dev
```

Esto es útil cuando las tareas son independientes y deseas el máximo rendimiento. Puedes combinar `--parallel` con `--concurrency-limit` para ejecutar tareas sin orden de dependencia pero limitando el número de tareas concurrentes:

```bash
vp run -r --parallel --concurrency-limit 4 dev
```

## Argumentos Adicionales

Los argumentos después del nombre de la tarea se pasan al comando de la tarea:

```bash
vp run test --reporter verbose
```

