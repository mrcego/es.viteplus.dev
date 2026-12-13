# Hooks de Commit

Usa `vp config` para instalar hooks de commit, y `vp staged` para ejecutar comprobaciones en los archivos en estado "staged".

## Vista General

Vite+ soporta hooks de commit y comprobaciones de archivos staged sin necesidad de herramientas adicionales.

Usa:

- `vp config` para configurar los hooks del proyecto e integraciones relacionadas.
- `vp staged` para ejecutar comprobaciones contra los archivos actualmente marcados para commit en Git (staged).

Si usas [`vp create`](/guide/create) o [`vp migrate`](/guide/migrate), Vite+ te sugerirÃ¡ configurar esto automáticamente para tu proyecto. Cuando ni `prepare` ni `postinstall` ejecutan ya `vp config`, añade `vp config || true` a `postinstall` en proyectos privados de Yarn 2+ y `vp config` a `prepare` en el resto.

## Comandos

### `vp config`

`vp config` configura Vite+ para el proyecto actual. Instala los hooks de Git, establece el directorio de hooks y también puede manejar integraciones de proyecto relacionadas, como la configuración de agentes. Por defecto, los hooks se escriben en `.vite-hooks`:

```bash
vp config
vp config --hooks-dir .vite-hooks
vp config --no-hooks
vp config --no-agent
```

Usa `--no-hooks` cuando quieras que `vp config` deje intacta la configuración de hooks de Git existente. Usa `--no-agent` cuando quieras que omita las actualizaciones de los archivos de instrucciones de agentes de programaciÃ³n existentes. Puedes pasar ambos flags cuando quieras que `vp config` omita ambos pasos de configuración.

Si `core.hooksPath` apunta a otro directorio de hooks, `vp config` omite la instalación del despachador para conservar la configuración existente. Ejecuta `vp hooks status` para inspeccionar la configuración actual.

Después de migrar desde Husky, los clones existentes pueden conservar un `core.hooksPath` local con el valor `.husky` o `.husky/_`. `vp config` y `vp hooks enable` reemplazan automáticamente esta configuración obsoleta solo cuando el directorio anterior falta o está vacío, no quedan archivos de hook de Husky, el directorio de hooks de Vite+ contiene un script de hook y los manifiestos del repositorio y paquetes ancestros ya no declaran dependencias, configuración ni scripts de Husky.

Si quedan archivos antiguos, ambos comandos conservan la configuración e informan que los hooks migrados de Vite+ no están activos. Esto incluye archivos sin modificar generados por Husky que quedan en clones existentes tras hacer pull de un commit de migración. Primero migra cualquier comprobación personalizada que quieras conservar, elimina las dependencias y comandos de ciclo de vida de Husky y luego cambia explícitamente este clon:

```bash
vp hooks enable --replace-husky
# Si tus hooks migrados usan un directorio personalizado:
vp hooks enable --replace-husky --hooks-dir .custom-hooks
```

La opción explícita cambia `core.hooksPath` y conserva los archivos antiguos. **Los hooks del directorio antiguo dejan de ejecutarse después del cambio.** El aviso de reemplazo explica este cambio. No agregues `--replace-husky` a `prepare` ni a otros scripts de ciclo de vida; es una elección de una sola vez para el clon actual.

Tanto el reemplazo automático como el explícito conservan los ajustes de hooks globales y de ámbito de worktree, y rechazan rutas inseguras. El reemplazo se omite cuando hay múltiples worktrees registrados, porque la configuración local de Git es compartida y otro checkout podría seguir usando Husky. Las exclusiones mediante variables de entorno como `VP_GIT_HOOKS=0` y `HUSKY=0` siguen vigentes incluso con `--replace-husky`.

También puedes establecer `VP_GIT_HOOKS=0` para deshabilitar la instalación de hooks desde scripts de ciclo de vida como `prepare` o `postinstall`.

Cuando Git no está instalado, por ejemplo en una imagen de contenedor Alpine o `node:*-slim`, `vp config` imprime `skip install (git command not found)`, omite el despachador y sale con código 0, de modo que un script `prepare` no haga fallar la instalación. `vp hooks enable`, `vp hooks disable` y `vp hooks status` finalizan con código 1 allí.

### `vp staged`

`vp staged` ejecuta comprobaciones de archivos staged utilizando la configuración `staged` de `vite.config.ts`. Incluye `lint-staged` 17 y requiere:

