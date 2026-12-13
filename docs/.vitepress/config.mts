import { resolve } from 'node:path';

import type { VoidZeroThemeConfig } from '@voidzero-dev/vitepress-theme';
import { extendConfig } from '@voidzero-dev/vitepress-theme/config';
import type { HeadConfig } from 'vitepress';
import { defineConfig } from 'vitepress';
import { withMermaid } from 'vitepress-plugin-mermaid';
import { groupIconMdPlugin, groupIconVitePlugin } from 'vitepress-plugin-group-icons'
import llmstxt from 'vitepress-plugin-llms';
import { resolveDocsSiteOrigin } from './site-origin.ts';

const siteOrigin = resolveDocsSiteOrigin();
const docsOrigin = siteOrigin || 'https://es.viteplus.dev';
const installShUrl = siteOrigin ? `${siteOrigin}/install.sh` : 'https://vite.plus';
const installPs1Url = siteOrigin ? `${siteOrigin}/install.ps1` : 'https://vite.plus/ps1';

function rewriteInstallUrls(text: string): string {
  if (!siteOrigin) {
    return text;
  }
  return text
    .replaceAll('https://vite.plus/ps1', installPs1Url)
    .replaceAll('https://vite.plus', installShUrl);
}

const taskRunnerGuideItems = [
  {
    text: 'Ejecución (Run)',
    link: '/guide/run',
  },
  {
    text: 'Caché de Tareas',
    link: '/guide/cache',
    items: [
      { text: 'Rastreo Automático de Datos', link: '/guide/automatic-data-tracking' },
      { text: 'Caché Remota', link: '/guide/remote-caching' },
      { text: 'Caché de GitHub Actions', link: '/guide/github-actions-cache' },
    ],
  },
  {
    text: 'Ejecutar Binarios',
    items: [
      { text: 'Vista General', link: '/guide/vpx' },
      { text: 'vp dlx', link: '/guide/package-management/dlx' },
    ],
  },
];

const guideSidebar = [
  {
    text: 'Introducción',
    items: [
      { text: 'Primeros Pasos', link: '/guide/' },
      { text: 'CLI Global', link: '/guide/global-cli' },
      { text: 'CLI Local del Proyecto', link: '/guide/local-cli' },
      { text: 'Crear un Proyecto', link: '/guide/create' },
      {
        text: 'Migrar a Vite+',
        link: '/guide/migrate',
        items: [
          { text: 'Reglas de Migración', link: '/guide/migrate-rules' },
          { text: 'Actualizar a Vitest 5', link: '/guide/vitest-v5' },
        ],
      },
      { text: 'Actualizar Proyecto Vite+', link: '/guide/upgrade-project' },
      { text: 'Entorno', link: '/guide/env' },
      { text: '¿Por qué Vite+?', link: '/guide/why' },
    ],
  },
  {
    text: 'Desarrollo',
    items: [
      { text: 'Desarrollo (Dev)', link: '/guide/dev' },
      {
        text: 'Comprobación (Check)',
        link: '/guide/check',
        items: [
          { text: 'Lint', link: '/guide/lint' },
          { text: 'Formato (Fmt)', link: '/guide/fmt' },
        ],
      },
      { text: 'Pruebas (Test)', link: '/guide/test' },
    ],
  },
  {
    text: 'Ejecución',
    items: taskRunnerGuideItems,
  },
  {
    text: 'Compilación',
    items: [
      { text: 'Compilar (Build)', link: '/guide/build' },
      { text: 'Empaquetar (Pack)', link: '/guide/pack' },
    ],
  },
  {
    text: 'Gestión de Paquetes',
    items: [
      { text: 'Vista General', link: '/guide/package-management/' },
      {
        text: 'Selección del Gestor de Paquetes',
        link: '/guide/package-management/package-manager-selection',
      },
      { text: 'Paquetes Globales', link: '/guide/package-management/global-packages' },
      {
        text: 'Comandos Principales',
        items: [
          { text: 'install', link: '/guide/package-management/install' },
          { text: 'add', link: '/guide/package-management/add' },
          { text: 'remove', link: '/guide/package-management/remove' },
          { text: 'update', link: '/guide/package-management/update' },
          { text: 'dedupe', link: '/guide/package-management/dedupe' },
          { text: 'outdated', link: '/guide/package-management/outdated' },
          { text: 'list', link: '/guide/package-management/list' },
          { text: 'why', link: '/guide/package-management/why' },
          { text: 'info', link: '/guide/package-management/info' },
          { text: 'link', link: '/guide/package-management/link' },
          { text: 'unlink', link: '/guide/package-management/unlink' },
          { text: 'rebuild', link: '/guide/package-management/rebuild' },
          { text: 'dlx', link: '/guide/package-management/dlx' },
        ],
      },
      {
        text: 'Comandos Reenviados',
        collapsed: true,
        items: [
          {
            text: 'Instalación y Limpieza',
            items: [
              { text: 'pm ci', link: '/guide/package-management/ci' },
              { text: 'pm prune', link: '/guide/package-management/prune' },
            ],
          },
          {
            text: 'Inspección y Diagnóstico',
            items: [
              { text: 'pm licenses', link: '/guide/package-management/licenses' },
              { text: 'pm search', link: '/guide/package-management/search' },
              { text: 'pm audit', link: '/guide/package-management/audit' },
              { text: 'pm fund', link: '/guide/package-management/fund' },
              { text: 'pm ping', link: '/guide/package-management/ping' },
            ],
          },
          {
            text: 'Desarrollo Local',
            items: [
              { text: 'pm approve-builds', link: '/guide/package-management/approve-builds' },
              { text: 'pm patch', link: '/guide/package-management/patch' },
              { text: 'pm patch-commit', link: '/guide/package-management/patch-commit' },
            ],
          },
          {
            text: 'Publicación',
            items: [
              { text: 'pm pack', link: '/guide/package-management/pack' },
              { text: 'pm version', link: '/guide/package-management/version' },
              { text: 'pm publish', link: '/guide/package-management/publish' },
              { text: 'pm stage', link: '/guide/package-management/stage' },
              { text: 'pm dist-tag', link: '/guide/package-management/dist-tag' },
              { text: 'pm deprecate', link: '/guide/package-management/deprecate' },
            ],
          },
          {
            text: 'Registro y Cuentas',
            items: [
              { text: 'pm login', link: '/guide/package-management/login' },
              { text: 'pm logout', link: '/guide/package-management/logout' },
              { text: 'pm whoami', link: '/guide/package-management/whoami' },
              { text: 'pm token', link: '/guide/package-management/token' },
              { text: 'pm owner', link: '/guide/package-management/owner' },
              { text: 'pm team', link: '/guide/package-management/team' },
            ],
          },
          {
            text: 'Configuración y Mantenimiento',
            items: [
              { text: 'pm config', link: '/guide/package-management/config' },
              { text: 'pm pkg', link: '/guide/package-management/pkg' },
              { text: 'pm cache', link: '/guide/package-management/cache' },
            ],
          },
        ],
      },
    ],
  },
  {
    text: 'Mantenimiento',
    items: [
      { text: 'Homebrew', link: '/guide/homebrew' },
      { text: 'Actualizar Vite+', link: '/guide/upgrade' },
      { text: 'Eliminar Vite+', link: '/guide/implode' },
    ],
  },
  {
    text: 'Flujo de Trabajo',
    items: [
      { text: 'Integración con IDE', link: '/guide/ide-integration' },
      { text: 'CI', link: '/guide/ci' },
      { text: 'Docker', link: '/guide/docker' },
      { text: 'Hooks de Commit', link: '/guide/commit-hooks' },
      { text: 'Guía de Monorepo', link: '/guide/monorepo' },
      { text: 'Solución de Problemas', link: '/guide/troubleshooting' },
      { text: 'Certificados TLS y CA', link: '/guide/tls' },
    ],
  },
];

