# CLI Local del Proyecto

A diferencia de la [CLI global `vp`](/guide/global-cli), `vite-plus` es un paquete npm que contiene la CLI local `vp` del proyecto y el conjunto de herramientas frontend integrado. Instálalo como dependencia de desarrollo cuando desees que la versión del conjunto de herramientas quede registrada en el manifiesto y lockfile del proyecto, o cuando no desees instalar la CLI global independiente.

El paquete local incluye Vite, Rolldown, Vitest, Oxlint, Oxfmt, tsdown, el ejecutor de tareas de Vite+ y comandos del gestor de paquetes. Requiere un entorno de ejecución de Node.js existente y un gestor de paquetes.

## Instalación

Para la mayoría de los casos de uso, recomendamos usar la CLI de Vite+ para instalar en un proyecto o crear uno nuevo. Obtén más información en [Crear un Proyecto](/guide/create) y [Migrar a Vite+](/guide/migrate).

::: code-group

```bash [pnpm]
pnpm create vite-plus
```

```bash [npm]
npm create vite-plus@latest
```

```bash [Yarn]
yarn create vite-plus
```

```bash [Bun]
bun create vite-plus
```

:::

Ejecuta su binario a través de tu gestor de paquetes. Por ejemplo:

```bash
./node_modules/.bin/vp migrate --help
./node_modules/.bin/vp check
```

La documentación utiliza comandos `vp` simples para facilitar la lectura. Sin la CLI global, antepón a los comandos interactivos el ejecutor de binarios locales de tu gestor de paquetes, como `pnpm exec`.