- Node.js `22.22.1` o más reciente en la línea `22.x`, o `24.11.0` o más reciente
- Git `2.32.0` o más reciente

Node.js `20.x` ya no es compatible para comprobaciones de archivos staged. Estos requisitos también se aplican cuando un hook de pre-commit ejecuta `vp staged`. Actualiza el entorno de ejecución de Node.js del proyecto y la instalación de Git en las máquinas de los desarrolladores y en los ejecutores de CI antes de usar el comando. Consulta las [notas de la versión de lint-staged 17](https://github.com/lint-staged/lint-staged/releases/tag/v17.0.0) para conocer los cambios de la versión original (upstream).

Para ejecutarlo antes de cada commit, agrégalo al hook de pre-commit perteneciente al proyecto:

```bash
vp staged
vp staged --verbose
vp staged --fail-on-changes
```

## Configuración

Define las comprobaciones de archivos staged en el bloque `staged` de `vite.config.ts`:

```ts [vite.config.ts]
import { defineConfig } from 'vite-plus';

export default defineConfig({
  staged: {
    '*': 'vp check --fix',
  },
});
```

Este es el enfoque predeterminado de Vite+ y debería reemplazar la configuración separada de `lint-staged` en la mayorÃ­a de los proyectos. Debido a que `vp staged` lee de `vite.config.ts`, tus comprobaciones de archivos staged permanecen en el mismo lugar que tu configuración de lint, formato, pruebas, construcciÃ³n y ejecuciÃ³n de tareas.

`vp staged` lee comandos literales sin evaluar la configuración cuando es posible. Para reglas dinámicas, ejecuta la función de configuración y pasa las funciones de tarea a `lint-staged`. Omite los hooks de plugins de Vite en ambos casos. Si un plugin proporciona tus reglas, muévelas al bloque exportado [`staged`](/config/staged). Establecer `VP_SKIP_STATIC_CONFIG=1` fuerza la evaluación de la configuración pero no habilita los hooks de plugins.

## Deshabilitar hooks en entornos específicos

Los hooks instalados comprueban el entorno en cada ejecuciÃ³n, por lo que puedes deshabilitarlos por máquina o por proceso sin desinstalar nada. Esto es Ãºtil cuando las confirmaciones (commits) ocurren fuera del desarrollo, por ejemplo a travÃ©s de un CMS de archivos planos u otros procesos.

### Variable de entorno

Establece `VP_GIT_HOOKS=0` en el entorno del proceso que ejecuta `git commit`, y cada hook de Vite+ finalizarÃ¡ inmediatamente sin ejecutarse:

```bash
VP_GIT_HOOKS=0 git commit -m "actualizaciÃ³n de contenido"
```

`HUSKY=0` se respeta de la misma manera para mantener la compatibilidad con las herramientas del ecosistema. Establecer `VP_GIT_HOOKS=0` en un entorno también evita que `vp config` reinstale los hooks allí cuando se ejecuta un script del ciclo de vida como `prepare`.

### Script de inicialización

Antes de verificar la variable de entorno, cada hook ejecuta un script de inicialización si existe uno:

1. `$XDG_CONFIG_HOME/vite-plus/hooks-init.sh` (por defecto `~/.config/vite-plus/hooks-init.sh`)
2. `$XDG_CONFIG_HOME/husky/init.sh` como alternativa (fallback)

Para deshabilitar los hooks en toda la máquina, crea el script de inicialización y exporta la variable allí:

```sh [~/.config/vite-plus/hooks-init.sh]
export VP_GIT_HOOKS=0
```

Dado que el propio hook lee este archivo, funciona incluso cuando el proceso que realiza el commit no hereda tu entorno de shell, por ejemplo si un demonio o servidor web está haciendo commits.

## Eliminar hooks de commit

Para eliminar por completo los hooks de commit de Vite+, deshace cada configuración realizada por `vp config`:

1. Elimina la ruta de hooks de Git que apunta al despachador de Vite+:

```bash
git config --unset core.hooksPath
```

2. Elimina el directorio de hooks (usa el valor de tu `--hooks-dir` si lo cambiaste):

```bash
rm -rf .vite-hooks
```

3. Elimina `vp config` del script `prepare` en `package.json`. De lo contrario, la siguiente instalación volverÃ¡ a ejecutar `vp config` y reinstalarÃ¡ los hooks.

4. Elimina el bloque `staged` de `vite.config.ts` si existe.

