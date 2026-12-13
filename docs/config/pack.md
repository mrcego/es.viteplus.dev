# Configuración de Empaquetado (Pack)

`vp pack` lee la configuración de tsdown desde el bloque `pack` en `vite.config.ts`. Consulta la [configuración de tsdown](https://tsdown.dev/options/config-file) para más detalles.

Declara `pack` en la configuración exportada o devuélvelo desde una función de configuración. Si un plugin de Vite de nivel superior suministra o modifica `pack` en un hook `config`, mueve esos ajustes al bloque exportado. El cargador omite los hooks de configuración de Vite.

Usa `pack.plugins` para plugins que transforman el bundle. Establece `--from-vite` para reutilizar plugins y alias de Vite a través de tsdown. En modo observación (watch), `vp pack` recarga la configuración cuando la editas o cuando editas un archivo local que importa.

## Ejemplo

```ts [vite.config.ts]
import { defineConfig } from 'vite-plus';

export default defineConfig({
  pack: {
    dts: true,
    format: ['esm', 'cjs'],
    sourcemap: true,
  },
});
```

## Workspace

Define `workspace` en el bloque `pack` raíz para compilar varios paquetes de un monorepo con un solo comando `vp pack`. Un glob o un arreglo de globs selecciona los directorios de paquetes, y `true` selecciona cada directorio debajo de la raíz que tenga un `package.json`. Por defecto, `vp pack` omite los directorios `node_modules`, `dist`, `test`, `tests`, `temp` y `tmp`. Establece `workspace.exclude` para cambiar esta lista.

```ts [vite.config.ts]
import { defineConfig } from 'vite-plus';

export default defineConfig({
  pack: {
    workspace: ['packages/*'],
  },
});
```

Cada paquete seleccionado se compila con el bloque `pack` raíz. Cuando el paquete tiene su propio `vite.config.ts` con un bloque `pack`, ese bloque se fusiona sobre el bloque raíz, tal como lo hace un `tsdown.config.ts` de paquete en tsdown. Establece `workspace.config` en `false` para usar únicamente el bloque raíz. Los flags de CLI se fusionan sobre ambos bloques, por lo que un flag anidado como `--env.KEY` se suma a los objetos `env` de los bloques. Para compilar también la raíz del workspace como paquete, agrega `'.'` a los globs, como en `['.', 'packages/*']`. La raíz entonces se compila con su bloque `pack` una sola vez.

`vp pack` compila un paquete únicamente cuando se ha definido un `entry`, para todos los formatos o para un formato en `format`, o cuando el paquete tiene un archivo `src/index.ts`. `vp pack --format esm` conserva los ajustes `format.esm` de cada bloque, de modo que un paquete que solo tiene una entrada `esm` igualmente se compila. Los flags de CLI tienen prioridad sobre los ajustes de un formato, por lo que `vp pack src/cli.ts --format esm` compila `src/cli.ts`. Así la raíz del workspace no necesita entrada. El `name` en cada `package.json` etiqueta las líneas de registro, y `vp pack --filter <name>` compila un solo paquete.

Cuando ejecutas `vp pack` en un directorio de paquete sin su propio `vite.config.ts`, el paquete usa el bloque `pack` raíz y `vp pack` compila únicamente ese paquete.

El modo workspace compila los paquetes en paralelo, sin orden de dependencias ni caché de tareas. `vp pack --concurrency <count>` limita la cantidad de compilaciones paralelas para todos los paquetes en conjunto. Para compilar paquetes que dependen entre sí, dale a cada paquete un script de compilación `vp pack` y ejecuta `vp run -r build`, el cual sigue el [orden de dependencias](/guide/run#recursivo-r).

