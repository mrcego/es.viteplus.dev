# Certificados TLS y CA

`vp` verifica los certificados HTTPS contra el almacén de confianza del sistema operativo. Esta página describe dónde encuentra certificados de confianza cada plataforma y cómo agregar una CA corporativa.

Estas reglas aplican a las solicitudes HTTPS que `vp` envía por sí mismo: descargas de Node.js y gestores de paquetes, solicitudes al registro de paquetes, solicitudes de [caché remota](/guide/remote-caching) y `vp upgrade`. Las herramientas que se ejecutan sobre Node.js, como npm, pnpm y Vite, siguen en su lugar la [configuración de Node.js](https://nodejs.org/api/cli.html#node_extra_ca_certsfile).

## Plataformas

| Plataforma | Verificación       | Certificados de confianza                                                     |
| ---------- | ------------------ | ----------------------------------------------------------------------------- |
| Windows    | SChannel           | Almacenes de certificados de Windows                                          |
| macOS      | Security.framework | Raíces del sistema y Llavero (Keychain), con sus ajustes de confianza         |
| Linux      | rustls             | Archivos CA de la distribución, como `/etc/ssl/certs/ca-certificates.crt`     |

En Windows y macOS, `vp` confía en una CA empresarial instalada en el almacén del sistema sin configuración adicional.

## Agregar un certificado CA

Establece `NODE_EXTRA_CA_CERTS` con la ruta a un archivo PEM. En todas las plataformas, `vp` confía en los certificados del archivo junto con el almacén del sistema:

```bash
export NODE_EXTRA_CA_CERTS=/ruta/a/corporate-ca.pem
```

Node.js también agrega estos certificados a su propia lista predeterminada de CA, pero esta variable no hace que Node.js confíe en el almacén del sistema. Para confiar en las CA del sistema además de las raíces integradas de Node.js, usa [`--use-system-ca`](https://nodejs.org/api/cli.html#--use-system-ca) o establece `NODE_USE_SYSTEM_CA=1`. Con la configuración predeterminada, una CA instalada únicamente en el Llavero de macOS o en el almacén de certificados de Windows puede funcionar para `vp` y fallar en una herramienta que se ejecute sobre Node.js.

`SSL_CERT_FILE` también especifica un archivo PEM, pero su efecto depende de la plataforma:

- **Windows y macOS**: `vp` confía en los certificados del archivo junto con el almacén del sistema.
- **Linux**: `SSL_CERT_FILE` y `SSL_CERT_DIR` reemplazan al almacén del sistema, como en OpenSSL y curl. `vp` confía únicamente en los certificados de estas ubicaciones y de `NODE_EXTRA_CA_CERTS`.

En Linux, si `SSL_CERT_FILE` o `SSL_CERT_DIR` no proporcionan certificados, por ejemplo porque el archivo no existe, `vp` confía únicamente en los certificados de `NODE_EXTRA_CA_CERTS`. Si esa variable tampoco proporciona ninguno, `vp` no puede crear su cliente HTTPS y cada solicitud falla con un error que menciona `SSL_CERT_FILE` o `SSL_CERT_DIR`. Los comandos que descargan archivos o consultan un registro fallan entonces. Cuando falla una solicitud de [caché remota](/guide/remote-caching), `vp run` ejecuta la tarea localmente.

En todas las plataformas, `vp` imprime una advertencia y omite el archivo cuando no puede leer o analizar el archivo indicado por `SSL_CERT_FILE` o `NODE_EXTRA_CA_CERTS`.

## Imágenes sin certificados CA {#images-without-ca-certificates}

Algunas imágenes mínimas de Linux, como `debian:bookworm-slim` y `node:24-bookworm-slim`, no incluyen el paquete `ca-certificates`. Cuando `vp` no encuentra certificados CA en Linux, utiliza una instantánea de los certificados raíz de Mozilla que viene integrada en `vp`. Esta lista puede diferir de la lista de Node.js, por lo que `vp` y las herramientas que se ejecutan sobre Node.js pueden aceptar cadenas de certificados diferentes. Las compilaciones de Windows y macOS no incluyen estos certificados, porque allí el almacén del sistema siempre está disponible.

`vp` no utiliza los certificados integrados en estos casos:

- El almacén del sistema contiene al menos un certificado.
- `SSL_CERT_FILE` o `SSL_CERT_DIR` está definido.
- `NODE_EXTRA_CA_CERTS` proporciona un certificado. `vp` entonces confía únicamente en ese certificado.

Para usar el almacén de confianza de la distribución en su lugar, instala el paquete `ca-certificates`.

## Certificados rechazados

`vp` no reintenta un certificado rechazado con otros certificados de confianza. Para diagnosticar un problema de TLS, establece `VP_LOG=vp_shared=debug`. `vp` entonces registra estos mensajes cuando crea su cliente HTTPS:

- `added <count> extra root certs from <variable>`, para `SSL_CERT_FILE` y `NODE_EXTRA_CA_CERTS` cuando proporcionan certificados.
- `system CA store is empty; using the bundled Mozilla root certificates for TLS verification`, cuando `vp` usa los certificados integrados.

`VP_INSECURE_TLS=1` desactiva la verificación de certificados. Úsalo solo para diagnosticar un problema, nunca en producción.
