# Check

`vp check` ejecuta el formateo, lint y verificaciones de tipos en conjunto.

## Vista General

`vp check` es el comando predeterminado para verificaciones estáticas rápidas en Vite+. Reúne el formateo a través de [Oxfmt](https://oxc.rs/docs/guide/usage/formatter.html), el linting a través de [Oxlint](https://oxc.rs/docs/guide/usage/linter.html) y las verificaciones de tipos de TypeScript a través de [tsrs](https://github.com/oxc-project/tsrs). Al fusionar todas estas tareas en un único comando, `vp check` es más rápido que ejecutar el formateo, linting y verificación de tipos como herramientas separadas en comandos distintos.

Cuando tanto `typeAware` como `typeCheck` están habilitados en el bloque `lint.options` en `vite.config.ts`, `vp check` también ejecuta comprobaciones de tipos de TypeScript a través de la ruta consciente del tipo (type-aware) de Oxlint impulsada por `tsrs-lint`. `vp create` y `vp migrate` habilitan tanto `typeAware` como `typeCheck` por defecto.

Recomendamos activar tanto `typeAware` como `typeCheck` para que `vp check` se convierta en el comando único para comprobaciones estáticas durante el desarrollo.

## Uso

```bash
vp check
vp check --fix              # Formatear y ejecutar autocorrectores.
vp check --fix-dangerously  # Formatear y aplicar correcciones de lint, incluidas correcciones peligrosas y sugerencias.
vp check --continue-on-error # Reportar todas las comprobaciones habilitadas, incluso si el formateo falla.
vp check --quiet            # Ocultar advertencias de lint; aún reportar y fallar en caso de errores.
vp check --deny-warnings    # Tratar las advertencias de lint como errores.
vp check --no-fmt           # Omitir el formato; ejecutar lint (y verificación de tipos si está habilitado).
vp check --no-lint          # Omitir reglas de lint; mantener la verificación de tipos cuando esté habilitada.
vp check --no-fmt --no-lint # Solo comprobación de tipos (requiere que tanto `typeAware` como `typeCheck` estén habilitados).
```

Si el formateo falla, `vp check` se detiene antes de que se ejecuten las comprobaciones de lint y tipos. Para corregir el formato y aplicar las correcciones de lint disponibles, ejecuta `vp check --fix`. Este comando modifica archivos. Para omitir el formato y ejecutar las comprobaciones habilitadas restantes, ejecuta `vp check --no-fmt`.

Usa `vp check --fix-dangerously` para aplicar también correcciones peligrosas y sugerencias de lint. Esta opción habilita las correcciones de formato sin requerir `--fix`. Las correcciones peligrosas de lint pueden modificar el comportamiento del programa, por lo que debes revisar los cambios antes de confirmarlos (commit). Cuando se pasan ambas banderas, `--fix-dangerously` tiene prioridad para las correcciones de lint. Al igual que `--fix`, admite `--no-fmt` y `--continue-on-error`; las correcciones de lint se omiten cuando las reglas de lint están deshabilitadas con `--no-lint` o `check.lint: false`. Los diagnósticos de tipos no se corrigen automáticamente.

Usa `vp check --continue-on-error` para ejecutar todas las comprobaciones habilitadas y reportar errores de formato, lint y tipos en una sola invocación sin modificar archivos. Las comprobaciones de tipos aún requieren las configuraciones existentes `lint.options.typeAware` y `lint.options.typeCheck`. El comando finaliza con un código de estado distinto de cero si alguna comprobación falla, incluso cuando las comprobaciones posteriores pasen. Sin `--continue-on-error`, se conserva el comportamiento existente de interrupción temprana (fail-fast).

`--continue-on-error` también funciona con `--fix`: las comprobaciones continúan después de que una herramienta reporte un fallo, y el formateo se ejecuta nuevamente tras las correcciones de lint. Se conserva el primer código de estado de salida fallido. Las opciones como `--no-fmt`, `--no-lint`, `--quiet` y `--deny-warnings` mantienen su comportamiento habitual. Los errores de carga de configuración o de inicio del comando siguen abortando la ejecución.

Coloca los flags de `vp check` antes de las rutas de archivos. Por ejemplo, usa `vp check --fix src/index.ts`. Los argumentos después de la primera ruta se pasan a las herramientas de formato y lint en lugar de a `vp check`.

## Configuración

`vp check` utiliza la misma configuración que ya defines para el linting y formateo:

- Bloque [`lint`](/guide/lint#configuración) en `vite.config.ts`
- Bloque [`fmt`](/guide/fmt#configuración) en `vite.config.ts`
- Estructura del proyecto TypeScript y archivos tsconfig para linting consciente del tipo

Cuando se ejecuta desde un paquete del espacio de trabajo, `vp check` utiliza los bloques `lint` y `fmt` de la raíz del espacio de trabajo. Las configuraciones de paquetes no pueden reemplazar los ajustes de formato raíz, las reglas de lint ni las opciones de comprobación de tipos. Las rutas de archivos y los proyectos de TypeScript aún se resuelven desde el directorio de trabajo del paquete.

Configuración base de `lint` recomendada:

```ts [vite.config.ts]
import { defineConfig } from 'vite-plus';

export default defineConfig({
  lint: {
    options: {
      typeAware: true,
      typeCheck: true,
    },
  },
});
```

### Leer la configuración

`vp check` lee los bloques `lint`, `fmt` y `check` sin ejecutar `vite.config.*` cuando puede hacerlo y, en caso contrario, carga la configuración a través de Vite. Si `vp check` no detecta tus ajustes, establece `VP_SKIP_STATIC_CONFIG=1` para cargar siempre la configuración mediante Vite:

```bash
VP_SKIP_STATIC_CONFIG=1 vp check
```