Consulta [cómo instalar y ejecutar la CLI local sin acceso público a internet](/guide/ci#ci-offline-con-un-registro-privado).

### Instalación Manual

Si estás migrando manualmente un proyecto a Vite+, instala estas dependencias de desarrollo primero:

```bash
vp install -D vite-plus
```

Agrega sobrescrituras (overrides) a tu gestor de paquetes para que otros paquetes resuelvan las versiones de Vite+. Crea un alias de `vite` a `@voidzero-dev/vite-plus-core`, estableciendo `<core-version>` a la versión del core que utiliza el `vite-plus` instalado, mostrada por `vp toolchain vite-plus-core`. Fija `vitest` a `<vitest-version>`, usando la versión integrada mostrada por `vp toolchain vitest` para que todo el proyecto comparta una única copia de Vitest con `vp test`. Sin fijar `vitest`, una dependencia o paquete del espacio de trabajo puede obtener un Vitest diferente al ejecutor integrado, dividiendo los elementos internos de Vitest (mocks, `expect`, estado del ejecutor):

::: code-group

```yaml [pnpm-workspace.yaml]
overrides:
  vite@*: npm:@voidzero-dev/vite-plus-core@<core-version> # Coincide con la versión de vp toolchain vite-plus-core
  vitest@*: <vitest-version> # Coincide con la versión de vp toolchain vitest
```

```json [npm / Bun package.json]
"overrides": {
  "vite": "npm:@voidzero-dev/vite-plus-core@<core-version>",
  "vitest": "<vitest-version>"
}
```

```json [Yarn package.json]
"resolutions": {
  "vite": "npm:@voidzero-dev/vite-plus-core@<core-version>",
  "vitest": "<vitest-version>"
}
```

:::

::: warning Dependencias directas existentes con npm
Si tu proyecto npm ya tiene `vite` en `dependencies` o `devDependencies`, cambia esa entrada al mismo alias que `overrides.vite`. npm requiere que una dependencia directa y su sobrescritura utilicen la [misma especificación de dependencia](https://docs.npmjs.com/cli/v11/configuring-npm/package-json/#overrides). De lo contrario, `npm install` falla con `EOVERRIDE`.

Por ejemplo, actualiza una dependencia de desarrollo `vite` existente de la siguiente manera. Mantén las demás dependencias de tu manifiesto:

```json [package.json]
{
  "devDependencies": {
    "vite": "npm:@voidzero-dev/vite-plus-core@<core-version>",
    "vite-plus": "<vite-plus-version>"
  },
  "overrides": {
    "vite": "npm:@voidzero-dev/vite-plus-core@<core-version>",
    "vitest": "<vitest-version>"
  }
}
```

Si también declaras `vitest` de forma directa, establece su entrada de dependencia a la versión exacta de `overrides.vitest`. Ejecuta `npm install` después de estos cambios para actualizar el lockfile y las dependencias instaladas.
:::

::: details ¿Por qué son necesarios estos ajustes?

Las dependencias y los plugins pueden importar `vite` o `vitest` directamente, incluso cuando tu propio código importa desde `vite-plus`. Estas sobrescrituras alinean sus dependencias con el conjunto de herramientas que utiliza Vite+:

- El alias de `vite` dirige esas importaciones al paquete principal (core) de Vite+. Instancias separadas de Vite pueden romper comprobaciones de identidad en tiempo de ejecución: la [issue #1391](https://github.com/voidzero-dev/vite-plus/issues/1391) reportó que TanStack Start devolvía errores 404 porque una comprobación `instanceof` cruzaba dos copias. El [PR #2617](https://github.com/voidzero-dev/vite-plus/pull/2617) aborda el lado de la CLI compartiendo Vite a través del mismo alias.
- La versión del core codifica la versión de Vite empaquetada. Su versión mayor y menor coinciden con la mayor y menor de Vite, y su parche es el parche de Vite multiplicado por 1000 más un contador de lanzamientos. Por ejemplo, el core `8.3.5000` empaqueta Vite `8.3.5`. Los gestores de paquetes comparan esta versión con los rangos de pares (`peerDependencies`) de `vite` de los plugins, por lo que un plugin compatible con el Vite empaquetado pasa la comprobación. Con pnpm y Yarn, un plugin incompatible sigue generando una advertencia de pares. npm aplica `overrides.vite` también a las dependencias de pares, por lo que npm no reporta un par de `vite` incompatible, y Bun no reporta problemas de pares. La [issue #2806](https://github.com/voidzero-dev/vite-plus/issues/2806) describe las versiones anteriores `1.x`, que fallaban todas las comprobaciones.
- Fijar exactamente `vitest` mantiene las dependencias y `vp test` en la misma versión de Vitest, evitando mocks separados, instancias de `expect` y estados de ejecutor divididos. El [PR #2365](https://github.com/voidzero-dev/vite-plus/pull/2365) documenta este requisito para la instalación manual.

Mantén el alias del core alineado con la versión del core de tu `vite-plus` instalado y actualiza la versión fijada de Vitest para que coincida con su versión empaquetada al actualizar. La [issue #2356](https://github.com/voidzero-dev/vite-plus/issues/2356) describe cómo los bots de dependencias pueden actualizar estos paquetes de forma independiente y dejar versiones incompatibles instaladas juntas.

:::

## Buenas Prácticas

Recomendamos usar la [CLI global](/guide/global-cli) junto con la CLI local del proyecto. La CLI global hace que `vp` esté disponible directamente en tu terminal y delega los comandos de desarrollo como `vp dev`, `vp build` y `vp test` al paquete `vite-plus` instalado en el proyecto. Esto te brinda un acceso cómodo al conjunto de herramientas mientras mantiene su versión controlada por el proyecto. También puedes usar solo la CLI local del proyecto si lo prefieres.

Para proyectos de código abierto o cualquier proyecto con colaboradores, recomendamos agregar scripts en `package.json` que llamen a `vp`, ya sea que uses ambas CLIs o solo la local. Dentro de los scripts, `vp` se resuelve automáticamente desde `node_modules/.bin`:

```json [package.json]
{
  "scripts": {
    "dev": "vp dev",
    "check": "vp check",
    "test": "vp test",
    "build": "vp build"
  }
}
```

Después de instalar las dependencias del proyecto, los colaboradores pueden ejecutar estos scripts a través de su gestor de paquetes, como `pnpm run dev` o `npm run dev`, sin necesidad de instalar la CLI global.

## Qué Incluye

La CLI local del proyecto se puede utilizar de forma independiente para:

- [`vp dev`](/guide/dev), [`vp build`](/guide/build) y [`vp preview`](/guide/build) con Vite y Rolldown
- [`vp check`](/guide/check), [`vp lint`](/guide/lint) y [`vp fmt`](/guide/fmt) con Oxc
- [`vp test`](/guide/test) con Vitest
- [`vp pack`](/guide/pack) con tsdown
- [`vp toolchain`](/guide/upgrade#mostrar-el-toolchain) para inspeccionar las versiones empaquetadas con el paquete local del proyecto
- [`vp run`](/guide/run) y caché de tareas en todos los espacios de trabajo
- [comandos del gestor de paquetes](/guide/package-management/) utilizando el entorno de ejecución de Node.js activo en tu terminal
- [`vp create`](/guide/create), [`vp migrate`](/guide/migrate) y comandos de configuración del proyecto

El paquete local no puede gestionar la instalación de Vite+ a nivel de máquina. Los comandos `vp env`, `vp upgrade` y `vp implode` requieren la [CLI global](/guide/global-cli). Actualiza o elimina una instalación exclusivamente local a través de tu gestor de paquetes.

## Agregar la CLI Global Más Tarde

Puedes instalar la CLI global en cualquier momento sin cambiar la dependencia del proyecto. Comandos como `vp dev`, `vp build` y `vp test` continuarán usando la versión de `vite-plus` instalada en el proyecto.

Consulta [Usar Ambas CLIs Juntas](/guide/global-cli#usar-ambas-clis-juntas) para conocer las reglas de selección.
