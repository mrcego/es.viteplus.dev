# Rastreo Automático de Datos

El rastreo automático de datos es el mecanismo por el cual Vite Task aprende qué entradas necesita una tarea para almacenar en caché las salidas sin necesidad de una configuración explícita.

Cuando ejecutas una tarea que tiene habilitada la caché, Vite Task observa la ejecución de la tarea y registra qué archivos se leyeron y escribieron, así como cualquier metadato informado por la tarea. En la siguiente ejecución, Vite Task utiliza la huella digital registrada para decidir si reproduce la caché o ejecuta la tarea.

Usa esta página cuando necesites entender por qué una tarea acierta o falla en la caché, o cuando necesites decidir si agregar configuración de `cache.input`, `cache.output`, `cache.env` o `cache.untrackedEnv`.

## Niveles de Rastreo

El rastreo automático de datos tiene dos niveles:

| Nivel | Se aplica a | Registra |
| --- | --- | --- |
| Rastreo del sistema de archivos | Todas las tareas con caché habilitada | <ul><li>Archivos leídos por el comando</li><li>Búsquedas de archivos faltantes</li><li>Listados de directorios</li><li>Archivos de salida escritos</li></ul> |
| Rastreo cooperativo | Herramientas que informan a la caché (`vp build` hoy en día) | <ul><li>Variables de entorno informadas por la herramienta</li><li>Rutas gestionadas por la herramienta que no deben ser entradas o salidas, como `node_modules/.vite-temp`</li></ul> |

Vite Task comienza con el rastreo del sistema de archivos para cualquier comando. Una herramienta que informe a la caché puede agregar información que solo ella conoce mientras se ejecuta.

## Rastreo del Sistema de Archivos

