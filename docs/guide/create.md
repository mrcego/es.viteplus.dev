# Crear un Proyecto

`vp create` estructura de forma interactiva nuevos proyectos, monorepos y aplicaciones de Vite+ dentro de workspaces existentes.

## Vista General

El comando `create` es la forma más rápida de empezar con Vite+. Se puede utilizar de varias formas distintas:

- Iniciar un nuevo monorepo de Vite+.
- Crear una nueva aplicación o librería independiente.
- Añadir una nueva aplicación o librería dentro de un proyecto existente.

Este comando admite plantillas integradas, plantillas de la comunidad y plantillas remotas de GitHub y GitLab.

## Uso

```bash
vp create
vp create <plantilla>
vp create <plantilla> -- <opciones-de-la-plantilla>
```

### Sin la CLI global

Si aún no has instalado [la CLI global `vp`](/guide/global-cli), Vite+ proporciona el paquete `create-vite-plus` que ejecuta `vp create` a través de tu gestor de paquetes.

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

El nuevo proyecto utiliza el gestor de paquetes que ejecutó el comando, a menos que pases `--package-manager` o lo crees dentro de un espacio de trabajo existente. Los argumentos se reenvían a `vp create` sin cambios, por lo que el primer argumento es la plantilla, no el directorio de destino:

```bash
pnpm create vite-plus vite:application --directory my-app
```

Si estás utilizando npm, se necesita un `--` antes de las opciones destinadas a `vp create`, por ejemplo `npm create vite-plus@latest -- vite:application --directory my-app`.

Después de crear el proyecto, ejecuta `vp` a través de tu gestor de paquetes, por ejemplo `pnpm exec vp run`.

## Plantillas Integradas

Vite+ incluye estas plantillas integradas:

- `vite:monorepo` crea un nuevo monorepo.
- `vite:application` crea una nueva aplicación con `create-vite`, que ofrece plantillas para frameworks como React, Vue y Svelte.
- `vite:library` crea un nuevo paquete TypeScript que se compila con [`vp pack`](/guide/pack). No configura un framework de UI.
- `vite:generator` crea un nuevo generador.

## Fuentes de Plantillas

`vp create` no se limita a las plantillas integradas.

- Usa atajos para plantillas como `vite`, `@tanstack/start`, `svelte`, `next-app`, `nuxt`, `react-router` y `vue`.
- Usa nombres completos de paquetes como `create-vite` o `create-next-app`.
- Usa plantillas locales como `./tools/create-ui-component` o `@acme/generator-*`.
- Usa plantillas remotas de GitHub (`github:usuario/repo`) o GitLab (`gitlab:grupo/repo`).

Las plantillas de GitLab deben provenir de repositorios públicos en `gitlab.com`.

Ejecuta `vp create --list` para ver las plantillas integradas y los atajos comunes que reconoce Vite+.

Después de ejecutar una plantilla de terceros, `vp create` migra el proyecto generado a Vite+. Cuando un proyecto independiente ya depende de `vite-plus`, `vp create` omite esta migración y conserva las elecciones de herramientas de la plantilla.

::: tip Svelte sin SvelteKit
El atajo `svelte` ejecuta `sv create`, que crea un proyecto de SvelteKit. Para Svelte sin SvelteKit, ejecuta `vp create vite -- --template svelte-ts`.
:::

::: tip Cuando ninguna plantilla se ajusta
Si no hay ninguna plantilla adecuada disponible a través de `vp create`, utiliza el inicializador propio de tu framework o herramienta para crear el proyecto. Luego sigue la [guía de `vp migrate`](/guide/migrate) para migrar el proyecto generado a Vite+.
:::

## Opciones

