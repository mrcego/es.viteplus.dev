# Configuración de Vite+

Vite+ mantiene la configuración del proyecto en un solo lugar: `vite.config.ts`, lo que te permite consolidar muchos archivos de configuración de nivel superior en un único archivo. Puedes seguir utilizando tu configuración habitual de Vite, como `server` o `build`, y añadir bloques de Vite+ para el resto de tu flujo de trabajo:

```ts [vite.config.ts]
import { defineConfig } from 'vite-plus';

export default defineConfig({
  server: {},
  build: {},
  preview: {},

  create: {},
  run: {},
  fmt: {},
  lint: {},
  test: {},
  pack: {},
  staged: {},
});
```

## Configuración Específica de Vite+

Vite+ amplía la configuración básica de Vite con estas adiciones:

- [`create`](/config/create) para valores predeterminados de creación de proyectos y plantillas
- [`run`](/config/run) para Vite Task
- [`fmt`](/config/fmt) para Oxfmt
- [`lint`](/config/lint) para Oxlint
- [`test`](/config/test) para Vitest
- [`pack`](/config/pack) para tsdown
- [`staged`](/config/staged) para comprobaciones de archivos en estado "staged"

## Leer configuración desde una herramienta

Usa `loadUserConfig` desde `vite-plus/config` para leer los valores que exporta un proyecto. Por ejemplo, una herramienta puede solicitar únicamente los ajustes del formateador y del linter.

```ts
import { loadUserConfig } from 'vite-plus/config';

const loaded = await loadUserConfig({ fields: ['fmt', 'lint'] });
if (loaded) {
  console.log(loaded.path, loaded.config.fmt, loaded.config.lint);
}
```

Por defecto, el cargador busca únicamente en el directorio actual. Define `cwd` para cambiar ese directorio. Define `configFile` para seleccionar un archivo por ruta absoluta o relativa a `cwd`. El cargador devuelve `undefined` si no encuentra ningún archivo durante la detección. Lanza un error si un archivo explícito falta o no puede cargarse.

Para los campos seleccionados, el cargador primero intenta leer literales sin ejecutar JavaScript. Si eso falla, llama a `loadConfigFromFile` de Vite. Establece `skipStaticExtraction: true` para omitir la lectura de literales cuando tu herramienta ya ha intentado la suya. Omite `fields` para evaluar toda la configuración. La evaluación ejecuta importaciones, código de nivel superior y funciones de configuración, incluidas funciones asíncronas. Omite los hooks de plugins de Vite y deja las rutas tal como fueron declaradas. Usa `configEnv` para pasar un comando o modo distinto a una función de configuración. Los valores predeterminados son `build` y `development`.

Usa `loaded.dependencies` para observar cambios de configuración. Contiene la ruta absoluta del archivo de configuración y los archivos locales que Vite empaquetó con él, sin duplicados. Una lectura estática devuelve únicamente el archivo de configuración. Actualiza la lista de observación después de cada carga porque el conjunto de importaciones puede cambiar.