El rastreo del sistema de archivos se aplica a cada tarea que tiene habilitada la caché. Si omites [`cache.input`](/config/run#cache-input), Vite Task rastrea los archivos que lee un comando mientras se ejecuta:

```ts [vite.config.ts]
import { defineConfig } from 'vite-plus';

export default defineConfig({
  run: {
    tasks: {
      build: {
        command: 'tsc',
      },
    },
  },
});
```

Para esta tarea, Vite Task registra los archivos fuente, archivos de configuración, archivos faltantes que el comando verificó y directorios que el comando escaneó. Las ejecuciones posteriores vuelven a ejecutar la tarea cuando cambia una de esas entradas rastreadas.

El rastreo del sistema de archivos también rastrea las salidas. Si omites [`cache.output`](/config/run#cache-output), Vite Task archiva los archivos que el comando escribe después de una ejecución exitosa y los restaura en un acierto de caché.

### Generadores que omiten archivos sin cambios

Algunos generadores omiten archivos que ya están actualizados. Si la ejecución que llena la caché omite un archivo generado, el rastreo automático de salidas deja ese archivo fuera de la caché. Si eliminas el archivo más tarde, puede seguir faltando después de un acierto de caché.

En `cache.output`, mantén `{ auto: true }` para archivar los archivos que escribe el generador. Agrega un glob para los archivos generados de modo que Vite Task también archive los archivos coincidentes que el generador omitió. Si el generador comprueba sus salidas anteriores, exclúyelos de `cache.input` para conservar la misma clave de caché cuando los elimines.

```ts [vite.config.ts]
tasks: {
  codegen: {
    command: 'paraglide-js compile --project ./project.inlang --outdir ./src/paraglide',
    cache: {
      input: [{ auto: true }, '!src/paraglide/**'],
      output: [{ auto: true }, 'src/paraglide/**'],
    },
  },
}
```

### Entradas Reconstruibles

Algunas herramientas leen archivos que también escriben:

- Con [`exports`](https://tsdown.dev/options/package-exports) habilitado, tsdown lee `package.json` y vuelve a escribir en él el campo `exports` generado.
- Muchas herramientas de compilación listan `dist` para eliminar la compilación anterior antes de escribir una nueva allí.
- Las herramientas con su propia caché la leen y la vuelven a escribir, como hace `tsc --incremental` con `tsconfig.tsbuildinfo`.

Esta sección explica cómo Vite Task maneja archivos y carpetas que una tarea tanto lee como escribe.

Vite Task denomina **reconstruibles** (rebuildable) a estos archivos y carpetas: la tarea los produce por sí misma, por lo que no tienen que existir antes de ejecutarse. Una tarea puede reconstruir:

- Archivos que escribe, como `dist/index.mjs` o el `package.json` que actualiza tsdown.
- Carpetas donde la tarea escribió todo lo que hay dentro, como `dist`.

::: warning ADVERTENCIA
Las entradas reconstruibles asumen que una tarea no sigue cambiando sus salidas cuando sus entradas permanecen iguales.

Por ejemplo, un script que agrega datos al final de un archivo en cada ejecución rompe esta suposición, y Vite Task no puede detectarlo. Vite Task almacena en caché el archivo tal como lo dejó el script, por lo que la siguiente ejecución es un acierto de caché que restaura el archivo sin agregar nada.
:::

Cuando la tarea termina, Vite Task genera la huella digital de sus entradas tal como la tarea las dejó. En la siguiente ejecución:

- Una entrada reconstruible puede faltar, como en un clon nuevo o después de eliminarla. La caché sigue acertando y la restaura junto con las salidas de la tarea.
- Un archivo reconstruible que existe debe coincidir con lo que dejó la tarea. Si otra cosa lo modificó, la caché falla.
- Las entradas que no son reconstruibles, como tus archivos fuente, se siguen comprobando de forma estricta. Eliminar o editar una provoca un fallo de caché.

#### Ejemplo: Una tarea que reescribe archivos fuente

```ts [vite.config.ts]
tasks: {
  build: {
    // `--exports` hace que tsdown escriba el campo `exports` generado en package.json.
    command: 'tsdown --exports',
  },
}
```

```
my-lib/
├── src/
│   └── index.ts             # entrada: tsdown lo lee
└── package.json             # reconstruible: tsdown lo lee y luego escribe "exports" en él
```

En la siguiente ejecución, Vite Task compara `package.json` con el archivo que escribió tsdown, por lo que el campo `exports` que tsdown agregó no provoca un fallo de caché:

```bash
$ vp run build               # primera ejecución: tsdown agrega "exports" a package.json
$ vp run build               # acierto de caché
```

Si editas `package.json` por tu cuenta, seguirá provocando un fallo de caché, como debe ser, porque tsdown tiene que ejecutarse de nuevo con tus cambios:

```bash
$ vp pm pkg set version=1.1.0
$ vp run build               # fallo de caché: 'package.json' modificado
```

#### Ejemplo: Una tarea que lista su carpeta de salida para eliminarla

```ts [vite.config.ts]
tasks: {
  build: {
    // `--clean` elimina la compilación anterior en `dist` antes de que tsdown escriba una nueva.
    command: 'tsdown --clean',
  },
}
```

```
my-lib/
├── src/
│   └── index.ts             # entrada
├── package.json             # entrada
└── dist/                    # reconstruible: la tarea escribió todo lo que hay dentro
    └── index.mjs            # reconstruible: la tarea lo escribe
```

Listar `dist` lo convierte en una entrada. Como la tarea escribió todo lo que hay dentro de `dist`, toda la carpeta es reconstruible:

```bash
$ vp run build               # primera ejecución: tsdown escribe dist/
$ rm -rf dist                # como en un clon nuevo
$ vp run build               # acierto de caché: dist/ se restaura
```

No necesitas `'!dist/**'` en `cache.input` para dejar `dist` fuera de las entradas de la tarea, incluso aunque la tarea liste `dist` para eliminar la compilación anterior y luego escriba una nueva.

#### Ejemplo: Una tarea que lee y escribe su propia caché

```ts [vite.config.ts]
tasks: {
  typecheck: {
    command: 'tsc --incremental --noEmit',
  },
}
```

```
my-app/
├── src/
│   └── main.ts              # entrada: tsc lo lee
├── tsconfig.json            # entrada: tsc lo lee
└── tsconfig.tsbuildinfo     # reconstruible: tsc lee su caché desde aquí y luego vuelve a escribirla
```

Vite Task compara `tsconfig.tsbuildinfo` con el archivo que escribió tsc, por lo que las actualizaciones de tsc no provocan un fallo de caché. Si el archivo falta, como en un clon nuevo, un acierto de caché lo restaura:

```bash
$ vp run typecheck           # primera ejecución: tsc escribe tsconfig.tsbuildinfo
$ vp run typecheck           # acierto de caché
$ rm tsconfig.tsbuildinfo    # como en un clon nuevo
$ vp run typecheck           # acierto de caché: tsconfig.tsbuildinfo se restaura
```

#### Evita almacenar en caché tareas que modifican archivos en el lugar

Una tarea que reescribe tus archivos fuente los vuelve reconstruibles. Si un `vp fmt` almacenado en caché reescribe cada archivo en `src/utils`, toda la carpeta se vuelve reconstruible:

```
src/
└── utils/                   # reconstruible: vp fmt reescribió todo dentro
    ├── a.ts                 # reconstruible: vp fmt lo reescribió
    └── b.ts                 # reconstruible: vp fmt lo reescribió
```

Eliminar `src/utils` sería entonces un acierto de caché que vuelve a escribir la carpeta.

Desactiva la autocorrección en las tareas de lint y formateo que almacenes en caché:

```ts [vite.config.ts]
tasks: {
  lint: 'vp lint', // en lugar de `vp lint --fix`
  format: 'vp fmt --check', // en lugar de `vp fmt`
}
```

### Limitaciones

Vite Task no puede rastrear las lecturas de variables de entorno, y no siempre puede distinguir qué rutas rastreadas son entradas estables, salidas generadas o rutas de caché gestionadas por la herramienta que no deberían convertirse en entradas o salidas.

Usa [Sobrescribir Entradas y Salidas](#sobrescribir-entradas-y-salidas) cuando el rastreo del sistema de archivos incluya archivos que no deberían afectar a la caché, pase por alto archivos que sí deberían hacerlo, o restaure las salidas incorrectas.

Usa [`cache.env`](/config/run#cache-env) cuando un comando necesite una variable de entorno y su valor deba afectar a la caché, o [`cache.untrackedEnv`](/config/run#cache-untrackedenv) cuando el valor no deba afectar a la caché.

Estas limitaciones no se aplican a `vp build`: Vite informa automáticamente los metadatos de [Rastreo Cooperativo](#rastreo-cooperativo), incluyendo `VITE_*`, `NODE_ENV` y rutas de caché gestionadas por Vite que no deberían convertirse en entradas o salidas. Una tarea `vp build` estándar no necesita configuración manual de `input`, `output` o `env`.

### Sobrescribir Entradas y Salidas

[`cache.input`](/config/run#cache-input) controla qué invalida la caché. [`cache.output`](/config/run#cache-output) controla qué archivos restaura Vite Task en caso de un acierto de caché.

Ambas opciones utilizan la misma sintaxis y se pueden configurar por separado.

- Omite la opción para mantener el rastreo automático.
- Agrega `{ auto: true }` para mantener el rastreo automático mientras agregas reglas glob.
- Usa globs de cadena (strings) para incluir rutas.
- Usa globs `!` para excluir rutas.
- Usa `[]` para reemplazar el rastreo automático con una lista vacía.

```ts [vite.config.ts]
tasks: {
  build: {
    command: 'node build.mjs',

    // Mantiene el rastreo automático de entradas, pero excluye `dist` de las entradas.
    input: [{ auto: true }, '!dist/**'],

    // Deshabilita el rastreo automático de salidas y restaura solo `dist/**` en un acierto de caché.
    output: ['dist/**'],
  },
}
```

Usa globs explícitos de `input` solo cuando conozcas el conjunto completo de entradas del comando. Esta tarea de lint sobrescribe solo las entradas, por lo que el rastreo de salida sigue siendo automático:

```ts [vite.config.ts]
tasks: {
  lint: {
    command: 'vp lint',
    // Deshabilita el rastreo automático de entradas y registra solo estos archivos.
    input: ['src/**', 'vite.config.ts'],
  },
}
```

Establece `input: []` when no files should affect the cache fingerprint. Esto es rara vez útil. Por ejemplo, una tarea de descarga se puede almacenar en caché cuando la misma URL siempre sirve el mismo archivo. Ningún archivo de entrada debe registrarse para esta tarea, pero cambiar la URL sigue invalidando la caché:

```ts [vite.config.ts]
tasks: {
  downloadSchema: {
    command: 'curl -O https://example.com/schema.json',
    cache: {
      input: [],
    },
  },
}
```

Establece `output: []` cuando no se deba restaurar ningún archivo en un acierto de caché.

## Rastreo Cooperativo

El rastreo del sistema de archivos registra el acceso. No puede saber por qué una herramienta utilizó cada ruta.

`vp build` sabe más sobre una compilación de Vite de lo que Vite Task puede inferir a partir del acceso a archivos. Cuando `vp build` se ejecuta con la caché habilitada, Vite informa esos metadatos a Vite Task. Vite Task combina el informe con el rastreo del sistema de archivos para construir una huella digital de caché más precisa.

Para una compilación de Vite estándar, no necesitas agregar estas entradas tú mismo porque Vite las informa automáticamente en tiempo de ejecución:

- `env: ['VITE_*']` o `env: ['NODE_ENV']`
- exclusiones de entrada o salida para rutas temporales como `node_modules/.vite-temp`

Las salidas de compilación como `dist` son capturadas por el seguimiento automático de escritura de archivos y se restauran en aciertos de caché.

Solo necesitas definir la tarea con `vp build`:

```ts [vite.config.ts]
import { defineConfig } from 'vite-plus';

export default defineConfig({
  run: {
    tasks: {
      frontendBuild: 'vp build',
    },
  },
});
```

Ejecuta esta tarea con `vpr frontendBuild` o `vp run frontendBuild`.

La configuración manual sobrescribe los metadatos informados. Agrega `cache.input`, `cache.output`, `cache.env` o `cache.untrackedEnv` cuando tu proyecto tenga un comportamiento que Vite no pueda informar.

Vite+ admite el rastreo cooperativo para `vp build` hoy en día. Ampliará este soporte a más herramientas propias en el futuro. Las herramientas de terceros pueden informar metadatos de caché con [`@voidzero-dev/vite-task-client`](https://npmx.dev/package/@voidzero-dev/vite-task-client).

## Cuándo Agregar Configuración Manual

Agrega configuración cuando tu proyecto tenga un comportamiento que el comando o la herramienta no puedan conocer.

| Caso | Ejemplo |
| --- | --- |
| Excluir un directorio de salida de las entradas | `input: [{ auto: true }, '!dist/**']` |
| Excluir un archivo temporal generado del rastreo de entrada y salida | `input: [{ auto: true }, '!.tmp/config.mjs']`<br>`output: [{ auto: true }, '!.tmp/config.mjs']` |
| Evitar el rastreo automático de archivos para una tarea | `input: ['src/**']`<br>`output: ['dist/**']` |
| Restaurar archivos generados que una tarea pueda omitir | `output: [{ auto: true }, 'src/paraglide/**']` |
| Rastrear y pasar una variable de entorno | `env: ['NODE_ENV']` |
| Pasar una variable de entorno sin registrarla en la huella digital | `untrackedEnv: ['GITHUB_ACTIONS']` |
