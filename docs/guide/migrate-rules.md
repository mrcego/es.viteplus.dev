# Reglas de Migración

Esta referencia describe exactamente qué hace `vp migrate` a un proyecto: cómo actualiza las dependencias, reescribe las importaciones de origen y los scripts del paquete, y ajusta la configuración del gestor de paquetes. Consulta la [guía de migración](./migrate.md) para ver la descripción general del comando y el flujo de trabajo.

Excepto por [Antes de Migrar](#antes-de-migrar), que enumera los pasos que realizas tú mismo, todo lo que se describe a continuación es un comportamiento automático.

## Antes de Migrar

1. Ejecuta `vp upgrade` para que la CLI global tenga las reglas de migración más recientes. Un `vite-plus` local desactualizado no es un obstáculo: cuando la copia local del proyecto es más antigua, la migración delega en la CLI global.
2. Actualiza el proyecto a Vite 7+ y Vitest 4+ cuando sea necesario.
3. Ejecuta `vp migrate` desde la raíz del workspace. Usa `--no-interactive` en entornos automatizados.
4. Revisa cada manifiesto cambiado, la configuración del gestor de paquetes, la reescritura de código fuente y el lockfile generado.
5. Valida con `vp install`, `vp check`, `vp test` y `vp build`.

La migración es idempotente: ejecutarla nuevamente después de una migración exitosa no debería producir otro diff.

## Actualización frente a Configuración Completa (Upgrade vs. Full Setup)

En un proyecto que ya depende de `vite-plus`, `vp migrate` realiza solo una actualización: actualiza las dependencias y la configuración del gestor de paquetes, y finaliza las importaciones. No toca la configuración del proyecto.

- `--full` también ejecuta las acciones de configuración: hooks de git, configuración del editor, archivos del agente, migración de ESLint y Prettier, shims de framework, la corrección de `baseUrl` en tsconfig y la conversión de Volta a `.node-version`.
- `--full` comprueba una configuración existente de Renovate en busca del preset `group:vitePlus`. Consulta [Bots de Dependencias](./upgrade-project.md#bots-de-dependencias).
- `--hooks`, `--agent` y `--editor` optan por una sola acción de configuración sin `--full`.

Cuando una actualización predeterminada omite acciones de configuración que se aplicarían, imprime una sugerencia para ejecutar `vp migrate --full`. Los usos de ejecutores que `--full` conserva con una advertencia, como un comando `ts-node` que realiza verificación de tipos o una llamada a `require('ts-node').register()`, no activan la sugerencia. Los proyectos nuevos (que no son de Vite+) siempre ejecutan la migración completa.

## Herencia JSON de Oxlint

Cuando `.oxlintrc.json` o `.oxlintrc.jsonc` utiliza `extends`, `vp migrate` resuelve la ruta de cada archivo de forma relativa a la configuración que la declara. Crea configuraciones de TypeScript compartidas y las importa a través de `lint.extends`, incluida la herencia anidada. Oxlint aplica el orden de fusión existente, las severidades de reglas y las sobrescrituras. Un simple `vp lint` utiliza las reglas migradas sin necesidad de la opción `-c`.

La migración asume proyectos ESM. Las configuraciones compartidas se convierten en archivos hermanos `.ts`. Las importaciones desde configuraciones de JavaScript y TypeScript utilizan especificadores `.js`, que Vite y `vite-plus` resuelven al archivo `.ts` hermano. Para paquetes que comparten una única configuración base, la migración coloca la configuración compartida en la raíz del proyecto.

## Configuración de Pack

`vp migrate` actualiza los objetos estáticos de `pack` en `vite.config.*` y los objetos exportados en `tsdown.config.*` para [tsdown 0.23](https://github.com/rolldown/tsdown/releases/tag/v0.23.0). Esto también se ejecuta en proyectos Vite+ existentes sin `--full`, incluidos los paquetes del espacio de trabajo. Se admiten arrays y objetos directos devueltos por callbacks de `defineConfig`. Las configuraciones JSON de tsdown reciben las mismas actualizaciones tras fusionarse en `vite.config.ts`.

| Opción anterior                                                    | Opción actualizada                                                                                     |
| ------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------ |
| `bundle: false`                                                    | `unbundle: true`                                                                                       |
| `bundle: true`                                                     | Eliminada; el empaquetado (bundling) sigue siendo el valor por defecto                                 |
| `outExtension`                                                     | `outExtensions`                                                                                        |
| `publicDir`                                                        | `copy`                                                                                                 |
| `removeNodeProtocol: true`                                         | `nodeProtocol: 'strip'`                                                                                |
| `injectStyle`                                                      | `css.inject`                                                                                           |
| `inlineOnly` / `deps.onlyAllowBundle`                              | `deps.onlyBundle`                                                                                      |
| `noExternal`                                                       | `deps.alwaysBundle`                                                                                    |
| `skipNodeModulesBundle: true` / `deps.skipNodeModulesBundle: true` | `deps.neverBundle: true`                                                                               |
| `dts.tsgo` / `dts.oxc`                                             | Seleccionar con `dts.generator`; conservar objetos de opciones de generador y eliminar flags booleanos |
| `dts.cjsReexport`                                                  | Eliminada; tsdown genera declaraciones CJS por separado                                                |
| `--public-dir` en scripts de `tsdown` o `vp pack`                  | `--copy`                                                                                               |

La migración preserva los valores predeterminados anteriores estableciendo `deps.resolveDepSubpath` en `true` cuando esté ausente. Las comprobaciones de ATTW habilitadas reciben `profile: 'strict'` cuando no se ha definido ningún perfil. Los valores explícitos, incluido `false`, permanecen sin cambios.

Los ajustes insertados incluyen comentarios con enlaces a la documentación e instrucciones para adoptar los nuevos valores predeterminados. Elimina `deps.resolveDepSubpath: true` para [preservar las importaciones de subrutas externas tal como están escritas](https://tsdown.dev/options/dependencies#deps-resolvedepsubpath). Elimina el `attw.profile: 'strict'` insertado para usar el nuevo [perfil de resolución](https://tsdown.dev/options/lint#profiles) `esm-only`. Esto omite las comprobaciones de resolución de `node10` y CommonJS. Mantén cualquiera de los dos ajustes si tu paquete requiere el comportamiento anterior. La migración no añade estos comentarios a los ajustes explícitos.

`noExternal` se traslada a `deps.alwaysBundle`, preservando expresiones de coincidencia (matchers), referencias y métodos callback. Los valores existentes de `deps.alwaysBundle` se mantienen sin cambios.

Cuando `external` acompaña a cualquiera de las formas de `skipNodeModulesBundle`, los comparadores estáticos y las referencias a constantes locales se mueven a `inputOptions.external` antes de que se establezca `deps.neverBundle`. Las declaraciones y referencias a constantes se mantienen intactas. Esto preserva las reglas de coincidencia originales, incluidas las rutas de archivos externos. Los comparadores no admitidos, los `inputOptions` conflictivos y las reglas de dependencias específicas de declaraciones dejan el objeto pack sin cambios y generan una advertencia de migración manual.

La transformación no evalúa código de configuración. Los objetos con operadores spread, claves calculadas o duplicadas, y opciones antiguas y nuevas en conflicto requieren revisión manual. Los selectores booleanos dinámicos permanecen sin cambios. Las opciones no relacionadas de Vite y plugins se mantienen intactas. Ejecuta `vp pack` después de la migración para comprobar el resultado. Los requisitos de Node.js, la resolución de módulos de TypeScript y los valores de retorno programáticos de `build()` requieren una revisión independiente.

### Compilaciones de declaraciones con TypeScript Go

Si un paquete usa TypeScript 5 o 6 y selecciona `@typescript/native-preview` para la compilación de declaraciones, ejecuta `vp migrate` cuando actualices Vite+. La migración reconoce `pack.dts.generator: 'tsgo'` y la sintaxis anterior `dts.tsgo: true`. Instala TypeScript 7.1 o posterior en el paquete que suministra el compilador y elimina la dependencia de vista previa cuando no encuentra otro uso. Vite+ selecciona el lanzamiento estable que admite su plugin de declaraciones empaquetado, o una versión beta o candidato a lanzamiento hasta que exista ese lanzamiento estable. El informe de migración muestra la versión instalada. Los paquetes que comparten ese compilador también obtienen el nuevo comando `tsc`. Los proyectos que ya compilan declaraciones con `typescript@7.0` pueden seguir usándolo.

La migración conserva TypeScript 6 o anterior cuando algo necesita la API clásica de TypeScript. Esto aplica a un paquete que importa esa API, un paquete o dependencia directa cuyo rango de pares de `typescript` excluye la nueva versión, y una configuración que selecciona `generator: 'tsc'` con el mismo compilador. Entonces, la migración cambia `generator: 'tsgo'` a `generator: 'tsc'`, lo que compila declaraciones con el compilador existente, e informa el cambio. Cuando otro paquete ya compila la misma configuración con TypeScript 7, que no puede ejecutar `tsc`, la migración mantiene intactos la configuración y `@typescript/native-preview` e informa el conflicto. Para usar `tsgo` más adelante, actualiza `typescript` a 7.1 o posterior y vuelve a seleccionar `generator: 'tsgo'`.

La migración informa estas configuraciones para revisión: una configuración con selección dinámica de compilador o un `tsgo.path` personalizado, y una función de configuración con sentencias distintas de declaraciones de variables y un único `return` final. Después de declaraciones de variables, una llamada devuelta a `defineConfig` cuenta como el helper de configuración únicamente cuando el archivo importa `defineConfig` desde `vite-plus`, `vite`, `vitest/config`, `vite-plus/pack` o `tsdown`, y ninguna declaración local la reemplaza. De lo contrario, la migración informa la configuración para revisión. En TypeScript 7.1, `tsgo.path` identifica el ejecutable del servidor de API. La migración no cambia el compilador de una configuración que informa para revisión, y también informa cada otra configuración que carga el mismo compilador. Cuando otro paquete compila esa configuración con TypeScript 7, después de una actualización o ya antes de la migración, el informe solicita TypeScript 7.1 para el compilador revisado y mantiene `generator: 'tsgo'`. Cuando las declaraciones usan source maps, establece `compilerOptions.declarationMap: true` en el tsconfig. Con TypeScript 7, `vp pack` lo necesita para escribir mapas de declaraciones que apunten a los archivos fuente de TypeScript. [Notas de migración upstream](https://github.com/rolldown/tsdown/releases/tag/v0.23.5)

#### Sin `vp migrate`

Si actualizas Vite+ sin `vp migrate`, `vp pack` se detiene con un error como el siguiente para un paquete que aún usa `@typescript/native-preview`:

```
The selected TypeScript version does not support tsgo. Install `typescript@7.1.0-beta` or newer, or set `tsgo.moduleUrl` to a compatible version.
```

Realiza los mismos cambios que la migración:

1. En la configuración de pack, reemplaza `dts.tsgo: true` por `dts.generator: 'tsgo'`.
2. Encuentra el `typescript` que carga `vp pack`. Es el que se resuelve desde el `@voidzero-dev/vite-plus-core` instalado. Normalmente pertenece a la raíz del workspace. Con pnpm, un paquete que declara su propio `vite-plus` y `typescript` carga su propio compilador, también cuando `vp run` inicia su `vp pack`.
3. Si nada necesita la API clásica de TypeScript, actualiza `typescript` en ese paquete a 7.1 o posterior y mantén `generator: 'tsgo'`.
4. Si código que importa `typescript`, una herramienta como `knip` o TypeDoc, o un rango de pares de biblioteca necesita TypeScript 6 o anterior, conserva esa versión y cambia `generator: 'tsgo'` a `generator: 'tsc'`.
5. Elimina `@typescript/native-preview` cuando ningún script ejecute `tsgo` y ningún código importe el paquete.
6. Cuando las declaraciones usan source maps con `generator: 'tsgo'`, establece `compilerOptions.declarationMap: true` en el tsconfig.

Para mantener TypeScript 6 y aun así compilar declaraciones con `tsgo`, instala TypeScript 7.1 o posterior bajo un segundo nombre de paquete, por ejemplo `typescript-next` como alias `npm:typescript`. Luego apunta `pack.dts.tsgo.moduleUrl` hacia él:

```ts [vite.config.ts]
import { defineConfig } from 'vite-plus';

export default defineConfig({
  pack: {
    dts: {
      generator: 'tsgo',
      tsgo: { moduleUrl: import.meta.resolve('typescript-next') },
    },
  },
});
```

Ambos paquetes instalan un ejecutable `tsc`, y el gestor de paquetes puede enlazar el de `typescript-next`. Los scripts `tsc` existentes entonces ejecutan TypeScript 7. Para mantener el compilador clásico en scripts, ejecútalo por ruta en el paquete que declara `typescript`, por ejemplo `node ./node_modules/typescript/bin/tsc --noEmit`.

## Configuración de Caché de Tareas

`vp migrate` mueve `env`, `untrackedEnv`, `input` y `output` del nivel superior de cada tarea al objeto [`cache`](/config/run#cache) de la tarea. Actualiza objetos estáticos `run.tasks` en `vite.config.*`. Esto también se ejecuta en proyectos Vite+ existentes sin `--full`, incluyendo paquetes del workspace.

| Configuración previa de tarea | Configuración actualizada de tarea             |
| ----------------------------- | ---------------------------------------------- |
| Sin `cache`                   | Agrega `cache` con los ajustes movidos         |
| `cache: true`                 | Reemplaza `true` con los ajustes movidos       |
| `cache: { ... }`              | Agrega los ajustes movidos al objeto existente |

```ts
// Antes
build: {
  command: 'vp build',
  env: ['NODE_ENV'],
  input: [{ auto: true }, '!dist/**'],
},

// Después
build: {
  command: 'vp build',
  cache: {
    env: ['NODE_ENV'],
    input: [{ auto: true }, '!dist/**'],
  },
},
```

Los ajustes movidos mantienen su texto e indentación, y el paso de formateo descrito en [Después de la migración](#despues-de-la-migracion) los indenta dentro de `cache`. Los comentarios en su propia línea encima de un ajuste movido, y los comentarios `//` que le siguen en la misma línea, se mueven con él.

La transformación no evalúa código de configuración. Deja una tarea sin cambios e imprime una advertencia de migración manual cuando la tarea tiene:

- spreads, o claves computadas, escapadas o duplicadas;
- un ajuste movido escrito como método, como `input() { ... }`;
- un comentario entre un ajuste movido y su coma, o después del último ajuste en `cache`;
- un ajuste movido que ya existe en `cache`;
- un valor de `cache` distinto de `true` o un literal de objeto.

También advierte sobre tareas en un objeto `vite.config.*` que no es la configuración exportada en sí, como una variable a la que la configuración hace referencia o un objeto pasado a `mergeConfig`. Las tareas creadas en otros módulos, por ejemplo por una función auxiliar compartida, no se detectan. Mueve sus ajustes manualmente; `vp run` lista cada tarea que aún lo necesita.

Con `cache: false`, los ajustes movidos no tendrían efecto, así que decide si eliminarlos o habilitar el almacenamiento en caché. En un proyecto que por lo demás está actualizado, `vp migrate` imprime estas advertencias sin ejecutar el resto de la migración.

## Reglas de Dependencias

La migración preserva la política de declaración del gestor de paquetes del proyecto. Un campo `packageManager` o `devEngines.packageManager` existente sigue siendo la fuente de la verdad, mientras que un proyecto que solo depende de su lockfile permanece sin fijar. En particular, la migración no convierte la versión del gestor de paquetes utilizada para su propia instalación en un nuevo requisito exacto para colaboradores o CI. Cuando la migración infiere un gestor de paquetes no declarado, imprime una advertencia y señala `vp env pin` para proyectos que deseen optar por una fijación explícita.

Qué le sucede a cada dependencia del toolchain, de un vistazo:

| Dependencia                    | Qué sucede                                                                                                                                                                                                        |
| ------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `vite-plus`                    | Se agrega donde se migra el paquete; los rangos simples se vuelven a fijar al objetivo concreto, directamente o a través de un catálogo.                                                                          |
| `vite`                         | Las declaraciones existentes se mantienen y apuntan al alias del core. Bajo pnpm, se agrega como una dependencia de desarrollo directa donde sea necesario (ver [Vite y Sobrescrituras](#vite-y-sobrescrituras)). |
| `vitest`                       | Se elimina en el caso común de modo Node porque `vite-plus` lo proporciona de forma transitiva. Se mantiene o se agrega solo cuando se [requiere directamente](#cuando-se-requiere-vitest-directamente).          |
| `@vitest/*`                    | Los paquetes del ecosistema instalados directamente se alinean con la versión de Vitest empaquetada (ver [Paquetes del Ecosistema de Vitest](#paquetes-del-ecosistema-de-vitest)).                                |
| `@voidzero-dev/vite-plus-test` | Se elimina de todas partes: dependencias, sobrescrituras, resoluciones y alias de catálogo. Las importaciones se reescriben a la superficie actual de `vite-plus/test*`.                                          |

Vite+ empaqueta Oxlint, Oxfmt, tsdown, `@vitest/browser` y `@vitest/browser-preview`, por lo que la migración elimina sus entradas en `devDependencies`. Un paquete que también liste uno de ellos en `dependencies`, `optionalDependencies` o `peerDependencies` conserva cada declaración de este, incluida la copia de desarrollo. Dicho paquete publica o ejecuta la herramienta, y es posible que sus consumidores no usen Vite+. Un plugin de tsdown, por ejemplo, conserva `tsdown` como dependencia par y como la devDependency contra la que realiza pruebas. Sus importaciones de `tsdown` también permanecen intactas en lugar de moverse a `vite-plus/pack`. La migración también conserva las entradas de catálogo para estas declaraciones, de modo que una referencia `catalog:` conservada siga resolviéndose.

La misma regla aplica a las herramientas que reemplaza la migración: ESLint y sus plugins, Prettier y `prettier-plugin-*`, lint-staged, tsup, tsx, oxnode y ts-node. Un paquete que conserva tsup también conserva su configuración y scripts de tsup, porque la migración no ejecuta `tsdown-migrate` allí.

### Selección de Versión

- `vite-plus` se fija a la versión concreta de la CLI que ejecuta la migración, nunca al tag de distribución `latest`.
- El alias `vite` apunta a `@voidzero-dev/vite-plus-core` de la misma versión de Vite+.
- Un manifiesto respaldado por un catálogo puede contener `catalog:` o una referencia de catálogo con nombre. La migración mantiene la referencia y actualiza el valor del catálogo referenciado al objetivo concreto del toolchain.
- Se conservan las fijaciones de protocolos deliberadas: `workspace:`, `file:`, `link:`, `npm:`, `github:`, URLs de Git y URLs de HTTP.
- La migración reconcilia cada paquete del workspace, no solo el manifiesto raíz. Las sobrescrituras compartidas y los catálogos permanecen en la raíz del workspace; las dependencias que proporcionan un peer pertenecen a cada paquete que las necesita.

### Vite y Sobrescrituras (Overrides)

Puedes usar `vite-plus` en un paquete de pnpm sin declarar `vite`. El paquete `vite-plus` incluye una dependencia `vite` con alias hacia su core, la cual proporciona el par requerido de Vitest. La migración conserva la sobrescritura del workspace para otros consumidores de Vite, pero no agrega `vite` a un paquete únicamente porque utilice `vite-plus`.

Cuando un paquete instala directamente `vitest` administrado por Vite+, pnpm 11.18.0 y posterior aplican la sobrescritura del workspace al par Vite autoinstalado de Vitest. En versiones anteriores de pnpm, la migración agrega el alias del core a `devDependencies.vite` si el paquete no tiene ninguna declaración de `vite`. Esto permite que plugins como `@cloudflare/vitest-plugin` registren pruebas con el mismo ejecutor de Vitest que usa `vp test`.

La migración usa la versión resuelta de pnpm cuando está disponible. De lo contrario, usa la misma solución alternativa si el rango declarado permite una versión anterior o la versión es desconocida. Si una migración posterior elimina `vitest`, puedes eliminar `vite` manualmente una vez que el paquete deje de usarlo.

La migración conserva el rango público `peerDependencies.vite` del paquete. Si esta es la única declaración de Vite del paquete, pnpm 8 y 9 pueden dejar a Vitest sin su par Vite cuando `auto-install-peers=false`. Con la instalación automática de pares habilitada, pnpm 8 puede instalar Vite de upstream. En cualquier caso, agrega el alias del core de Vite+ del workspace a `devDependencies.vite` del paquete y conserva su rango público de pares.

Reglas relacionadas:

- Una declaración `vite` directa nunca se elimina simplemente porque exista una sobrescritura raíz.
- Se normalizan las declaraciones simples o desactualizadas; se mantienen las referencias a catálogos con nombre.
- Cuando la migración establece o elimina la fijación propia de un paquete (`"."`) en una sobrescritura de npm o Bun, las entradas secundarias como `overrides.vite.postcss` permanecen en `package.json`.
- La regla de entrada directa anterior es específica de pnpm. Bun duplica su alias de core como una dependencia directa para su resolución de pares, y los diseños de proveedores de navegadores de npm pueden necesitar una entrada `vite` de nivel superior para que los paquetes anidados de Vitest puedan resolver `vite`.

### Cuando se Requiere Vitest Directamente

La migración mantiene o agrega un paquete local `vitest` en la versión exacta integrada cuando se cumple cualquiera de las siguientes condiciones:

- una dependencia instalada tiene una peer dependency de `vitest` no opcional, ya sea exacta o un rango;
- el paquete utiliza el modo navegador de Vitest o un proveedor de navegador opcional;
- la configuración de código fuente o de TypeScript conserva una referencia a `vitest` de upstream;
- el paquete declara `@nuxt/test-utils`; o
- los metadatos de dependencia no están disponibles y un `vitest` directo existente podría estar satisfaciendo una peer dependency requerida desconocida.

La detección lee los metadatos de pares instalados, por lo que integraciones como `vite-plugin-gherkin` se manejan incluso si sus nombres no contienen `vitest`.

Cuando un paquete califica, la migración:

- agrega `vitest` a ese paquete, no de forma indiscriminada a cada paquete del workspace;
- usa la referencia de catálogo existente cuando sea compatible; de lo contrario, usa la versión exacta integrada; y
- mantiene una sobrescritura o resolución del workspace coincidente para que el grafo resuelva una única versión de Vitest.

Una declaración de peer dependency por sí sola no instala Vitest. Si una declaración `peerDependencies.vitest` sobreviviente utiliza una entrada de catálogo que la migración eliminará, se resuelve primero al rango de pares público.

### Paquetes del Ecosistema de Vitest

Los paquetes oficiales actuales de `@vitest/*` generalmente se publican sincronizados con Vitest. La migración alinea los que el proyecto instala directamente, incluyendo `@vitest/coverage-v8`, `@vitest/coverage-istanbul`, `@vitest/ui` y `@vitest/web-worker`:

- cuando el gestor de paquetes admite catálogos, se referencian a través del catálogo del toolchain: se conserva una referencia existente `catalog:` / `catalog:<name>`, se agrega una entrada de catálogo para cualquier paquete que carezca de ella y cada entrada se actualiza a la versión de Vitest integrada;
- cuando los catálogos no son compatibles (npm, un proyecto de bun independiente o un pnpm/Yarn anterior a los catálogos), se escribe en su lugar la versión concreta integrada.

Paquetes que **no** se alinean:

- `@vitest/eslint-plugin` sigue su propia línea de versiones;
- `@vitest/coverage-c8` se detuvo en una versión anterior y no tiene versión de Vitest 4; y
- las integraciones de terceros `vitest-*` conservan sus propias versiones compatibles, aunque su peer dependency de Vitest requerida aún puede activar la [provisión directa](#cuando-se-requiere-vitest-directamente).

Para el modo navegador, Vite+ empaqueta el entorno de ejecución base `@vitest/browser` y `@vitest/browser-preview`. La migración conserva una declaración para cualquiera de los dos paquetes si una importación preservada lo utiliza. Por ejemplo, una importación desde `@vitest/browser/context` necesita `@vitest/browser`. De lo contrario, la migración elimina estos paquetes empaquetados de las dependencias directas del proyecto. Los proveedores de Playwright y WebdriverIO siguen siendo opcionales: un proveedor conservado o inyectado se referencia a través del catálogo de herramientas preferido en la versión de Vitest integrada (o se escribe concretamente cuando los catálogos no son compatibles), y su par `playwright` o `webdriverio` se instala junto con él.

Los proveedores se detectan antes de que se reescriban las importaciones. Esto cubre proyectos heredados que aliaron `vitest` a `@voidzero-dev/vite-plus-test` e importan desde `vitest/browser-<provider>`, `vitest/browser/providers/<provider>` o `vitest/plugins/browser-<provider>`: esas importaciones aún instalan la dependencia `@vitest/browser-playwright` o `@vitest/browser-webdriverio` correspondiente y su par del framework.

## Reglas de Reescritura de Código Fuente

La migración omite las reescrituras de importaciones de Vite y Vitest en los archivos donde la configuración raíz de lint desactiva `vite-plus/prefer-vite-plus-imports`. Si una plantilla fuera del workspace depende de la dependencia de un ancestro para una importación de Vitest preservada, la migración conserva esa declaración. Consulta [Mantener importaciones de upstream en plantillas y ejemplos](./migrate.md#mantener-importaciones-de-upstream-en-plantillas-y-ejemplos).

### Importaciones de `vite`

Las importaciones de `vite` y `vite/*` se reescriben a `vite-plus` **solo en los archivos de entrada de configuración**: `vite.config.*`, `vitest.config.*` y cualquier archivo de configuración que la migración haya resuelto. Todos los demás archivos mantienen sus importaciones de `vite` por dos razones:

- `vite-plus` no es un superconjunto garantizado de la superficie expuesta de Vite. Solo posee `defineConfig`, `defineProject`, `lazyPlugins` y `resolveConfigFromFile`, por lo que reescribir un símbolo de paso como `createBuilder` o `loadConfigFromFile` (incluso en posiciones de tipo `typeof import('vite')`) puede fallar.
- Una importación de `vite` no reescrita todavía se resuelve a través del alias `@voidzero-dev/vite-plus-core` en un proyecto de Vite+.

Los paquetes de plugins (un nombre sin ámbito que comienza con `vite-plugin-` o `unplugin-`, o `vite` en `peerDependencies`/`dependencies`) omiten la reescritura incluso en archivos de configuración. Solo el especificador `vite` está dentro del alcance de esta regla.

`vite/rolldown` y `vite/rolldown/*` nunca se reescriben, ya que `vite-plus` no exporta esas subrutas; continúan resolviéndose a través del alias core.

Las declaraciones de aumento de módulo `declare module 'vite'` siguen la misma regla y se conservan fuera de los archivos de configuración. A través del alias del core, alcanzan el mismo módulo `@voidzero-dev/vite-plus-core` cuyos tipos `UserConfig` utiliza `defineConfig` de `vite-plus`, por lo que siguen funcionando después de la migración; `vite-plus` en sí no exporta ningún símbolo `UserConfig`, por lo que una declaración de aumento `declare module 'vite-plus'` reescrita no se fusionaría con nada. Las extensiones dirigidas a la propia superficie de `vite-plus` se escriben contra `vite-plus` manualmente.

### Importaciones de `vitest` y Navegador

- Las importaciones ordinarias de `vitest` y `vitest/*` se reescriben a `vite-plus/test*`.
- Las importaciones de proveedores heredados de Playwright y WebdriverIO se detectan antes de esta reescritura para que no se pierdan sus dependencias de proveedores opcionales.
- Las importaciones de `@vitest/browser*` con ámbito se reescriben a las exportaciones correspondientes de `vite-plus/test/browser*`, aprovisionando proveedores opcionales cuando sea necesario.
- Las importaciones existentes de `vite-plus/test*` se dejan sin cambios.

### Importaciones de Plugins JS de Oxlint

Vite+ empaqueta Oxlint, por lo que la migración elimina una dependencia independiente de `oxlint`. Tus propios plugins JS de Oxlint importan la API de autoría por nombre. Esa importación deja de resolverse cuando la dependencia desaparece y `vp lint` fallará al cargar el plugin.

La migración redirige esas importaciones hacia Vite+:

- Reescribe `@oxlint/plugins` a `vite-plus/lint/plugins`.
- Reescribe `oxlint/plugins-dev` a `vite-plus/lint/plugins-dev`.
- Reescribe `oxlint` a `vite-plus/lint/plugins` cuando la importación nombra una exportación de la API de autoría, como `defineRule`, `definePlugin` o `Context`. Las versiones más antiguas de Oxlint exponían esa API desde la entrada principal; ahora reside en `@oxlint/plugins`.

Una importación a través de Vite+ siempre coincide con la versión de Oxlint empaquetada en Vite+. No necesitas fijar un segundo paquete. La importación también se resuelve desde cualquier paquete que ya dependa de `vite-plus`.

La migración deja tres formas intactas:

- Importaciones de `oxlint` que nombran únicamente la superficie de configuración, como `defineConfig`, `OxlintConfig` o `OxlintOverride`. Estas continúan resolviéndose contra el paquete independiente.
- Importaciones por defecto y de espacio de nombres (namespace) de `oxlint`. Al no nombrar una exportación específica, la migración no puede distinguir entre ambas superficies.
- Importaciones simples con efectos secundarios de `oxlint`, por la misma razón.

La migración también omite un paquete que declara `oxlint` o `@oxlint/plugins` en `dependencies`, `optionalDependencies` o `peerDependencies`. Estas dependencias pueden suministrar un plugin de Oxlint publicado cuyos consumidores podrían no ejecutar Vite+.

La limpieza conserva una dependencia de desarrollo de `@oxlint/plugins` cuando el código fuente, los alias de importación de paquetes o los plugins construidos aún hacen referencia a ella. Esto incluye la salida ignorada en directorios como `dist`, `build` y `out`.

### Minificación con esbuild

Vite 8 ya no instala esbuild, por lo que `build.minify: 'esbuild'` y `build.cssMinify: 'esbuild'` hacen fallar la compilación después de la actualización. La migración encuentra estos valores en `vite.config.*`, en el nivel superior y bajo `environments.<name>.build`, y pregunta qué hacer:

- **Switch** (el valor predeterminado, y la única opción con `--no-interactive`): la migración establece cada valor en `true`. Vite 8 entonces minifica JavaScript con Oxc y CSS con Lightning CSS.
- **Keep esbuild**: la migración agrega `esbuild` a `devDependencies` y deja la configuración sin cambios.

Los minificadores integrados no leen los ajustes de minificación de esbuild en la opción `esbuild`. Oxc ignora ajustes como `esbuild.drop` y `esbuild.pure`, y Lightning CSS ignora `esbuild.charset` y `esbuild.legalComments`. Cuando el cambio modifica el minificador de una compilación que los usa, la migración nombra cada uno en una advertencia. Esto cubre un proyecto que importa la configuración cambiada desde otro paquete, una configuración donde otro entorno conserva esbuild y ajustes que un plugin agrega únicamente mientras esbuild minifica. La advertencia nombra los valores cambiados para volver a configurarlos si conservas esbuild. Migra los ajustes de JavaScript a `build.rolldownOptions.output.minify`, comprueba la salida CSS o conserva esbuild. `esbuild.supported` impide que esbuild emita la sintaxis que deshabilita. Oxc reduce la sintaxis para `build.target` en su lugar, así que define el target en lugar de ese ajuste. esbuild agrega `esbuild.banner` y `esbuild.footer` a cada chunk después de minificarlo, así que define `build.rolldownOptions.output.postBanner` y `postFooter` en su lugar. Después del cambio, Vite aplica `esbuild.define` únicamente a módulos TypeScript y JSX, así que define la opción `define` de nivel superior en su lugar. Un ajuste cuenta cuando la configuración o un plugin lo suministran, también cuando su valor coincide con un predeterminado de Vite como `legalComments: 'none'`.

La migración no edita un proyecto que declara `esbuild` en su propio `package.json` o en la raíz del workspace, porque su compilación sigue funcionando. Si dicho proyecto importa una configuración que la migración cambió, aún recibe la advertencia de ajustes. La migración edita únicamente valores literales que puede leer sin ejecutar la configuración. Realiza estas ediciones después de los pasos que pueden detener la migración, como una configuración inline de tsup, para que una reejecución siga encontrando los valores. Resuelve cada configuración de Vite antes y después del cambio y compara el minificador de cada entorno. Cambia los valores en cada paquete del workspace antes de volver a resolver cualquier configuración, porque una configuración puede importar otra.

Después del cambio, la migración resuelve cada configuración como lo hace `vp build`, en modo producción. Cuando la configuración resuelta sigue seleccionando esbuild a través de otro valor, como un operador ternario sobre `mode`, un helper que devuelve las opciones de compilación u opciones `build` que hereda un entorno, la migración advierte y deja el valor para que lo cambies tú. La migración lee el valor que usa cada entorno, por lo que un valor de nivel superior que cada entorno sobrescribe no recibe advertencia. La advertencia nombra `build.minify`, o una ruta de entorno como `environments.client.build.minify` cuando solo ese entorno selecciona esbuild. Cuando un script en `package.json` ejecuta `vite build --ssr`, la migración también resuelve la configuración como lo hace esa compilación, en un proceso separado, y comprueba el entorno SSR que crea la compilación.

### Qué No Se Reescribe Nunca

- `declare module 'vitest'` y `declare module '@vitest/browser*'`: las declaraciones de aumento de módulo deben conservar la identidad del módulo upstream.
- Las referencias que quedan atrás, como `compilerOptions.types`, `require.resolve`, `import.meta.resolve` y `vitest/package.json`, requieren un Vitest local en el paquete (ver [Cuando Vitest es requerido directamente](#cuando-se-requiere-vitest-directamente)).
- En un paquete que declara `@nuxt/test-utils`, cada especificador de módulo `vitest` y `vitest/*` se conserva en todo el paquete: la transformación de Nuxt requiere la identidad upstream y, de lo contrario, puede inyectar una importación `vi` duplicada. Esta excepción no se aplica a paquetes hermanos ni a importaciones de `@vitest/browser*` con ámbito.

La regla de lint `prefer-vite-plus-imports` sigue la misma excepción de Nuxt, por lo que la corrección automática de lint también conserva estas importaciones.

## Reglas de Reescritura de Scripts de Paquetes

La migración reescribe los comandos proporcionados por el toolchain de Vite+ en los scripts de `package.json` mientras conserva sus argumentos:

| Antes         | Después                                                |
| ------------- | ------------------------------------------------------ |
| `vite`        | `vp dev`, o el subcomando `vp` correspondiente         |
| `vitest`      | `vp test`                                              |
| `oxlint`      | `vp lint`                                              |
| `oxfmt`       | `vp fmt`                                               |
| `tsdown`      | `vp pack`                                              |
| `lint-staged` | `vp staged`                                            |
| `eslint`      | `vp lint`, cuando se ejecuta su migración opcional     |
| `prettier`    | `vp fmt`, cuando se ejecuta su migración opcional      |
| `tsup`        | `vp pack`, cuando se ejecuta su migración opcional     |
| `tsx`         | `vpx`, cuando se ejecuta su migración opcional         |
| `oxnode`      | `vpx`, cuando se ejecuta su migración opcional         |
| `ts-node`     | `vpx`, para comandos compatibles solo de transpilación |

Para los comandos lanzados a través de `bunx`, la migración conserva `bunx` y su flag `--bun` (manteniendo el entorno de ejecución elegido por el usuario) y reescribe solo el comando gestionado. tsx es la excepción: `bunx tsx` se convierte en `vpx`, y `bunx --bun tsx` conserva tsx (consulta [tsx a `vpx`](#tsx-a-vpx)). Esto también funciona cuando `bunx` sigue a un delimitador de inicio de comando como `run` o `--`:

| Antes                                                   | Después                                                  |
| ------------------------------------------------------- | -------------------------------------------------------- |
| `bunx --bun vite build`                                 | `bunx --bun vp build`                                    |
| `bunx --bun vitest run`                                 | `bunx --bun vp test run`                                 |
| `portless --tailscale run bunx --bun vite`              | `portless --tailscale run bunx --bun vp dev`             |
| `dotenv -e .env.test -- bunx --bun oxlint --type-aware` | `dotenv -e .env.test -- bunx --bun vp lint --type-aware` |

Los comandos de `bunx` no relacionados y otras formas de ejecutores de paquetes permanecen sin cambios.

Cuando la migración busca usos de tsx, oxnode y ts-node para migrar, y cuando reescribe sus shebangs, omite los directorios que `.gitignore` excluye, como un `bower_components` incluido en el repo. Aún los lee antes de eliminar la devDependency de un ejecutor, porque archivos ignorados como la salida de compilación pueden cargar el ejecutor.

### tsx a `vpx`

Cuando un script de `package.json`, una tarea de lint-staged o un shebang `#!/usr/bin/env tsx` ejecuta [tsx](https://tsx.is), la migración propone trasladarlo a [`vpx`](/guide/vpx), el ejecutor de scripts de TypeScript de Vite+. Reescribe scripts y tareas de lint-staged en `package.json` y archivos JSON de lint-staged, así como shebangs `#!/usr/bin/env tsx` en archivos de script:

| Antes                                                                      | Después                                            |
| -------------------------------------------------------------------------- | -------------------------------------------------- |
| `tsx src/seed.ts --rows 10`                                                | `vpx src/seed.ts --rows 10`                        |
| `tsx watch --include "*.json" src/a.ts`                                    | `vpx --watch --include "*.json" src/a.ts`          |
| `npx tsx a.ts`, `pnpm exec tsx a.ts`, `pnpm dlx tsx a.ts`, `bunx tsx a.ts` | `vpx a.ts`                                         |
| `node --import tsx ./a.ts`                                                 | `node --import vite-plus/register ./a.ts`          |
| `node --import=tsx --test`                                                 | `node --import=vite-plus/register --test`          |
| `NODE_OPTIONS='--import tsx' mocha`                                        | `NODE_OPTIONS='--import vite-plus/register' mocha` |
| `cross-env NODE_ENV=dev tsx a.ts`                                          | `cross-env NODE_ENV=dev vpx a.ts`                  |
| `concurrently "tsx watch a.ts" "vp dev"`                                   | `concurrently "vpx --watch a.ts" "vp dev"`         |

`tsx watch` se convierte en `vpx --watch`, nunca en `vpx watch`, que ejecutaría el paquete npm `watch`. Las opciones de Node.js y las opciones de watch de tsx conservan su orden, y `--no-cache` se elimina. Un comando entrecomillado solo se reescribe para programas que lo ejecutan, como `concurrently`, `nodemon --exec`, `sh -c` y `cross-env-shell`; un argumento entrecomillado de otros programas, como en `echo "tsx a.ts"`, se trata como datos. `vpx` requiere las mismas versiones de Node.js que el propio Vite+, y la migración ya actualiza las fijaciones incompatibles a ellas (consulta [Vitest 5](/guide/vitest-v5)).

Las formas simples `node --import tsx` y `node --import=tsx` conservan Node.js, sus opciones, wrappers y argumentos. Utilizan [`vite-plus/register`](/guide/vpx#usar-nodejs-directamente), por lo que Node.js conserva su comportamiento de eval, descubrimiento de pruebas y watch nativo. Las asignaciones literales de `NODE_OPTIONS` también se migran, incluidas las asignaciones a través de `cross-env` y ejecutores de comandos conocidos. `vite-plus/register` acepta `TSX_TSCONFIG_PATH` como respaldo. Las asignaciones que también cargan un hook heredado de tsx, o alcanzan un comando que aún necesita tsx, permanecen sin cambios.

Para el ejecutable tsx y las formas de cargador heredadas como `--loader tsx/esm` y `-r tsx/cjs`, la migración mantiene las reglas existentes de `vpx`. Conserva tsx, con una advertencia, ante `--eval`, `--print` o `--check`, el REPL, `--test` sin archivos o en modo watch, una entrada sin extensión de archivo, o comandos que carguen tsx mediante `NODE_OPTIONS`. Los comandos con tuberías (pipes), variables o subshells también permanecen sin cambios. `vpx` también acepta `TSX_TSCONFIG_PATH` como respaldo; un `--tsconfig` explícito tiene prioridad.

Ambas rutas de migración leen los scripts que nombra un comando, incluidos los módulos locales `--require` e `--import`. Conservan tsx cuando un script aún no existe (por ejemplo, si un comando anterior lo genera) o cuando el cargador de Vite+ fallaría con él: un `require()` de `./a.js` que solo tsx resuelve a `a.ts`, un archivo `.cts` con `import` o `export`, o un archivo que mezcle `import` con `__dirname`, `__filename`, `require()` o `module.exports` en un paquete sin `"type": "module"`. Esta comprobación omite globs y scripts tras un `cd` u otro cambio de estado de la terminal, y lee únicamente los archivos que nombra un comando, no los módulos que estos importan. No comprueba otras diferencias del compilador, como decoradores estándar, `paths` de tsconfig en `require()` o un `module` de tsconfig establecido en `node16` o `nodenext`; el cargador informa de ello cuando el script se ejecuta. Un paquete que incluya tsx en `dependencies`, `optionalDependencies` o `peerDependencies` también lo conserva, ya que el reemplazo proviene de la devDependency de `vite-plus`.

La migración elimina la devDependency `tsx` únicamente cuando ya nada utiliza tsx: ningún script conservado, ninguna importación de `tsx` o sus subrutas como `tsx/esm/api` (en código fuente, salida de compilación o un alias `imports` de `package.json`), ningún shebang, ninguna configuración de herramientas como `--import=tsx` en `package.json` o en una configuración JSON o JavaScript, y ningún comando tsx en flujos de trabajo de CI, hooks de git o scripts de terminal. La dependencia de la raíz se mantiene mientras algún paquete del espacio de trabajo siga usando tsx, y la dependencia de un paquete se mantiene mientras lo haga un paquete anidado bajo él. Cuando tsx se conserva, la advertencia indica qué elemento lo sigue utilizando.

Las configuraciones de herramientas y archivos fuente requieren ediciones manuales. Por ejemplo, cambia `nodeArguments: ['--import=tsx']` a `nodeArguments: ['--import=vite-plus/register']`, o la configuración de Mocha `"import": "tsx"` a `"import": "vite-plus/register"`. Conserva tsx si el proyecto utiliza sus APIs programáticas.

Consulta [Venir desde tsx](/guide/vpx#venir-desde-tsx) para conocer las demás diferencias.

### oxnode a `vpx`

La migración ofrece reemplazar `oxnode`, el comando de `@oxc-node/cli`, por `vpx`. Reescribe scripts de `package.json`, tareas de lint-staged en `package.json` y archivos JSON, así como shebangs `#!/usr/bin/env oxnode`. Los shebangs de precarga de Node.js como `#!/usr/bin/env -S node --import @oxc-node/core/register` conservan Node.js y usan `vite-plus/register`, incluso en scripts sin extensión. La migración preserva la sintaxis de `env` del shebang, sus flags y rutas relativas. En un proyecto que ya utiliza Vite+, ejecuta `vp migrate --full` para incluir esta migración.

| Antes                                                     | Después                                              |
| --------------------------------------------------------- | ---------------------------------------------------- |
| `oxnode ./scripts/seed.ts`                                | `vpx ./scripts/seed.ts`                              |
| `oxnode -C dev ./build.ts`                                | `vpx -C dev ./build.ts`                              |
| `oxnode watch --include "config/*.json" ./server.ts`      | `vpx --watch --include "config/*.json" ./server.ts`  |
| `node --import @oxc-node/core/register ./scripts/seed.ts` | `node --import vite-plus/register ./scripts/seed.ts` |
| `NODE_OPTIONS='--import @oxc-node/core/register' mocha`   | `NODE_OPTIONS='--import vite-plus/register' mocha`   |

Las formas `node --import @oxc-node/core/register` y `register.mjs` conservan Node.js, sus wrappers, argumentos y modos nativos de watch, eval y prueba. Las asignaciones literales de `NODE_OPTIONS` también usan la precarga pública. Los comandos que usan el ejecutable `oxnode` siguen las reglas de `vpx` en su lugar: `oxnode --watch` se mantiene sin cambios porque inicia el watcher de Node.js, mientras que `oxnode watch` y `vpx --watch` usan el watcher de oxc-node.

Los comandos que establecen explícitamente `OXC_TRANSFORM_ALL` en cualquier valor distinto de `typescript` se mantienen sin cambios. Las asignaciones no vacías de `VP_SCRIPT_TSCONFIG` y `TSX_TSCONFIG_PATH` también se mantienen sin cambios porque modificarían la selección de configuración. Los comandos que leen un archivo de entorno se mantienen sin cambios porque pueden seleccionar un modo de transformación diferente. La migración comprueba el script nombrado y las precargas locales en busca de uso de la API independiente de oxc-node, lo que configuraría un cargador diferente tras la migración; no sigue sus importaciones.

Los hooks asíncronos personalizados `--loader` y `--experimental-loader` conservan su orden original cuando la importación de registro cambia. Esto admite cargadores del proyecto para resolución y assets junto con el cargador de TypeScript de Vite+. No establece compatibilidad con un segundo transformador de TypeScript o cadenas arbitrarias sincrónicas de `module.registerHooks()`.

Los comandos directos de `oxnode` y los comandos de precarga de Node.js se mantienen sin cambios cuando un `--require` o `--import` adicional puede alterar la configuración del cargador. Los comandos de Node.js también se mantienen sin cambios cuando el código inline todavía llama a APIs independientes de oxc-node. La migración comprueba los cargadores locales explícitos en shebangs relativos al paquete propietario en busca de referencias a la API independiente, sin seguir sus importaciones. Deja las rutas sin cambios: en tiempo de ejecución, las rutas relativas de cargadores usan el directorio de trabajo del invocador, no el directorio del script.

Las dependencias de desarrollo `@oxc-node/cli` y `@oxc-node/core` se eliminan únicamente cuando ningún uso restante las necesita. Las referencias a cargadores, importaciones de API, comandos de CI, hooks y scripts de terminal pueden mantener instaladas estas dependencias. La migración también comprueba los archivos indicados por `--env-file` y `--env-file-if-exists`, independientemente de su nombre de archivo. Si no puede resolver o leer un archivo de entorno, conserva las dependencias para su revisión manual. Las dependencias de runtime y peer se mantienen intactas.

### ts-node a `vpx`

La migración ofrece reemplazar los comandos compatibles de ts-node por `vpx` únicamente cuando la verificación de tipos está explícitamente deshabilitada. `ts-node` simple realiza verificación de tipos antes de la ejecución; `vpx` transpila TypeScript sin verificar tipos (consulta [Por qué no hay verificación de tipos en vpx](/guide/vpx#por-que-no-hay-comprobacion-de-tipos)). Para evitar omitir silenciosamente errores de tipo, la migración requiere `--transpile-only`, `-T`, `TS_NODE_TRANSPILE_ONLY=true`, o `transpileOnly: true` en el bloque `ts-node` de `tsconfig.json`.

| Antes                                                             | Después                                         |
| ----------------------------------------------------------------- | ----------------------------------------------- |
| `ts-node --transpile-only ./seed.ts`                              | `vpx ./seed.ts`                                 |
| `ts-node -T ./build.ts`                                           | `vpx ./build.ts`                                |
| `ts-node -T --project tsconfig.build.json ./build.ts`             | `vpx --tsconfig tsconfig.build.json ./build.ts` |
| `ts-node -T -P tsconfig.build.json ./build.ts`                    | `vpx --tsconfig tsconfig.build.json ./build.ts` |
| `ts-node -T --compiler-options '{"module":"commonjs"}' ./seed.ts` | `vpx ./seed.ts`                                 |
| `TS_NODE_TRANSPILE_ONLY=true ts-node ./seed.ts`                   | `vpx ./seed.ts`                                 |
| `cross-env TS_NODE_TRANSPILE_ONLY=1 ts-node ./seed.ts`            | `cross-env vpx ./seed.ts`                       |
| `pnpm exec ts-node -T ./seed.ts`                                  | `vpx ./seed.ts`                                 |

La migración maneja argumentos de Node.js precedidos por `--`, flags de ts-node y nombres de ejecutores de paquetes de forma consistente con otras reglas. Reemplaza la opción de proyecto de ts-node con `--tsconfig`. Las opciones del compilador serializadas inline se eliminan cuando solo configuran opciones de emisión que `vpx` no necesita; las opciones incompatibles impiden la migración. Las variables `TS_NODE_TRANSPILE_ONLY` se eliminan del comando migrado.

Las variables `TS_NODE_PROJECT` en línea se preservan cuando nombran una configuración fija. La migración no las reescribe a `--tsconfig` porque `vpx` no lee esa variable, pero conservarlas documenta la intención para la revisión del usuario. Un comando que utiliza tanto una variable de proyecto como un flag explícito de proyecto permanece sin cambios cuando entran en conflicto.

La configuración de transpile-only en `tsconfig.json` debe resolverse inequívocamente para el script. La migración comprueba la jerarquía de herencia `extends` de `tsconfig.json` en busca de `ts-node.transpileOnly`, resolviendo rutas relativas y paquetes instalados en `node_modules`. Conserva el comando cuando la configuración no se puede leer, cuando una herencia circular no se puede resolver, o cuando el directorio de trabajo del comando no tiene configuración pero el archivo de entrada descubriría una diferente. La migración no analiza los módulos importados en busca de archivos de configuración adicionales.

Los compiladores personalizados, transpiladores, SWC, sobrescrituras de compilador de ts-node, herencia de configuración no compatible, eval y uso del REPL se mantienen sin cambios. Los archivos de entorno, archivos de configuración de Node.js, precargas adicionales y asignaciones no compatibles de `NODE_OPTIONS` también mantienen el comando original porque pueden modificar la configuración de ts-node antes del registro. Las asignaciones no vacías de `VP_SCRIPT_TSCONFIG`, `TSX_TSCONFIG_PATH` o `OXC_TSCONFIG_PATH` se mantienen sin cambios porque seleccionarían una configuración diferente. La migración comprueba los scripts nombrados en busca de incompatibilidades de módulos conocidas; no sigue sus importaciones. Los scripts migrados utilizan las [reglas de tsconfig y módulos de vpx](/guide/vpx#tsconfig).

Las entradas con importaciones estáticas o reexportaciones de valores CommonJS también permanecen sin cambios. Esto incluye enlaces nombrados, de espacio de nombres y predeterminados, archivos `.js` en paquetes CommonJS y puntos de entrada de paquetes. La migración comprueba la resolución tanto de import como de require sin ejecutar dependencias. Los destinos no resueltos y los destinos que difieren entre estos modos permanecen sin cambios para revisión manual. Incluso `esModuleInterop: true` puede desempaquetar un valor `__esModule.default` de CommonJS de forma diferente a Node.js, por lo que esa configuración por sí sola no hace segura una importación predeterminada. Las importaciones y exportaciones de solo tipos, las importaciones utilizadas solo para efectos secundarios, los destinos de módulos ES verificados y los enlaces incorporados nombrados de Node.js no activan esta comprobación.

Al igual que con oxnode, la migración reescribe scripts de paquetes, tareas de lint-staged en JSON y shebangs de env compatibles. Los shebangs que necesitan una configuración fijada permanecen sin cambios porque la ruta de configuración depende del directorio de trabajo del invocador. Los proyectos existentes de Vite+ usan `vp migrate --full`. La dependencia de desarrollo `ts-node` se elimina únicamente cuando ningún comando, cargador, importación de API o referencia de configuración restante la necesita. Las dependencias de runtime y peer permanecen, y `typescript` no se elimina.

## Reglas de Integración Continua

La migración reemplaza referencias exactas a `voidzero-dev/setup-vp@v1` en los flujos de trabajo de GitHub Actions y acciones compuestas bajo `.github` con la versión exacta más reciente de `setup-vp` conocida por esa versión de Vite+. La etiqueta congelada `v1` ya no recibe nuevas versiones. Las versiones exactas existentes y los SHAs de commit se mantienen sin cambios.

## Reglas de Versión de Node.js

La migración convierte la fijación de Volta `volta.node` a `.node-version`, ya que Vite+ no lee Volta. En un proyecto Vite+ existente, esta conversión forma parte del conjunto de configuración completa, por lo que se ejecuta con `vp migrate --full`; las migraciones nuevas la ejecutan incondicionalmente.

- Cuando existe `.node-version` o `.nvmrc`, la migración lo conserva y omite la conversión de Volta. Vite+ lee ambos archivos directamente (consulta [Selección de Node.js](/guide/env#selección-de-node-js)).

## Reglas de Gestores de Paquetes

### pnpm

**Ubicación de la configuración raíz.** pnpm 10.6.2+ utiliza `pnpm-workspace.yaml` como la única fuente para las configuraciones raíz admitidas. La migración mueve los campos `package.json#pnpm` reconocidos allí, incluyendo sobrescrituras, reglas de pares, configuraciones de parches, extensiones de paquetes, política de arquitectura y compilación, configuración de auditoría/actualización y dependencias de configuración. Elimina el objeto `pnpm` cuando queda vacío y conserva las claves desconocidas que puedan pertenecer a otras herramientas.

- Cuando ambos archivos definen la misma configuración migrada, las entradas del objeto se fusionan de forma recursiva y se conservan las entradas del array únicas. Los valores de `package.json#pnpm` ganan en las hojas escalares en conflicto, mientras que se conservan las entradas hermanas exclusivas del workspace.
- Antes de pnpm 10.6.2, estas configuraciones permanecen en `package.json#pnpm`. (El soporte para configuraciones de workspace llegó de forma incremental: 10.5.0 en general, 10.5.1 para sobrescrituras, 10.6.2 para `peerDependencyRules`. pnpm 11 ya no lee las configuraciones heredadas de `package.json`).

**Catálogos (Catalogs).** Los catálogos son una característica independiente, admitida desde pnpm 9.5.0, independiente del límite de configuración anterior. Incluso por debajo de 10.6.2, donde las sobrescrituras permanecen en `package.json#pnpm`, la migración todavía reescribe el catálogo del workspace eliminando los alias de envoltura obsoletos y mantiene las sobrescrituras `catalog:` como referencias en lugar de integrarlas directamente en versiones concretas.

- Las referencias de dependencia, los catálogos predeterminados y nombrados, las sobrescrituras y las reglas `peerDependencyRules` se mantienen coherentes entre sí.
- pnpm acepta el catálogo predeterminado lógico como `catalog` de nivel superior o `catalogs.default`, pero no ambos. La migración conserva la forma existente y nunca crea la otra forma a su lado.
- Cuando un catálogo nombrado existente ya posee `vite-plus`, `vite` o `vitest`, la migración reutiliza ese catálogo de herramientas gestionado para las dependencias y sobrescrituras recién agregadas. Crea un catálogo predeterminado de nivel superior solo cuando no se puede reutilizar ningún catálogo gestionado o predeterminado.

**Reglas de pares.** La versión del core codifica la versión de Vite empaquetada: el core `8.3.5000` empaqueta Vite `8.3.5` (consulta el [RFC](https://github.com/voidzero-dev/vite-plus/blob/main/rfcs/core-version-alignment.md)). pnpm comprueba los rangos de pares (`peerDependencies`) de `vite` contra el alias de `vite`, de modo que un plugin compatible con el Vite empaquetado pasa, y un plugin incompatible falla.

- La migración no agrega `vite` a `peerDependencyRules.allowAny` ni a `peerDependencyRules.allowedVersions`.
- La migración elimina `vite` de `allowAny` y elimina `allowedVersions.vite` cuando su valor es `'*'`, incluso cuando tú escribiste la entrada. Esas entradas aceptaban el alias del core `1.x`. Otro rango de `allowedVersions.vite`, como `'7 || 8'`, se conserva. La migración elimina un campo, o `peerDependencyRules`, cuando no queda ninguna entrada. Las demás entradas se conservan. El resumen de la migración indica la regla eliminada.
- Para una compilación de vista previa (`0.0.0-commit.<sha>`) o un core preliminar de Vite+ (como `8.4.0-vp.0`), la migración sigue escribiendo la regla `vite`. Los gestores de paquetes no aceptan estas versiones para rangos como `^8.0.0`.
- En pnpm anterior a 10.2.0, la migración también sigue escribiendo la regla `vite` porque estas versiones aplican la sobrescritura del alias `vite@*` a los rangos de pares. pnpm 10.0 y 10.1 pueden rechazar la especificación de par `npm:` resultante con `ERR_PNPM_INVALID_PEER_DEPENDENCY_SPECIFICATION` antes de que las reglas de pares surtan efecto. Actualiza a [pnpm 10.2.0](https://github.com/pnpm/pnpm/releases/tag/v10.2.0) o posterior para usar el alias.
- Después de la migración, un plugin cuyo rango de pares de `vite` excluye el Vite empaquetado (por ejemplo `^7.0.0`) produce una advertencia de pares. Con `strictPeerDependencies`, la instalación falla. Actualiza el plugin, o amplía el rango de pares solo para ese plugin:
  - pnpm 12.17.0 y posterior: agrega la sobrescritura `'vite-plugin-foo>vite:peer': '*'`. pnpm declaró obsoleto `peerDependencyRules` en esta versión.
  - Versiones anteriores de pnpm: agrega la regla `allowedVersions: { 'vite-plugin-foo>vite': '*' }`.

  La migración solo elimina las claves simples `vite` y `vitest`, por lo que ambas formas se conservan.

**Regla de pares de Vitest.** La regla de pares de `vitest` aceptaba la versión del envoltorio eliminado `@voidzero-dev/vite-plus-test`. El `vitest` gestionado ahora es el paquete `vitest` real en la versión empaquetada, por lo que la regla ya no tiene propósito.

- La migración no agrega `vitest` a `peerDependencyRules.allowAny` ni a `peerDependencyRules.allowedVersions`, tampoco cuando el workspace usa Vitest directamente.
- La migración elimina `vitest` de `allowAny` y elimina `allowedVersions.vitest` cuando su valor es `'*'`, incluso cuando tú escribiste la entrada. Otro rango de `allowedVersions.vitest`, como `'4 || 5'`, se conserva. El resumen de la migración indica la regla eliminada.
- Un workspace que usa Vitest directamente conserva la sobrescritura `vitest@*`. pnpm [aplica las sobrescrituras a las dependencias de pares](https://pnpm.io/settings/dependency-resolution#overriding-peer-dependencies), por lo que reemplaza un rango de pares de `vitest` declarado, como `^4.0.0`, con la versión empaquetada. pnpm entonces acepta el Vitest empaquetado sin advertencia, incluso para un paquete que no lo soporta. Una instalación limpia no demuestra compatibilidad: comprueba el rango de pares de `vitest` en el `package.json` de cada plugin de Vitest.
- En un workspace sin esa sobrescritura, un paquete cuyo rango de pares de `vitest` excluye el Vitest empaquetado produce una advertencia de pares. Actualiza el paquete, o amplía el rango de pares solo para ese paquete, en las mismas formas que para `vite` arriba (por ejemplo `'vitest-plugin-foo>vitest:peer': '*'`).

**Otras reglas.**

- Los paquetes sin una declaración de `vite` conservan esa estructura a menos que su versión de pnpm necesite un par directo de Vite para Vitest administrado por Vite+. Consulta [Vite y Sobrescrituras](#vite-y-sobrescrituras).
- Se conservan las sobrescrituras no relacionadas con formas de selectores y con valores de objeto.

### npm

- Los alias directos se normalizan antes de agregar la sobrescritura correspondiente, por lo que npm no falla con `EOVERRIDE`.
- Cuando una instalación real de Vite cambia al alias de core, el estado de instalación y lockfile de Vite obsoleto se elimina antes de volver a instalar.
- Los diseños de proveedores de navegadores opt-in obtienen una relación `vite` de nivel superior cuando los paquetes anidados de Vitest de otro modo no pueden resolverla.

### Yarn

- Vite+ no admite Plug'n'Play. La migración detecta PnP explícito e implícito y convierte el proyecto a `nodeLinker: node-modules`, conservando todas las configuraciones no relacionadas de `.yarnrc.yml`. `--no-interactive` acepta la conversión; un proceso con `YARN_NODE_LINKER=pnp` debe ser corregido por el usuario que invoca el comando.
- Se conservan las referencias de catálogos y las configuraciones de hoisting del usuario.
- La migración evita copias de Vitest divididas bajo el aislamiento de hoisting del workspace: aplica una corrección a nivel de paquete donde sea posible y advierte cuando el aislamiento no se puede cambiar de forma segura.

### Bun

- Los catálogos de Bun solo se resuelven dentro de un workspace, es decir, un `package.json` raíz con un campo `workspaces`. Un campo `workspaces` vacío también cuenta. En un workspace de Bun, se conservan las ubicaciones de catálogo de nivel superior o de workspace existentes y las referencias de catálogos nombrados. Un proyecto Bun independiente sin `workspaces` conserva las especificaciones concretas y no obtiene ningún campo de catálogo, porque `bun install` no puede resolver `catalog:` fuera de un workspace.
- Bun anterior a 1.2.21 lee únicamente los catálogos bajo `workspaces`. En esas versiones, la migración usa catálogos solo cuando el proyecto ya tiene uno bajo `workspaces`, y conserva las especificaciones concretas en caso contrario.
- Cuando un catálogo nombrado existente ya posee `vite-plus`, `vite` o `vitest`, la migración agrega las entradas de toolchain faltantes a ese catálogo en lugar de crear un catálogo predeterminado a su lado.
- El alias core se refleja como una dependencia directa de `vite` para que Bun vea el proveedor de pares antes de aplicar las sobrescrituras.

## Después de la Migración

- Cada configuración de Vite se inspecciona en busca de patrones incompatibles con Rolldown (como `manualChunks`). Cualquier cosa encontrada se reporta como una advertencia; la configuración no se modifica.
- Las dependencias se vuelven a instalar una vez para actualizar el lockfile. Si la instalación falla, la migración reporta el error y sale con un estado diferente de cero.
- Los scripts de ciclo de vida del proyecto se ejecutan durante estas instalaciones, pero una llamada a `vp config` desde `prepare` o `postinstall` no hace nada, y Husky omite su instalación (`HUSKY=0`). La migración aplica por sí misma las elecciones de hooks de Git y archivos de agente, de modo que [una actualización normal](#actualizacion-frente-a-configuracion-completa-upgrade-vs-full-setup), `--no-hooks` y `--no-agent` dejan sin cambios los hooks, `core.hooksPath` y los archivos de agente.
- Cuando el gestor de paquetes omite scripts de compilación de dependencias que aún necesitan aprobación, el resumen lista esos paquetes una vez con el comando para aprobarlos: `vp pm approve-builds` para pnpm, npm y Bun, o `dependenciesMeta` para Yarn. La lista excluye los paquetes que la migración eliminó o aprobó. La migración aún finaliza con éxito.
- Después de una migración exitosa, se ejecuta `vp fmt` en los archivos cambiados durante la migración, excluyendo las rutas que ya estaban modificadas (dirty) en el árbol de trabajo de Git (Git worktree). Oxfmt selecciona los formatos compatibles; los proyectos que no usan Git conservan la formación de formato en todo el proyecto. El formateo se omite mientras el proyecto siga usando Prettier. Un fallo del formateador se reporta como una advertencia para que el resultado de la migración y el comando de formateo manual sigan estando disponibles.
