<script setup lang="ts">
function getScrollOffset(): number {
  const nav = typeof document !== 'undefined' ? document.querySelector('.VPNav') : null;
  return nav ? nav.getBoundingClientRect().height : 64;
}
import { nextTick, onMounted, onUnmounted } from 'vue';

function openTarget() {
  let target: HTMLElement | null;
  try {
    target = document.getElementById(decodeURIComponent(location.hash.slice(1)));
  } catch {
    return;
  }
  if (!target?.closest('details')) return;

  for (let details = target.closest('details'); details; details = details.parentElement?.closest('details') ?? null) {
    details.open = true;
  }

  // VitePress no puede medir un encabezado dentro de details cerrados. Corrige el scroll tras revelarlo.
  requestAnimationFrame(() => {
    if (!target.isConnected) return;
    const top = window.scrollY + target.getBoundingClientRect().top - getScrollOffset()
      + Number.parseInt(window.getComputedStyle(target).paddingTop, 10);
    window.scrollTo(0, top);
  });
}

function onAnchorClick(event: MouseEvent) {
  if (event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
  const link = event.target instanceof Element ? event.target.closest('a') : null;
  // Hacer clic en el hash actual nuevamente no emite hashchange.
  if (link?.href === location.href) openTarget();
}

onMounted(async () => {
  window.addEventListener('hashchange', openTarget);
  document.addEventListener('click', onAnchorClick);
  await nextTick();
  openTarget();
});

onUnmounted(() => {
  window.removeEventListener('hashchange', openTarget);
  document.removeEventListener('click', onAnchorClick);
});
</script>

# CLI Global

La CLI global es un binario independiente `vp` para la gestión del entorno de ejecución y paquetes a nivel de máquina. Incluye el conjunto de herramientas de Vite+, no requiere que Node.js esté instalado previamente y se puede usar sin agregar `vite-plus` a un proyecto.

Los proyectos que registran su versión de Vite+ en su manifiesto aún pueden usar el [paquete local de Vite+](/guide/local-cli). Consulta [Usar Ambas CLIs Juntas](#usar-ambas-clis-juntas) para ver cómo interactúan.

## Instalación

Instala la CLI global `vp` con:

::: code-group

```bash [macOS / Linux]
curl -fsSL https://vite.plus | bash
```

```powershell [Windows]
irm https://vite.plus/ps1 | iex
```

```bash [Windows (EXE)]
# Descarga y ejecuta vp-setup.exe desde https://setup.viteplus.dev
```

:::

El `vp-setup.exe` aún no tiene firma de código. Es posible que tu navegador muestre una advertencia al descargarlo.

Para macOS y Linux, consulta la [guía del tap de Homebrew](/guide/homebrew) para obtener instrucciones de instalación.

Si tu firewall restringe las conexiones salientes, consulta [Hosts de Red](#hosts-de-red).

Por defecto, el instalador utiliza la versión de Node.js fijada en [`.node-version`](https://github.com/voidzero-dev/vite-plus/blob/main/.node-version) del repositorio de Vite+ para instalar sus dependencias de JavaScript. Cada lanzamiento de Vite+ integra esta versión en tiempo de compilación. El desarrollo y CI usan el mismo archivo, el cual el flujo de trabajo de actualización de dependencias mantiene al día. Las integraciones de CI pueden seleccionar otra versión compatible mediante [`VP_SETUP_NODE_VERSION`](#vp-setup-node-version).

Los scripts de instalación y `vp-setup.exe` leen [variables de entorno](/guide/global-cli#variables-de-instalacion) como `VP_VERSION` y `VP_HOME`.

Si usas Nushell con directorios XDG personalizados, consulta los [requisitos de inicio de Nushell](/guide/global-cli#nushell-y-directorios-xdg) antes de instalar.

Tras la instalación, abre un nuevo shell y ejecuta:

```bash
vp help
```

### Variables de Instalación

Estas variables controlan los scripts de instalación y el instalador independiente de Windows (`vp-setup.exe`).

#### `VP_VERSION`

- **Propósito**: Versión a instalar
- **Predeterminado**: `latest`
- **Equivalente en CLI**: `--version`
- **Ejemplo**:

  ```bash
  VP_VERSION=1.0.0 curl -fsSL https://vite.plus | bash
  ```

  ```powershell
  $env:VP_VERSION="1.0.0"; irm https://vite.plus/ps1 | iex
  ```

  ```bash
  vp-setup.exe --version 1.0.0
  ```

#### `VP_SETUP_NODE_VERSION`

- **Propósito**: Selecciona la versión de Node.js utilizada para instalar las dependencias de JavaScript de la CLI global. Las integraciones de CI como [`setup-vp`](/guide/ci#node-js-durante-la-instalacion) configuran esta variable para reutilizar el entorno de ejecución del proyecto.
- **Valores**: Una versión exacta, un rango de versiones o un alias como `22.23.1`, `22`, `^22.18.0`, `lts` o `latest`. El instalador resuelve el valor una vez en una versión exacta.
- **Predeterminado**: No establecido o vacío. La [configuración de Homebrew](/guide/homebrew#first-use) en modo primero el sistema prefiere un Node.js del sistema compatible. De lo contrario, el instalador utiliza la versión integrada. Los archivos del proyecto, `VP_NODE_VERSION`, las sobrescrituras de sesión y el valor predeterminado del usuario no afectan esta elección.
- **Compatibilidad**: La versión resuelta debe cumplir con los requisitos de Node.js tanto de la CLI global como de su versión fijada de `pnpm`. De lo contrario, el instalador utiliza el valor predeterminado integrado. Un valor no válido o que no se pueda resolver genera un error.
- **Ámbito**: Solo instalación inicial de dependencias. Esta variable no establece una fijación de proyecto, una sobrescritura de sesión ni un valor predeterminado global. [`vp upgrade`](/guide/upgrade#cli-global-vp) no utiliza esta variable.

#### `VP_SETUP_NODE_VERSION_FILE`

- **Propósito**: Archivo de salida opcional para integraciones que necesitan la versión exacta resuelta a partir de `VP_SETUP_NODE_VERSION`.
- **Contenido**: La versión resuelta, como `22.23.1`, escrita tras una instalación exitosa de dependencias. Si la compatibilidad requiere el valor predeterminado integrado para la instalación, el archivo aún contiene la resolución de la versión solicitada.
- **Predeterminado**: No establecido (no escribe ningún archivo). El instalador tampoco escribe ningún archivo cuando `VP_SETUP_NODE_VERSION` no está establecido o está vacío, o cuando se omite la instalación de dependencias.

`setup-vp` gestiona este archivo automáticamente. Usa sus entradas de Node.js para configurar los trabajos de CI.

#### `VP_SETUP_SKIP_INSTALL_LOCKFILE`

Establece esta variable en `1` para recuperarte de un error relacionado con el lockfile durante la instalación global de la CLI o con `vp upgrade`. Todos los demás valores, incluidos los no establecidos o vacíos, mantienen habilitado el lockfile de instalación publicado.

El instalador muestra una advertencia y resuelve dependencias sin leer ni recuperar el lockfile de instalación. La versión de la CLI solicitada permanece fijada, pero las versiones de sus dependencias pueden diferir del lockfile de la versión. Las configuraciones de registro, autenticación y proxy siguen vigentes. Esta opción no afecta a las instalaciones del proyecto como `vp install`.

```bash
# Reintentar la instalación sin el lockfile integrado.
curl -fsSL https://vite.plus | VP_SETUP_SKIP_INSTALL_LOCKFILE=1 bash

# O reintentar una actualización, incluida la versión actualmente instalada.
VP_SETUP_SKIP_INSTALL_LOCKFILE=1 vp upgrade --force
```

```powershell
$env:VP_SETUP_SKIP_INSTALL_LOCKFILE = "1"
try {
  irm https://vite.plus/ps1 | iex
} finally {
  Remove-Item Env:VP_SETUP_SKIP_INSTALL_LOCKFILE
}
```

Mantén esta sobrescritura de forma temporal. Las instalaciones y actualizaciones posteriores volverán a utilizar el lockfile publicado cuando la variable no esté establecida. Para reinstalar una versión afectada con su lockfile, desactiva la variable y ejecuta `vp upgrade <version> --force`.

#### `VP_SETUP_NODE_VERSION`

- **Propósito**: Selecciona la versión de Node.js utilizada para instalar las dependencias de JavaScript de la CLI global. Las integraciones de CI como [`setup-vp`](/guide/ci#node-js-durante-la-instalacion) configuran esta variable para reutilizar el entorno de ejecución del proyecto.
- **Valores**: Una versión exacta, un rango de versiones o un alias como `22.23.1`, `22`, `^22.18.0`, `lts` o `latest`. El instalador resuelve el valor una vez en una versión exacta.
- **Predeterminado**: No establecido o vacío. La [configuración de Homebrew](/guide/homebrew#first-use) en modo primero el sistema prefiere un Node.js del sistema compatible. De lo contrario, el instalador utiliza la versión integrada. Los archivos del proyecto, `VP_NODE_VERSION`, las sobrescrituras de sesión y el valor predeterminado del usuario no afectan esta elección.
- **Compatibilidad**: La versión resuelta debe cumplir con los requisitos de Node.js tanto de la CLI global como de su versión fijada de `pnpm`. De lo contrario, el instalador utiliza el valor predeterminado integrado. Un valor no válido o que no se pueda resolver genera un error.
- **Ámbito**: Solo instalación inicial de dependencias. Esta variable no establece una fijación de proyecto, una sobrescritura de sesión ni un valor predeterminado global. [`vp upgrade`](/guide/upgrade#cli-global-vp) no utiliza esta variable.

#### `VP_SETUP_NODE_VERSION_FILE`

- **Propósito**: Archivo de salida opcional para integraciones que necesitan la versión exacta resuelta a partir de `VP_SETUP_NODE_VERSION`.
- **Contenido**: La versión resuelta, como `22.23.1`, escrita tras una instalación exitosa de dependencias. Si la compatibilidad requiere el valor predeterminado integrado para la instalación, el archivo aún contiene la resolución de la versión solicitada.
- **Predeterminado**: No establecido (no escribe ningún archivo). El instalador tampoco escribe ningún archivo cuando `VP_SETUP_NODE_VERSION` no está establecido o está vacío, o cuando se omite la instalación de dependencias.

`setup-vp` gestiona este archivo automáticamente. Usa sus entradas de Node.js para configurar los trabajos de CI.

#### `VP_SETUP_SKIP_INSTALL_LOCKFILE`

Establece esta variable en `1` para recuperarte de un error relacionado con el lockfile durante la instalación global de la CLI o con `vp upgrade`. Todos los demás valores, incluidos los no establecidos o vacíos, mantienen habilitado el lockfile de instalación publicado.

El instalador muestra una advertencia y resuelve dependencias sin leer ni recuperar el lockfile de instalación. La versión de la CLI solicitada permanece fijada, pero las versiones de sus dependencias pueden diferir del lockfile de la versión. Las configuraciones de registro, autenticación y proxy siguen vigentes. Esta opción no afecta a las instalaciones del proyecto como `vp install`.

```bash
# Reintentar la instalación sin el lockfile integrado.
curl -fsSL https://vite.plus | VP_SETUP_SKIP_INSTALL_LOCKFILE=1 bash

# O reintentar una actualización, incluida la versión actualmente instalada.
VP_SETUP_SKIP_INSTALL_LOCKFILE=1 vp upgrade --force
```

```powershell
$env:VP_SETUP_SKIP_INSTALL_LOCKFILE = "1"
try {
  irm https://vite.plus/ps1 | iex
} finally {
  Remove-Item Env:VP_SETUP_SKIP_INSTALL_LOCKFILE
}
```

Mantén esta sobrescritura de forma temporal. Las instalaciones y actualizaciones posteriores volverán a utilizar el lockfile publicado cuando la variable no esté establecida. Para reinstalar una versión afectada con su lockfile, desactiva la variable y ejecuta `vp upgrade <version> --force`.

#### `VP_HOME`

- **Propósito**: Directorio raíz de Vite+ para binarios, datos y shims
- **Predeterminado**:
  - macOS/Linux: `~/.vite-plus`
  - Windows: `%LOCALAPPDATA%\vite-plus`
- **Equivalente en CLI**: `--install-dir`
- **Ejemplo**:

  ```bash
  VP_HOME=/opt/vite-plus curl -fsSL https://vite.plus | bash
  ```

  ```powershell
  $env:VP_HOME="D:\tools\vite-plus"; irm https://vite.plus/ps1 | iex
  ```

#### `VP_BIN_DIR` / `VP_DATA_DIR` / `VP_CACHE_DIR`

- **Propósito**: Sobrescribe rutas de directorios individuales dentro de `VP_HOME`
- **Predeterminado**: Derivado de `VP_HOME`
  - Binarios: `$VP_HOME/bin`
  - Datos: `$VP_HOME/data`
  - Caché: `$VP_HOME/cache`
- **Ejemplo**:

  ```bash
  VP_BIN_DIR=/usr/local/bin curl -fsSL https://vite.plus | bash
  ```

#### `NPM_CONFIG_REGISTRY`

- **Propósito**: Registro npm personalizado para descargar artefactos de Vite+
- **Predeterminado**: Registro npm oficial (`https://registry.npmjs.org`)
- **Ejemplo**:

  ```bash
  NPM_CONFIG_REGISTRY=https://registry.npmmirror.com curl -fsSL https://vite.plus | bash
  ```

#### `VP_LEGACY_INSTALLER_URL`

- **Propósito**: URL del script de respaldo para binarios antiguos que no pueden ejecutar su propia configuración. El instalador usa esta URL únicamente si falta el script heredado correspondiente en el directorio del instalador.
- **Predeterminado**: `https://viteplus.dev/install-legacy.sh` en macOS y Linux, o `https://viteplus.dev/install-legacy.ps1` en Windows.
- **Ejemplo**:
  ```bash
  VP_LEGACY_INSTALLER_URL=file:///opt/vite-plus/install-legacy.sh bash ./install.sh
  ```

#### `VP_NODE_MANAGER`

- **Propósito**: Habilita o deshabilita la gestión de Node.js durante la configuración
- **Valores**: `yes` (o `1`, `true`), `no` (o `0`, `false`)
- **Predeterminado**: `yes`
- **Ejemplo**:

  ```bash
  VP_NODE_MANAGER=no curl -fsSL https://vite.plus | bash
  ```

#### `VP_PM_MANAGER`

- **Propósito**: Habilita o deshabilita la gestión de gestores de paquetes durante la configuración
- **Valores**: `yes` (o `1`, `true`), `no` (o `0`, `false`)
- **Predeterminado**: `yes`

#### `VP_NPM_MANAGER` / `VP_PNPM_MANAGER` / `VP_YARN_MANAGER` / `VP_BUN_MANAGER`

- **Propósito**: Habilita o deshabilita la gestión para un gestor de paquetes específico
- **Valores**: `yes` (o `1`, `true`), `no` (o `0`, `false`)
- **Predeterminado**: Hereda de `VP_PM_MANAGER`
- **Ejemplo**:

  ```bash
  VP_BUN_MANAGER=no curl -fsSL https://vite.plus | bash
  ```

#### `VP_PR_VERSION`

- **Propósito**: Instala una compilación de vista previa generada por un pull request específico
- **Ejemplo**:

  ```bash
  VP_PR_VERSION=123 curl -fsSL https://vite.plus | bash
  ```

#### Variables de desarrollo

- `VP_DOWNLOAD_BASE_URL`: Sobrescribe la URL base de descarga para artefactos binarios.
- Usa `VP_LOCAL_TGZ` y `VP_LOCAL_BINARY` cuando desarrolles Vite+ mismo. Suministran un archivo `vite-plus.tgz` y un binario `vp` local. Para instalaciones en producción sin acceso público a internet, [usa espejos privados](#instalar-desde-espejos-privados).

### Variables de Ejecución

Estas variables afectan al comando `vp` y a los shims gestionados durante el uso normal.

#### `VP_NODE_DIST_MIRROR`

- **Propósito**: URL de espejo personalizado para distribuir versiones de Node.js
- **Predeterminado**: `https://nodejs.org/dist` en macOS, Windows y Linux con glibc, o `https://unofficial-builds.nodejs.org/download/release` en Linux con musl.
- **Detalles**: [Espejo Personalizado de Node.js](/guide/env#espejo-personalizado-de-nodejs)
- **Ejemplo**: `https://npmmirror.com/mirrors/node`

#### `VP_NODE_VERSION`

- **Propósito**: Sobrescribe la versión de Node.js para la sesión actual
- **Ámbito**: Comandos en tiempo de ejecución. Para la instalación de dependencias del instalador, utiliza [`VP_SETUP_NODE_VERSION`](#vp-setup-node-version).
- **Ejemplo**:

  ```bash
  VP_NODE_VERSION=22.18.0 vp dev
  ```

#### `VP_PACKAGE_MANAGER`

- **Propósito**: Sobrescribe el gestor de paquetes para comandos como `vp install`
- **Ejemplo**:

  ```bash
  VP_PACKAGE_MANAGER=pnpm@10.20.0 vp install
  ```

#### `VP_NODE_SKIP_SIGNATURE_VERIFY`

- **Propósito**: Omite la verificación de firma criptográfica para descargas de Node.js
- **Valores**: `1`, `true`

#### `VP_DOWNLOAD_TIMEOUT`

- **Propósito**: Tiempo de espera de descarga en segundos
- **Predeterminado**: `300` (5 minutos)
- **Ejemplo**:

  ```bash
  VP_DOWNLOAD_TIMEOUT=600 vp install
  ```

#### `VP_SHELL`

- **Propósito**: Sobrescribe la detección de shell para la integración con la terminal
- **Valores**: `bash`, `zsh`, `fish`, `nushell`, `powershell`, `cmd`

#### `VP_BYPASS`

- **Propósito**: Desactiva el redireccionamiento de shims y ejecuta el binario del sistema directamente
- **Valores**: `1`, `true`
- **Ejemplo**:

  ```bash
  VP_BYPASS=1 node --version
  ```

#### Variables internas

Vite+ establece variables adicionales `VP_*` durante el despacho de shims y la integración con el shell (guardas de recursión, registros de versión activa, banderas de envoltorio); no las definas manualmente.

### Variables de Proceso Hijo

Estas variables son establecidas por Vite+ para las herramientas que inicia.

#### `VP_USER_AGENT`

`vp`, `vpr` y `vpx` establecen `VP_USER_AGENT=vp/<version>` para sus procesos hijos. Esto funciona tanto con la CLI global como con el paquete local `vite-plus` del proyecto. Cada invocación reporta su propia versión; cuando la CLI global delega a una CLI local, la versión local toma precedencia.

Usa esta variable para detectar Vite+ incluso cuando un gestor de paquetes subyacente reemplaza `npm_config_user_agent`. Lee el primer token de producto separado por espacios (`vp/<version>`) para que los consumidores puedan tolerar campos adicionales en futuras versiones. El valor identifica la CLI, no el comando ni sus argumentos. Los shims de herramientas ordinarias, como `node`, `npm` y `npx`, preservan un valor heredado sin crear uno nuevo.

### Configuración de TLS/CA

Consulta [Certificados TLS y CA](/guide/tls) para conocer el almacén de confianza que usa `vp` en cada plataforma.

#### `NODE_EXTRA_CA_CERTS`

- **Propósito**: Ruta a un paquete PEM de certificados CA adicionales. En todas las plataformas, `vp` confía en ellos junto con el almacén de confianza del sistema. Node.js los agrega a su propia lista predeterminada de CA. Para confiar en las CA del sistema además de las raíces integradas de Node.js, usa `--use-system-ca` o establece `NODE_USE_SYSTEM_CA=1`
- **Predeterminado**: Ninguno
- **Ejemplo**:
  ```bash
  export NODE_EXTRA_CA_CERTS=/ruta/a/custom-ca.pem
  ```

#### `SSL_CERT_FILE` / `SSL_CERT_DIR`

- **Propósito**: `SSL_CERT_FILE` es una ruta a un paquete PEM de certificados CA, y `SSL_CERT_DIR` es una lista de directorios de certificados separados por `:`. En Windows y macOS, `vp` confía en los certificados de `SSL_CERT_FILE` junto con el almacén de confianza del sistema e ignora `SSL_CERT_DIR`. En Linux, ambas variables reemplazan el almacén de confianza del sistema, como en OpenSSL y curl
- **Predeterminado**: Almacén de confianza del sistema

#### `VP_INSECURE_TLS`

- **Propósito**: Desactiva la verificación de certificados HTTPS
- **Valores**: `1`, `true`, `yes` u `on` (sin distinguir mayúsculas/minúsculas). Otros valores mantienen la verificación habilitada

::: danger
Usar `VP_INSECURE_TLS` desactiva la seguridad de transporte y te expone a ataques man-in-the-middle. Úsalo solo para solucionar problemas en redes aisladas.
:::

### Registro y Depuración

#### `VP_LOG`

- **Propósito**: Nivel de detalle de registro
- **Valores**: `trace`, `debug`, `info`, `warn`, `error`
- **Ejemplo**:

  ```bash
  VP_LOG=debug vp check
  ```

#### `VP_DEBUG_SHIM`

- **Propósito**: Imprime diagnósticos de resolución en stderr cuando se ejecutan shims gestionados
- **Valores**: `1`, `true`

### Variables de Entorno Estándar

Vite+ también respeta estas variables de entorno estándar:

#### Nushell y directorios XDG

Si personalizas `XDG_DATA_HOME` o `XDG_CONFIG_HOME`, configúralos **antes de iniciar Nushell**, mediante tu aplicación de terminal, el sistema operativo o el shell padre. Este es un [requisito de inicio de Nushell](https://www.nushell.sh/book/configuration.html#changing-default-directories); definirlos únicamente en `config.nu` o `env.nu` no configura los directorios de inicio de la sesión en ejecución.

Las asignaciones en esos archivos aún afectan a los procesos secundarios. El instalador de Vite+ inicia un Nushell secundario para localizar su directorio de carga automática (vendor autoload), por lo que puede escribir `vite-plus.nu` en un directorio que las nuevas sesiones normales no leen. La instalación puede completarse con éxito mientras `vp` permanece no disponible en esas sesiones.

Si esto sucede, abre tu configuración de Nushell con `config nu` y añade una línea `source` que apunte al archivo `env.nu` de Vite+ instalado. Para una instalación nueva por defecto en macOS o Linux sin un `XDG_CONFIG_HOME` personalizado, usa:

```nu
source ~/.config/vite-plus/env.nu
```

Para un `XDG_CONFIG_HOME` personalizado, usa la ruta absoluta a `<XDG_CONFIG_HOME>/vite-plus/env.nu` tal como se resolvió durante la instalación. Para una instalación bajo `VP_HOME` o una instalación existente en `~/.vite-plus`, usa `<VP_HOME>/env.nu` o `~/.vite-plus/env.nu` en su lugar. Reemplaza los marcadores de posición con rutas reales y entrecomilla las rutas que contengan espacios. Abre una nueva sesión de Nushell y ejecuta `vp help` para verificar la configuración.

#### Versión de Nushell

Utiliza Nushell 0.112.1 o posterior. En Nushell, un comando personalizado o alias puede tener el mismo nombre que un comando integrado, por ejemplo `def update []`. Nushell lee el `env.nu` de Vite+ después de tu configuración. Por lo tanto, `env.nu` debe llamar a los comandos integrados con el [sigilo `%`](https://www.nushell.sh/lang-guide/chapters/custom_commands.html#calling-custom-commands), que se agregó en Nushell 0.112.1.

`vp env setup` verifica el `nu` presente en el `PATH`. Con un Nushell anterior, escribe `env.nu` sin el sigilo. Ese `env.nu` sigue funcionando, pero un comando personalizado con el nombre de un comando integrado puede detener Nushell al inicio con `nu::parser::extra_positional` o un error de análisis sintáctico similar. Tras actualizar Nushell, vuelve a ejecutar `vp env setup`.

Si tienes más de una instalación de Nushell, asegúrate de que el `nu` presente en el `PATH` durante `vp env setup` sea el Nushell que inicias. Un Nushell anterior a la 0.112.1 no puede analizar un `env.nu` que `vp env setup` escribió para una versión posterior.

#### `CI`

- **Propósito**: Indica ejecución en un entorno de integración continua
- **Efecto**: Desactiva las preguntas interactivas y ajusta la salida de registro para registros no interactivos.

#### `NO_COLOR`

- **Propósito**: Desactiva la salida con color en la terminal (según [no-color.org](https://no-color.org))

#### `HOME` / `USERPROFILE`

- **Propósito**: Directorio home del usuario actual para resolver rutas por defecto

### Precedencia

Cuando se admiten tanto flags de CLI como variables de entorno, los flags de línea de comandos tienen prioridad sobre las variables de entorno.

### Homebrew

El [tap oficial de Homebrew](/guide/homebrew) instala la CLI nativa. La configuración de la primera ejecución instala las dependencias de JavaScript correspondientes en tu directorio de datos y configura tu terminal, los shims y las preferencias de gestión del entorno. La configuración almacena su estado en tus directorios sin escribir en el prefijo de Homebrew.

Los comandos posteriores reutilizan esa configuración mientras el binario instalado permanezca sin cambios. Los shims generados siguen el punto de entrada público de `vp` de Homebrew cuando Homebrew reemplaza una versión. La configuración conserva tus preferencias de gestión guardadas durante este reemplazo.

Para preferir tu Node.js y gestores de paquetes existentes durante la primera ejecución, usa:

```bash
VP_NODE_MANAGER=no VP_PM_MANAGER=no vp help
```

También puedes ejecutar `vp env off` o `vp env on` antes de instalar las dependencias de la CLI. Cuando Node.js está en modo primero el sistema, `vp --version` y `vp -V` omiten la configuración.

En este modo, la [configuración de Homebrew](/guide/homebrew#first-use) usa un Node.js del sistema compatible para ejecutar el pnpm fijado. Si no hay ninguno disponible, usa el Node.js fijado del lanzamiento. Otros comandos aún pueden descargar runtimes faltantes o dependencias del proyecto.

Usa Homebrew para [actualizar](/guide/upgrade#homebrew) o [eliminar](/guide/implode#homebrew) su paquete.

`vp env doctor` identifica el origen de Homebrew, el nombre de la fórmula y su ruta binaria. Comprueba el comando `vp` y el directorio de shims de usuario en el `PATH` por separado. Si solo falta el directorio de shims, sigue sus instrucciones de configuración de terminal para habilitar los shims.

Consulta la [guía oficial del tap](/guide/homebrew) para la configuración del registro e instrucciones de migración.

### Instalar desde espejos privados

Para instalar la CLI global sin acceso público a internet, necesitas las URL de un registro privado de npm y un espejo de Node.js. Usa una copia local de `install.ps1` o `vp-setup.exe` en Windows, o de `install.sh` en macOS y Linux.

En Windows, define `VP_VERSION` con la versión exacta de Vite+ en tu registro y reemplaza las URL de ejemplo por las URL de tu espejo.

```powershell
$env:VP_VERSION = "<vite-plus-version>"
$env:NPM_CONFIG_REGISTRY = "https://npm.corp.example/"
$env:VP_NODE_DIST_MIRROR = "https://artifacts.corp.example/nodejs/dist"
.\install.ps1
```

::: details ¿Qué archivos necesitan los espejos?

- **Registro npm** (`NPM_CONFIG_REGISTRY`). El instalador lee el paquete de la CLI global para tu plataforma, como `@voidzero-dev/vite-plus-cli-win32-x64-msvc` para Windows x64. El registro debe conservar los campos publicados `dist.integrity` y `dist.attestations.provenance.predicateType` y servir el tarball en una URL alcanzable desde tu máquina. Los scripts de arranque necesitan acceso de lectura a este paquete sin credenciales de `.npmrc`. El registro también debe servir el pnpm fijado por el instalador y las dependencias de tu plataforma listadas en el `vp-install-lock.yaml` del paquete de la CLI global.
- **Espejo de Node.js** (`VP_NODE_DIST_MIRROR`). El instalador espera la estructura de distribución de Node.js, incluyendo `index.json`, el archivo comprimido para tu plataforma y los archivos de suma de verificación (checksum). El campo `vpNodeVersion` en el paquete de la CLI global especifica la versión predeterminada de Node.js. Consulta [Espejo Personalizado de Node.js](/guide/env#espejo-personalizado-de-nodejs).

También puedes encontrar `vp-install-lock.yaml` junto al binario `vp` en el [archivo de lanzamiento](https://github.com/voidzero-dev/vite-plus/releases) de la versión que planeas instalar. Para conocer la versión de pnpm del instalador, revisa `PINNED_PNPM_VERSION` en `crates/vp_setup/src/install.rs` en la misma etiqueta de lanzamiento.

:::

Las variables de desarrollo `VP_LOCAL_TGZ` y `VP_LOCAL_BINARY` suministran únicamente la compilación local. La configuración aún necesita Node.js, pnpm y las dependencias de la CLI.

Si solo necesitas la CLI en tu proyecto, puedes [instalar `vite-plus` desde un registro privado](/guide/ci#ci-offline-con-un-registro-privado).

## Hosts de Red

En Linux, puedes copiar `install.sh` desde una máquina conectada y ejecutar `bash ./install.sh`. Para una versión estable usando npm o pnpm con paquetes del registro público, permite tráfico saliente HTTPS hacia el registro npm y el host de Node.js correspondiente a tu plataforma.

### Configuración y uso diario

| Host predeterminado                                                                                             | Cuándo lo necesitas                                                                                                                                                   | Sobrescritura                                                                                         |
| --------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| `registry.npmjs.org`                                                                                            | Setup y `vp upgrade` obtienen la CLI, pnpm y dependencias. `vp env` descarga gestores de paquetes. `vp install`, `vp dlx` y `vp create` pueden descargar paquetes npm. | [`NPM_CONFIG_REGISTRY`](#npm-config-registry). Las descargas de gestores gestionados también leen `.npmrc`. |
| `nodejs.org` en macOS, Windows y Linux con glibc. `unofficial-builds.nodejs.org` en Linux con musl (como Alpine). | Setup y `vp env` resuelven versiones como `lts` y descargan Node.js.                                                                                                  | [`VP_NODE_DIST_MIRROR`](#vp-node-dist-mirror)                                                         |

`vp env list-remote` lista versiones de Node.js y gestores de paquetes. Usa `vp env list-remote node` para consultar únicamente el índice de Node.js. La verificación de firma de Node.js utiliza claves integradas y no requiere un servidor de claves.

Los comandos interactivos de `vp` pueden consultar npm en busca de actualizaciones incluso con todas las herramientas instaladas. Vite+ almacena el resultado en caché durante 24 horas. Establece `VP_NO_UPDATE_CHECK=1` para deshabilitar las [comprobaciones automáticas de actualizaciones](/guide/upgrade#comprobaciones-automaticas-de-actualizaciones).

### Hosts para características específicas

| Característica                              | Hosts adicionales                                                          | Cuándo los necesitas                                                                                                                                                                                   |
| ------------------------------------------- | -------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Instalador de una sola línea                | `vite.plus`, `viteplus.dev`                                                | `vite.plus` redirige a `install.sh` o `install.ps1` en `viteplus.dev`. Una copia local omite esta descarga. Binarios más antiguos también pueden requerir el [instalador heredado](#vp-legacy-installer-url). |
| Instalador independiente de Windows         | `setup.viteplus.dev`, `github.com`, `release-assets.githubusercontent.com` | La página de configuración enlaza a GitHub Releases, que redirige al host de activos. Puedes copiar el ejecutable desde una máquina conectada.                                                          |
| [Tap estable de Homebrew](/guide/homebrew)  | `github.com`, `release-assets.githubusercontent.com`                       | Homebrew obtiene el tap y el archivo de lanzamiento al instalar o actualizar. La configuración de la CLI necesita el registro npm y también puede necesitar el host de Node.js. |
| [Compilaciones de vista previa](#vp-pr-version) | `registry-bridge.viteplus.dev`                                         | El puente sirve paquetes de vista previa. Otras dependencias pueden seguir viniendo de `registry.npmjs.org`.                                                                                            |
| Plantillas de GitHub para `vp create`       | `github.com`, `codeload.github.com`                                        | Para plantillas como `vite:library`, `degit` resuelve la revisión en GitHub y descarga el archivo desde codeload.                                                                                      |
| Plantillas de GitLab para `vp create`       | `gitlab.com`                                                               | `degit` resuelve la revisión y descarga la plantilla.                                                                                                                                                  |
| Proyectos Yarn                              | `registry.yarnpkg.com`                                                     | Yarn obtiene las dependencias del proyecto aquí por defecto. En Yarn moderno, define [`npmRegistryServer`](https://yarnpkg.com/configuration/yarnrc#npmRegistryServer) en `.yarnrc.yml` para cambiarlo. |

Las dependencias del proyecto, generadores y tareas pueden contactar otros hosts. Los generadores pueden llamar a `api.github.com`. Vite+ deshabilita estas consultas para los generadores de Bingo del espacio de trabajo con `--skip-requests`. Consulta [qué comandos pueden usar la red](/guide/ci#que-comandos-pueden-usar-la-red).

Para máquinas sin acceso público a internet, consulta [Instalar desde espejos privados](#instalar-desde-espejos-privados).

## Usar sin un Paquete Local

La instalación global es suficiente para flujos de trabajo de entornos de ejecución, gestores de paquetes y ejecución de tareas:

```bash
vp env setup
node -v
pnpm -v
vp run build
```

Sin embargo, para herramientas específicas del proyecto como `vp dev`, `vp check` y `vp test`, necesitas agregar el paquete local `vite-plus` a tu proyecto.

## Ejecutar un comando en otro directorio

Usa `vp -C <dir> <comando>` para ejecutar cualquier comando `vp` desde otro directorio de trabajo. Consulta [Apuntar a un paquete con `-C`](/guide/monorepo#apuntar-a-un-paquete-con-c) para ver ejemplos y detalles.

## Usar Ambas CLIs Juntas

Cuando ejecutas `vp` dentro de un proyecto que tiene `vite-plus` instalado localmente:

1. El binario global `vp` detecta la instalación local de `vite-plus`.
2. Transfiere el control a la CLI local del proyecto.
3. Esto garantiza que todos en tu equipo usen la versión exacta de las herramientas definida en `package.json`.

Fuera de un proyecto con `vite-plus`, la CLI global utiliza su propio conjunto de herramientas empaquetado.

## Próximos Pasos

- [Entorno](/guide/env) cubre la selección de Node.js y gestores de paquetes, fijación, shims e instalaciones gestionadas.
- [Gestión de Paquetes](/guide/package-management/) cubre los flujos de trabajo de pnpm, npm, Yarn y Bun.
- [Ejecución](/guide/run) cubre scripts de paquetes y tareas cacheadas del espacio de trabajo.
- [Actualizar Vite+](/guide/upgrade) explica las actualizaciones de la CLI global. Consulta [Actualizar Proyecto Vite+](/guide/upgrade-project) para actualizaciones locales del proyecto.
- [Eliminar Vite+](/guide/implode) elimina el binario global y sus datos gestionados.
