# Caché Remota

::: warning Experimental
La caché remota es experimental y actualmente está pensada para compartir resultados de tareas **entre ejecuciones de CI** (compartir con máquinas de desarrolladores está en progreso). Las opciones, banderas de la CLI, variables de entorno y APIs HTTP pueden cambiar.
:::

La [caché local](/guide/cache) de Vite Task ahorra tiempo evitando hacer el mismo trabajo dos veces. Su limitación es que solo vive en una máquina (`node_modules/.vite/task-cache`), por lo que cada ejecución nueva de CI repite los mismos lints, compilaciones y pruebas incluso cuando todas las entradas de la tarea son idénticas.

La caché remota comparte salidas y registros de tareas entre ejecuciones de CI, de modo que el trabajo que ya se ejecutó en un job de CI anterior pueda reproducirse en lugar de repetirse.

## Cómo Funciona

- En un fallo de caché local, `vp run` consulta al servidor remoto usando la huella digital de la tarea, el sistema operativo y la arquitectura de CPU. Si hay coincidencia, descarga los archivos de salida guardados y los registros de terminal en la caché local y los reproduce (`◉ remote cache hit, replaying`).
- Los jobs de CI de confianza (como los push a `main`) se ejecutan en modo `read-write` para subir nuevas entradas cuando hay fallos de caché. Los pull requests permanecen en modo `read` por defecto para que las ramas no confiables puedan reutilizar resultados en caché sin escribir en la caché compartida.
- Los errores de la caché remota no son fatales. Si el servidor no está accesible o rechaza una solicitud, `vp run` recurre a ejecutar la tarea localmente y registra los detalles en `vp run --last-details`.