export default extendConfig(
  withMermaid(
    defineConfig({
      title: 'Vite+',
      titleTemplate: ':title | El conjunto de herramientas unificado para la Web',
      description: 'El conjunto de herramientas unificado para la Web',
      cleanUrls: true,
      head: [
        ['link', { rel: 'icon', type: 'image/svg+xml', href: '/favicon.svg' }],
        [
          'link',
          {
            rel: 'preconnect',
            href: 'https://fonts.gstatic.com',
            crossorigin: 'true',
          },
        ],
        ['meta', { name: 'theme-color', content: '#7474FB' }],
        ['meta', { property: 'og:type', content: 'website' }],
        ['meta', { property: 'og:site_name', content: 'Vite+' }],
        ['meta', { name: 'twitter:card', content: 'summary_large_image' }],
        ['meta', { name: 'twitter:site', content: '@voidzerodev' }],
      ],
      vite: {
        define: {
          __DOCS_ORIGIN__: JSON.stringify(docsOrigin),
          __DOCS_INSTALL_SH_URL__: JSON.stringify(installShUrl),
          __DOCS_INSTALL_PS1_URL__: JSON.stringify(installPs1Url),
        },
        optimizeDeps: {
          include: ['mermaid > @braintree/sanitize-url'],
        },
        resolve: {
          alias: [
            { find: '@local-assets', replacement: resolve(import.meta.dirname, 'theme/assets') },
            { find: '@layouts', replacement: resolve(import.meta.dirname, 'theme/layouts') },
            // dayjs ships CJS by default; redirect to its ESM build so
            // mermaid (imported via vitepress-plugin-mermaid) works in dev
            { find: /^dayjs$/, replacement: 'dayjs/esm' },
          ],
        },
        plugins: [
          groupIconVitePlugin({
            customIcon: {
              tsdown: 'https://tsdown.dev/tsdown.svg'
            }
          }),
          llmstxt({
            ignoreFiles: ['team'],
            description: 'El conjunto de herramientas unificado para la Web',
          }),
        ],
      },
      themeConfig: {
        variant: 'viteplus' as VoidZeroThemeConfig['variant'],
        nav: [
          {
            text: 'Guía',
            link: '/guide/',
            activeMatch: '^/guide/',
          },
          {
            text: 'Configuración',
            link: '/config/',
            activeMatch: '^/config/',
          },
          {
            text: 'Recursos',
            items: [
              { text: 'Equipo', link: '/team' },
              { text: 'GitHub', link: 'https://github.com/voidzero-dev/vite-plus' },
              { text: 'Versiones', link: 'https://github.com/voidzero-dev/vite-plus/releases' },
              {
                text: 'Anuncio',
                link: 'https://voidzero.dev/posts/announcing-vite-plus-1-0',
              },
              {
                text: 'Contribuir',
                link: 'https://github.com/voidzero-dev/vite-plus/blob/main/CONTRIBUTING.md',
              },
            ],
          },
        ],
        sidebar: {
          '/guide/': guideSidebar,
          '/config/': [
            {
              text: 'Configuración',
              items: [
                { text: 'Configurando Vite+', link: '/config/' },
                { text: 'Crear (Create)', link: '/config/create' },
                { text: 'Ejecución (Run)', link: '/config/run' },
                { text: 'Formato (Fmt)', link: '/config/fmt' },
                { text: 'Lint', link: '/config/lint' },
                { text: 'Comprobación (Check)', link: '/config/check' },
                { text: 'Pruebas (Test)', link: '/config/test' },
                { text: 'Construcción (Build)', link: '/config/build' },
                { text: 'Empaquetado (Pack)', link: '/config/pack' },
                { text: 'Staged', link: '/config/staged' },
              ],
            },
          ],
        },
        socialLinks: [
          { icon: 'github', link: 'https://github.com/voidzero-dev/vite-plus' },
          { icon: 'x', link: 'https://x.com/voidzerodev' },
          { icon: 'discord', link: 'https://discord.gg/cC6TEVFKSx' },
          { icon: 'bluesky', link: 'https://bsky.app/profile/voidzero.dev' },
        ],
        outline: {
          level: [2, 3],
          label: 'En esta página',
        },
        search: {
          provider: 'local',
          options: {
            locales: {
              root: {
                translations: {
                  button: {
                    buttonText: 'Buscar',
                    buttonAriaLabel: 'Buscar'
                  },
                  modal: {
                    noResultsText: 'No se han encontrado resultados',
                    resetButtonTitle: 'Limpiar búsqueda',
                    footer: {
                      selectText: 'para seleccionar',
                      navigateText: 'para navegar',
                      closeText: 'para cerrar'
                    }
                  }
                }
              }
            }
          }
        },
        footer: {
          copyright: `© ${new Date().getFullYear()} VoidZero Inc. y contribuyentes.`,
          nav: [
            {
              title: "Empresa",
              items: [
                { text: "VoidZero", link: "https://voidzero.dev" },
                { text: "Vite", link: "https://vite.dev" },
                { text: "Vitest", link: "https://vitest.dev" },
                { text: "Rolldown", link: "https://rolldown.rs" },
                { text: "Oxc", link: "https://oxc.rs" },
              ],
            },
          ],
          social: [
            { icon: "github", link: "https://github.com/voidzero-dev/vite-plus" },
            { icon: "x", link: "https://x.com/voidzerodev" },
            { icon: "discord", link: "https://discord.gg/cC6TEVFKSx" },
            { icon: "bluesky", link: "https://bsky.app/profile/voidzero.dev" },
          ],
        }
      },
      transformHead({ page, pageData: { frontmatter } }): Array<HeadConfig> {
        const url = 'https://viteplus.dev/' + page.replace(/\.md$/, '').replace(/index$/, '');
        const title = typeof frontmatter.title === 'string' ? frontmatter.title : 'Vite+';
        const description =
          typeof frontmatter.description === 'string'
            ? frontmatter.description
            : 'El conjunto de herramientas unificado para la Web';
        return [
          ['meta', { property: 'og:title', content: title }],
          [
            'meta',
            {
              property: 'og:image',
              content: `https://viteplus.dev/${frontmatter.cover ?? 'og.jpg'}`,
            },
          ],
          ['meta', { property: 'og:url', content: url }],
          ['meta', { property: 'og:description', content: description }],
          ['link', { rel: 'canonical', href: url }],
        ];
      },
      markdown: {
        config(md) {
          md.use(groupIconMdPlugin);
          if (siteOrigin) {
            md.core.ruler.push('rewrite-install-urls', (state) => {
              const walk = (tokens: typeof state.tokens) => {
                for (const token of tokens) {
                  if (
                    token.type === 'fence' ||
                    token.type === 'code_inline' ||
                    token.type === 'text'
                  ) {
                    token.content = rewriteInstallUrls(token.content);
                  }
                  if (token.type === 'link_open') {
                    const href = token.attrGet('href');
                    if (href) {
                      token.attrSet('href', rewriteInstallUrls(href));
                    }
                  }
                  if (token.children) {
                    walk(token.children);
                  }
                }
              };
              walk(state.tokens);
            });
          }
        },
      },
    }),
  ),
);