- `--directory <dir>` escribe el proyecto generado en un directorio de destino específico. Solo las plantillas integradas y las plantillas `@org` empaquetadas admiten esta opción..
- `--keep-existing` crea la estructura en un directorio que ya tiene archivos sin reemplazar ninguno. Consulta [Directorios existentes](#directorios-existentes).
- `--agent <nombre>` crea archivos de instrucciones para agentes durante la creación.
- `--no-agent` omite la configuración de instrucciones del agente.
- `--editor <nombre>` escribe archivos de configuración del editor.
- `--no-editor` omite la configuración del editor.
- `--git` inicializa un repositorio git.
- `--no-git` omite la inicialización del repositorio git.
- `--hooks` habilita la configuración de hooks de pre-commit.
- `--no-hooks` omite la configuración de hooks

::: info INFORMACIÓN
`--git` y `--no-git` no están disponibles al agregar un paquete a un monorepo existente.
:::`.
- `--package-manager <nombre>` utiliza el gestor de paquetes especificado (`pnpm`, `npm`, `yarn` o `bun`).
- `--approve-builds` aprueba y ejecuta scripts de construcción de dependencias restringidos sin preguntar.
- `--no-interactive` se ejecuta sin preguntas.
- `--verbose` muestra una salida detallada de la creación.
- `--list` imprime las plantillas integradas y populares disponibles.

### Scripts de construcción de dependencias

Por seguridad, pnpm, bun y yarn (Berry) no ejecutan los scripts de construcción de una dependencia (`install` / `postinstall`, por ejemplo, compilaciones nativas como `better-sqlite3`) hasta que los apruebas. Cuando una plantilla agrega tal dependencia directamente, `vp create` la presenta después de instalar en lugar de dejar el proyecto en un estado a medio construir:

- Interactivo: se te pregunta qué dependencias deseas aprobar y compilar (por defecto no se selecciona ninguna).
- No interactivo: una nota las enumera y apunta a `vp pm approve-builds`.
- `--approve-builds`: las aprueba y compila automáticamente, de modo que las ejecuciones no interactivas (CI) puedan producir un proyecto listo para usar.

La aprobación se registra de la forma en que cada gestor de paquetes espera: `allowBuilds` de pnpm, `trustedDependencies` de bun o `dependenciesMeta.<pkg>.built` de yarn (en el manifiesto raíz del workspace). Los scripts de construcción transitivos que no elegiste (por ejemplo, `esbuild` arrastrado por Vite) se dejan en los valores predeterminados del gestor de paquetes y no se presentan. npm ejecuta los scripts de construcción de forma predeterminada, por lo que allí no hay nada que aprobar.

### Directorios existentes {#directorios-existentes}

`vp create` rechaza un directorio de destino que contenga cualquier cosa además de `.git`. Para plantillas integradas y plantillas `@org` empaquetadas fuera de un monorepo existente, los archivos del sistema operativo como `.DS_Store`, `Thumbs.db` y `desktop.ini` no cuentan. Para agregar un proyecto de Vite+ a un repositorio existente, por ejemplo un proyecto de Python que necesita una compilación frontend, pasa `--keep-existing` o elige **Keep existing files and continue** en el aviso:

```bash
vp create vite:application --directory . --keep-existing
```

`vp create` genera y configura la plantilla en un directorio temporal, luego copia el resultado en el destino:

- Los archivos existentes permanecen sin cambios. Cuando la plantilla tiene un archivo en la misma ruta, `vp create` conserva tu archivo y lista el archivo de la plantilla que omitió.
- Las configuraciones de editor siguen la misma regla: un `.vscode/settings.json` existente conserva su contenido y sus reglas de ignore, y `vp create` agrega únicamente los archivos de editor faltantes. Git puede rastrear los archivos de VS Code que agregó `vp create`, incluso cuando `.gitignore` excluye `.vscode/`.
- `.gitignore` es la excepción: `vp create` añade los patrones de la plantilla que tu `.gitignore` aún no tiene. Omite una negación como `!.vscode/settings.json` cuando esa ruta ya existe, para que los archivos ignorados sigan ignorados.
- `vp fmt` se ejecuta únicamente sobre los archivos que agregó `vp create`.
- Dentro de un repositorio Git existente, `vp create` no inicializa un nuevo repositorio. Cuando seleccionas la configuración de Git, igualmente agrega las reglas de ignore predeterminadas para `node_modules` y archivos `.env`. Una ejecución no interactiva configura los hooks de pre-commit únicamente con `--hooks`, porque los hooks de Vite+ reemplazan a los hooks en `.git/hooks`. Sin configuración de hooks, los scripts de ciclo de vida como `"prepare": "vp config"` no cambian los hooks durante la instalación de dependencias.

Un directorio que ya tenga un `package.json`, un lockfile o `pnpm-workspace.yaml` es un proyecto JavaScript existente: ejecuta [`vp migrate`](/guide/migrate) allí en su lugar. `--keep-existing` admite las plantillas integradas y plantillas `@org` empaquetadas fuera de un monorepo existente, excepto plantillas cuyos paquetes raíz o de workspace dependan de ESLint, Prettier o tsup.

## Opciones de Plantilla {#opciones-de-plantilla}

Coloca las opciones de `vp create` antes de `--` y las opciones de la plantilla seleccionada después. Por ejemplo, `--template` pertenece a `create-vite`, no a `vp create`. Omitir el separador produce un error `unexpected argument '--template'`.

```bash
vp create vite -- --template react-ts
```

Al usar `npm create`, el primer `--` pasa argumentos a `vp create`; el segundo pasa `--template react-ts` a `create-vite`:

```bash
npm create vite-plus@latest -- vite -- --template react-ts
```

## Ejemplos

```bash
# Modo interactivo
vp create

# Crear un monorepo, aplicación, librería o generador de Vite+
vp create vite:monorepo
vp create vite:application
vp create vite:library
vp create vite:generator

# Usar atajos para plantillas de la comunidad
vp create vite
vp create @tanstack/start
vp create svelte

# Usar nombres completos de paquetes
vp create create-vite
vp create create-next-app

# Usar plantillas remotas
vp create github:usuario/repo
vp create https://github.com/usuario/template-repo
vp create gitlab:grupo/repo
vp create https://gitlab.com/grupo/subgrupo/repo
```

## Plantillas de Organización

Una organización puede publicar un conjunto curado de plantillas bajo un único ámbito de npm enviando un paquete `@org/create` cuyo `package.json` incluya un manifiesto `createConfig.templates`. Una vez publicado, `vp create @org` abre un selector interactivo sobre esas plantillas.

### Seleccionar desde una organización
```bash
# Abre un selector interactivo sobre el manifiesto de @tu-org/create
vp create @tu-org

# Ejecuta una entrada específica del manifiesto directamente
vp create @tu-org:web

# Fija a una versión exacta o un dist-tag
vp create @tu-org@1.2.3
vp create @tu-org:web@next

# Establece la organización como predeterminada para un repositorio (ver configuración de create.defaultTemplate)
vp create
```

Internamente, `vp create @org` se mapea a `@org/create` (la convención existente de npm `create-*`). Si ese paquete no tiene el campo `createConfig.templates`, Vite+ vuelve a ejecutar el paquete de forma normal, por lo que adoptar el manifiesto no supone ningún riesgo para las organizaciones que ya publican `@org/create`.

Los registros privados funcionan automáticamente: Vite+ lee los archivos `.npmrc` de la raíz del proyecto y de `~/`, respetando los mapeos de ámbito `@tu-org:registry=...` y las credenciales `//host/:_authToken=...`.

### Autoría de `@org/create`
Existen dos diseños comunes. Elige el que mejor se adapte al número de plantillas y al ritmo de lanzamientos de la organización.

**Empaquetado (recomendado para la mayoría de las organizaciones).** Todas las plantillas viven como subdirectorios del propio `@org/create`. Las entradas del manifiesto utilizan valores relativos `./ruta`. Un repositorio, una publicación, una única historia de versiones; el mismo patrón utilizado por `create-vite` y `create-next-app`.

```
@tu-org/create/
├── package.json              # "createConfig": { "templates": [{ "template": "./templates/web" }, ...] }
├── templates/
│   ├── web/
│   │   ├── package.json
│   │   └── src/...
│   └── library/...
└── README.md
```

**Solo Manifiesto.** Cuando la organización ya publica paquetes `@org/template-*` independientes (o aloja sus plantillas en GitHub o GitLab), `@org/create` se mantiene como un índice ligero.

```
@tu-org/create/
├── package.json              # "createConfig": { "templates": [{ "template": "@tu-org/template-web" }, ...] }
└── README.md
```

Ambos diseños se pueden mezclar: un manifiesto puede apuntar la mayoría de las entradas a paquetes externos y mantener unas pocas como subdirectorios empaquetados.

Opcionalmente, proporciona un script `bin` para que `npm create @org` (la ruta heredada) siga funcionando para usuarios que no usen Vite+. `vp create @org` lee el manifiesto directamente y nunca ejecuta el `bin`.

### Esquema del Manifiesto
El manifiesto vive en `createConfig.templates` en el `package.json` de `@org/create`:

```json
{
  "name": "@tu-org/create",
  "version": "1.0.0",
  "createConfig": {
    "templates": [
      {
        "name": "monorepo",
        "description": "Monorepo",
        "template": "@tu-org/template-monorepo",
        "monorepo": true
      },
      {
        "name": "web",
        "description": "Plantilla de aplicación web (Vite + React)",
        "template": "@tu-org/template-web"
      },
      {
        "name": "demo",
        "description": "Plantilla demo empaquetada",
        "template": "./templates/demo"
      }
    ]
  }
}
```

Cada entrada soporta:

| Campo | Requerido | Notas |
| :--- | :--- | :--- |
| `name` | sí | Identificador en kebab-case. Usado por `vp create @org:<nombre>` para selección directa. Debe ser único dentro del array. |
| `description` | sí | Descripción de una línea mostrada en el selector. |
| `template` | sí | Un especificador de npm (`@org/template-foo`, opcionalmente `@version`), un repositorio de GitHub o GitLab, una plantilla integrada `vite:*`, el nombre de un paquete local del workspace, o una ruta relativa (`./templates/foo`) que se resuelve contra la raíz de `@org/create`. |
| `monorepo` | no | Si es `true`, marca esta entrada como una plantilla que crea un monorepo. Se oculta del selector cuando `vp create` se ejecuta dentro de un monorepo existente, imitando el filtro integrado de `vite:monorepo`. |

Un manifiesto inválido genera un error crítico, no una omisión silenciosa; el mantenedor que envió el manifiesto debe ser notificado sobre el campo infractor, por ejemplo: `@tu-org/create: createConfig.templates[2].template must be a non-empty string`.

### Plantillas en subdirectorios empaquetados
Las rutas relativas `./...` se resuelven contra la raíz del paquete `@org/create` que las contiene, **no** contra el cwd del usuario. El directorio referenciado se copia íntegramente en el proyecto de destino (sin procesamiento de motor de plantillas); la única excepción es que un pequeño conjunto de archivos de estructura con prefijo de guion bajo (`_gitignore`, `_npmrc`, `_yarnrc.yml`) se renombran a sus equivalentes de archivo oculto (dotfile). Las rutas que escapan de la raíz del paquete son rechazadas.

### Establecer la organización como predeterminada en un repositorio
Confirma esto en `vite.config.ts` en la raíz del proyecto:

```ts
import { defineConfig } from 'vite-plus';

export default defineConfig({
  create: { defaultTemplate: '@tu-org' },
});
```

Ahora `vp create` (sin argumentos) abre directamente el selector de `@tu-org`. Consulta [`create.defaultTemplate`](/config/create) para más detalles.

El selector siempre añade una entrada final **Vite+ built-in templates** para que `vite:monorepo` / `vite:application` / `vite:library` / `vite:generator` sigan siendo accesibles; seleccionarla redirige al flujo estándar integrado. Para scripts y CI, los especificadores explícitos (`vp create vite:library`) omiten el valor predeterminado configurado.

### Inspección no interactiva
`vp create @org --no-interactive` imprime el manifiesto como una tabla y sale con código 1:

```
Se requiere un nombre de plantilla al ejecutar `vp create @tu-org` en modo no interactivo.

Plantillas disponibles en @tu-org/create:

  NAME     DESCRIPTION                          TEMPLATE
  web      Plantilla de aplicación web          @tu-org/template-web
  library  Plantilla de librería TypeScript      @tu-org/template-library
  demo     Plantilla demo empaquetada           ./templates/demo

Ejemplos:
  # Crea una plantilla específica de la organización
  vp create @tu-org:web --no-interactive

  # O usa una plantilla integrada de Vite+
  vp create vite:application --no-interactive
```

### Lista de verificación de publicación

1. Crea `@org/create` (paquete de npm con ámbito) si aún no tienes uno.
2. Agrega un array `createConfig.templates` a `package.json`. (Empaqueta las plantillas bajo `./templates/...` o apunta a paquetes externos).
3. (Opcional) Proporciona un lanzador `bin` para compatibilidad con `npm create @org`.
4. Publica.
5. Verifica: `vp create @org --no-interactive` imprime la tabla del manifiesto; `vp create @org` abre el selector.
6. (Opcional) Confirma `create: { defaultTemplate: '@org' }` en tus repositorios de plantillas internos.


