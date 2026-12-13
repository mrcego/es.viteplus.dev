# Empaquetado (Pack)

`vp pack` construye librerías para producción con [tsdown](https://tsdown.dev/guide/).

## Vista General

`vp pack` construye librerías y ejecutables independientes con tsdown. Úsalo para paquetes publicables y salidas binarias. Si quieres construir una aplicación web, usa `vp build`. `vp pack` cubre todo lo que necesitas para construir librerías de forma nativa, incluyendo la generación de archivos de declaración, múltiples formatos de salida, mapas de fuente (source maps) y minificación.

Para más información sobre cómo funciona tsdown, consulta la [guía oficial de tsdown](https://tsdown.dev/guide/).

## Uso

```bash
vp pack
vp pack src/index.ts --dts
vp pack --watch
```

## Configuración

Coloca la configuración de empaquetado directamente en el bloque `pack` en `vite.config.ts` para que toda tu configuración permanezca en un solo lugar. No recomendamos usar `tsdown.config.ts` con Vite+.

Consulta la [guía de tsdown](https://tsdown.dev/guide/) y la [documentación del archivo de configuración de tsdown](https://tsdown.dev/options/config-file) para aprender más sobre cómo usar y configurar `vp pack`.

Úsalo para:

- [archivos de declaración (`dts`)](https://tsdown.dev/options/dts)
- [formatos de salida](https://tsdown.dev/options/output-format)
- [modo escucha (watch)](https://tsdown.dev/options/watch-mode)
- [ejecutables independientes](https://tsdown.dev/options/exe#executable)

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

### Plugins {#plugins}

Agrega [plugins de tsdown](https://tsdown.dev/advanced/plugins#how-to-use-plugins) a `pack.plugins` en `vite.config.ts`. Para usar también el arreglo `plugins` de nivel superior que utilizan `vp dev` y `vp build`, ejecuta `vp pack --from-vite`.

```ts [vite.config.ts]
import SomePlugin from 'some-plugin';
import { defineConfig } from 'vite-plus';

export default defineConfig({
  pack: {
    plugins: [SomePlugin()],
  },
});
```

Para diferir la configuración de plugins, usa [`lazyPlugins`](./troubleshooting.md#carga-lenta-de-configuracion-causada-por-plugins-pesados) en `pack.plugins`. Por ejemplo, `plugins: lazyPlugins(() => [SomePlugin()])` crea el plugin cuando tsdown carga los plugins de pack. Esto funciona con o sin `--from-vite`.

::: details Cuándo usar un getter
Con el arreglo anterior, `SomePlugin()` se ejecuta cada vez que un comando carga `vite.config.ts`. Si realiza trabajo costoso durante la configuración, como escanear archivos, usa un getter para diferir ese trabajo hasta que algo lea `pack.plugins`. Esto permite que comandos como `vp lint` carguen la configuración sin crear el plugin.

```ts [vite.config.ts]
import SomePlugin from 'some-plugin';
import { defineConfig } from 'vite-plus';

export default defineConfig({
  pack: {
    get plugins() {
      return [SomePlugin()];
    },
  },
});
```

La importación estática sigue cargándose con la configuración. Cada lectura de `pack.plugins` llama a `SomePlugin()` nuevamente. Si usas `mergeConfig` para combinar dos bloques `pack`, la fusión puede activar la configuración de forma anticipada.
:::

## Archivos de Declaración

Con `dts` habilitado, tsdown selecciona el generador de declaraciones. Utiliza el `typescript` del proyecto, u Oxc cuando el tsconfig habilita `isolatedDeclarations`.

Si `typescript` no está instalado, `vp pack` genera declaraciones con el compilador `tsrs` que Vite+ incluye para el linting con conocimiento de tipos. Este soporte es experimental. `tsrs` lee opciones del compilador únicamente del archivo tsconfig, por lo que `dts.compilerOptions` y `dts.tsconfigRaw` requieren `typescript`.

Para usar `tsrs` también cuando el proyecto instala `typescript`, establece el generador. `vp pack` entonces usa el `tsrs` que incluye Vite+ e imprime el mismo aviso experimental. Para usar otra instalación de `tsrs`, define `dts.tsrs.moduleUrl`. La advertencia experimental del plugin de declaraciones se mantiene.

```ts [vite.config.ts]
import { defineConfig } from 'vite-plus';

export default defineConfig({
  pack: {
    dts: { generator: 'tsrs' },
  },
});
```

## Ejecutables Independientes

`vp pack` también puede construir ejecutables independientes a través de la [opción experimental `exe`](https://tsdown.dev/options/exe#executable) de tsdown.

Usa esto cuando quieras distribuir un CLI u otra herramienta basada en Node como un ejecutable nativo que funcione sin necesidad de tener Node.js instalado por separado.

```ts [vite.config.ts]
import { defineConfig } from 'vite-plus';

export default defineConfig({
  pack: {
    entry: ['src/cli.ts'],
    exe: true,
  },
});
```

El soporte para ejecutables está integrado en Vite+, por lo que no necesitas instalar `@tsdown/exe` por separado.

La compilación de ejecutables utiliza el soporte para aplicaciones ejecutables únicas (Single Executable Applications) de Node y requiere Node.js 25.7.0 o posterior. Cambia el entorno de ejecución activo con `vp env use 26` si `vp pack --exe` informa de una versión no compatible.

Consulta la [documentación oficial de ejecutables de tsdown](https://tsdown.dev/options/exe#executable) para obtener detalles sobre la configuración de nombres de archivo personalizados, activos embebidos y objetivos multiplataforma.

## Empaquetado de CSS

`vp pack` puede transformar y empaquetar CSS (incluyendo CSS Modules y optimizaciones de [Lightning CSS](https://lightningcss.dev/)) para tus puntos de entrada. Este soporte está integrado en Vite+, por lo que no necesitas instalar `@tsdown/css` o `lightningcss` por separado; funciona de inmediato.

## Importaciones de Assets

`vp pack` no maneja consultas de importación de assets de Vite como `?raw` y `?url`, por lo que una importación como `./icon.svg?raw` falla al compilarse. Las importaciones CSS `?inline` funcionan a través del soporte integrado de CSS.

Para importar un archivo como cadena de texto, agrega [`unplugin-raw`](https://github.com/unplugin/unplugin-raw) a [`pack.plugins`](#plugins):

```ts [vite.config.ts]
import Raw from 'unplugin-raw/rolldown';
import { defineConfig } from 'vite-plus';

export default defineConfig({
  pack: {
    plugins: [Raw()],
  },
});
```