Si solo necesitas una configuración sin servidor en GitHub Actions, consulta [Caché entre Ejecuciones de CI](/guide/cache#cache-entre-ejecuciones-de-ci) para ver cómo se compara la Caché Remota con [GitHub Actions Cache](/guide/github-actions-cache).

::: tip Antes de compartir una caché
- **Verifica primero la caché local:** La caché remota usa las mismas huellas digitales que la caché local. Asegúrate de que cada tarea acierte localmente en una segunda ejecución inmediata antes de habilitar la caché remota (consulta [Rastreo Automático de Datos](/guide/automatic-data-tracking)).
- **Cuida lo que las tareas imprimen y escriben:** Los registros de terminal se almacenan en caché junto con los archivos de salida, y los despliegues predeterminados de Cloudflare permiten lecturas públicas de caché. Mantén `read-write` limitado a ramas de confianza, y excluye las tareas sensibles con `cache: { remote: false }`.
:::

## Inicio Rápido

Antes de desplegar el backend de referencia de Cloudflare, asegúrate de contar con:

- **Un repositorio público en GitHub.com** ya creado (la configuración lee su rama predeterminada para autorizar las subidas OIDC de GitHub Actions; las lecturas de caché son públicas y el backend de referencia no admite repositorios privados).
- **Una cuenta de Cloudflare** con [R2](https://developers.cloudflare.com/r2/) habilitado y un [subdominio `workers.dev`](https://developers.cloudflare.com/workers/configuration/routing/workers-dev/) configurado.
- **Un token de API de Cloudflare** con alcance para tu cuenta y permisos de **Workers** (Admin, o Workers Scripts: Edit heredado), **D1: Edit** y **Workers R2 Storage: Edit** (para despliegue por CLI, `pnpm operator` lee `CLOUDFLARE_ACCOUNT_ID` y `CLOUDFLARE_API_TOKEN` directamente).

### 1. Despliega un Servidor de Caché Remota

Despliega el backend de referencia autohospedado, [`voidzero-dev/vite-plus-remote-cache-cloudflare`](https://github.com/voidzero-dev/vite-plus-remote-cache-cloudflare), en Cloudflare Workers, D1 y R2:

- **Despliegue en un clic:** Usa el botón **Deploy to Cloudflare** en la [guía de autohospedaje](https://github.com/voidzero-dev/vite-plus-remote-cache-cloudflare/blob/main/docs/self-hosting.md#quick-start-deploy-to-cloudflare) y define `CACHE_REPOSITORY` con tu repositorio público de GitHub (por ejemplo, `your-org/my-app`).
- **Despliegue por CLI:** Clona el repositorio y ejecuta `pnpm operator setup` como se documenta en [despliegue por CLI](https://github.com/voidzero-dev/vite-plus-remote-cache-cloudflare/blob/main/docs/self-hosting.md#cli-deployment).

Cuando termine el despliegue, copia la URL del endpoint de espacio de nombres impresa (sin barra diagonal al final):

```text
https://my-cache.<your-subdomain>.workers.dev/projects/my-app
```

También puedes colocar el servicio detrás de un dominio personalizado, o alojar tu propio servidor implementando el [protocolo de API HTTP de caché remota](https://github.com/voidzero-dev/vite-plus-remote-cache-cloudflare/blob/main/docs/README.md#protocol) (`POST /fetch`, `GET /blob/{blob_id}` y `POST /store`).

### 2. Configura el Endpoint

Agrega `run.cache.remote.url` al `vite.config.ts` de la **raíz del workspace**:

```ts [vite.config.ts]
import { defineConfig } from 'vite-plus';

export default defineConfig({
  run: {
    cache: {
      remote: {
        url: 'https://cache.example.com/projects/my-app',
      },
    },
    tasks: {
      lint: 'vp lint',
      build: 'vp build',
      test: 'vp test run',
    },
  },
});
```

Con `url` configurado, `vp run` usa por defecto el modo `read`. Si prefieres mantener las ejecuciones locales completamente offline, omite `url` en `vite.config.ts` y define `VP_REMOTE_CACHE_URL` en CI en su lugar.

### 3. Habilita Subidas en CI de Confianza

En GitHub Actions, otorga `id-token: write` y establece `VP_REMOTE_CACHE: read-write` en compilaciones de confianza (como pushes a `main`). Los pull requests permanecen en modo `read`:

Establece `<setup-vp-version>` a continuación con una versión exacta de la [página de lanzamientos de `setup-vp`](https://github.com/voidzero-dev/setup-vp/releases) (o un SHA de commit).

```yaml [.github/workflows/ci.yml]
name: CI

on:
  pull_request:
  push:
    branches: [main]

permissions:
  contents: read

jobs:
  build:
    runs-on: ubuntu-latest
    permissions:
      contents: read
      # Habilita la autenticación automática OIDC de GitHub Actions para subidas
      id-token: write
    env:
      VP_REMOTE_CACHE: ${{ github.event_name == 'push' && github.ref == 'refs/heads/main' && 'read-write' || 'read' }}
    steps:
      - uses: actions/checkout@v4

      - uses: voidzero-dev/setup-vp@<setup-vp-version>
        with:
          node-version: '24'
          cache: true

      - run: vp run lint
      - run: vp run build
      - run: vp run test
```

No se necesita ningún secreto estático de subida: `vp run` genera automáticamente un token OIDC de GitHub de corta duración cuya audiencia coincide con la URL de tu endpoint. Si prefieres no otorgar `id-token: write` en ejecuciones de pull requests en absoluto, divide `push` y `pull_request` en jobs o flujos de trabajo separados.

### 4. Verifica

Inspecciona lo que hará `vp run` y comprueba la actividad o los diagnósticos de la caché remota con:

```bash
# Previsualizar tareas y estado de caché sin ejecutar comandos ni subir datos
vp run --dry-run build

# Mostrar detalles de acierto/fallo durante una ejecución
vp run -v build

# Inspeccionar el resumen de la última ejecución y cualquier advertencia no fatal de caché remota
vp run --last-details
```

## Modos y Sobrescrituras

Cuando se configura un endpoint de caché remota, `vp run` usa el modo `read` por defecto (y `off` cuando no hay ningún endpoint definido). Puedes controlar el modo y sobrescribir los ajustes desde la CLI o el entorno:

- **`--remote-cache <mode>`** (antes del nombre de la tarea): Sobrescribe `VP_REMOTE_CACHE` para una ejecución (por ejemplo, `vp run --remote-cache off build`).
- **`VP_REMOTE_CACHE`**: Establece el modo en `off`, `read` o `read-write`.
- **`VP_REMOTE_CACHE_URL`**: Establece o sobrescribe `run.cache.remote.url`.
- **`VP_REMOTE_CACHE_HEADER_<NAME>`**: Envía un encabezado HTTP adicional (`_` se convierte en `-`) y sobrescribe las entradas coincidentes en `run.cache.remote.headers`.

| Modo         | Comportamiento                                              | Uso Típico                                               |
| ------------ | ----------------------------------------------------------- | -------------------------------------------------------- |
| `off`        | Desactiva lecturas y escrituras de caché remota (local sigue)| Predeterminado sin endpoint; desarrollo local o depuración |
| `read`       | Descarga aciertos remotos; nunca sube entradas              | Predeterminado con endpoint; pull requests / CI no confiable |
| `read-write` | Descarga aciertos remotos y sube entradas en fallos         | Compilaciones de CI de confianza (por ejemplo, pushes a `main`) |

Consulta [`run.cache.remote`](/config/run#run-cache-remote) en la configuración de Run para ver la referencia completa.

## Autenticación y Encabezados Personalizados

En GitHub Actions con `id-token: write`, las subidas se autentican automáticamente mediante GitHub OIDC.

Para servidores detrás de un proxy de acceso (como Cloudflare Access) o que usan autenticación por token en otro proveedor de CI, pasa encabezados personalizados mediante variables de entorno `VP_REMOTE_CACHE_HEADER_<NAME>` (por ejemplo, `VP_REMOTE_CACHE_HEADER_CF_ACCESS_CLIENT_ID` o `VP_REMOTE_CACHE_HEADER_AUTHORIZATION`), o léelos desde `process.env` en `run.cache.remote.headers`:

```ts [vite.config.ts]
export default defineConfig({
  run: {
    cache: {
      remote: {
        url: 'https://cache.example.com/projects/my-app',
        headers: {
          // Las variables no definidas evalúan a undefined y se omiten automáticamente
          'CF-Access-Client-Id': process.env.CF_ACCESS_CLIENT_ID,
          'CF-Access-Client-Secret': process.env.CF_ACCESS_CLIENT_SECRET,
          Authorization: process.env.REMOTE_CACHE_TOKEN
            ? `Bearer ${process.env.REMOTE_CACHE_TOKEN}`
            : undefined,
        },
      },
    },
  },
});
```

Nunca codifiques secretos directamente en `vite.config.ts`.

Los encabezados personalizados (como credenciales de Cloudflare Access) se envían en cada solicitud a la caché remota, incluidas lecturas y subidas. GitHub OIDC automático solo se agrega en subidas (modo `read-write`). Si defines tu propio encabezado `Authorization` (mediante `headers` o `VP_REMOTE_CACHE_HEADER_AUTHORIZATION`), se envía en todas las solicitudes y desactiva GitHub OIDC automático.

## Excluir Tareas Específicas

Para mantener una tarea almacenada en caché localmente sin leer ni escribir en la caché remota, establece [`cache.remote: false`](/config/run#cache-remote):

```ts [vite.config.ts]
export default defineConfig({
  run: {
    tasks: {
      'local-setup': {
        command: 'node scripts/local-setup.mjs',
        cache: {
          remote: false,
        },
      },
    },
  },
});
```
