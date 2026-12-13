# Configuración de Archivos Staged

`vp staged` y `vp config` leen las reglas de archivos en estado "staged" desde el bloque `staged` en `vite.config.ts`. Consulta la [Hooks de Commit](/guide/commit-hooks).

En un monorepo, `vp staged` usa el `vite.config.ts` más cercano que defina `staged`, desde el directorio actual hacia arriba hasta la raíz del workspace, y ejecuta las tareas desde el directorio de esa configuración, o desde `--cwd` cuando se indica. Por lo tanto, un paquete sin su propio bloque `staged` usa las reglas de la raíz, al igual que el hook de commit.

Declara las reglas directamente o devuélvelas desde una función de configuración. Tanto las funciones de configuración como las de tareas pueden ser asíncronas. Los hooks de plugins de Vite no pueden agregar ni sobrescribir tareas. Si únicamente un plugin proporciona reglas, `vp staged` reporta que falta el bloque `staged` y finaliza con el código `1`.

## Ejemplo

```ts [vite.config.ts]
import { defineConfig } from 'vite-plus';

export default defineConfig({
  staged: {
    '*': 'vp check --fix',
  },
});
```

