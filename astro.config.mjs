// The OpenRTX website: Starlight builds the pages in src/content/docs/.
import { execSync } from 'node:child_process';
import starlight from '@astrojs/starlight';
import tailwindcss from '@tailwindcss/vite';
import { defineConfig } from 'astro/config';

/**
 * The path the site is served under, with a slash at both ends: `/` on openrtx.org,
 * `/openrtx.github.io/` on a fork's Pages. Astro writes absolute links, so each place
 * the site is published gets its own build (the deploy workflow sets SITE_BASE).
 */
const base = `/${(process.env.SITE_BASE ?? '/').replace(/^\/+|\/+$/g, '')}/`.replace('//', '/');

/** This repository, where pages are edited and builds are found. */
const REPO = 'https://github.com/OpenRTX/openrtx.github.io';

/** Where the flasher is. The radio cards on the home page link into it. */
const FLASHER = process.env.FLASHER_URL || 'https://turnrye.github.io/openrtx-web-flasher/';

/**
 * Where the reference material for contributors lives. A placeholder until the wiki is set
 * up: pages that moved there are linked and redirected to wikiPage() addresses under it.
 */
const WIKI = (process.env.WIKI_URL || 'https://github.com/OpenRTX/OpenRTX/wiki').replace(/\/+$/, '');

/** A page of the wiki, by its old address on this site: 'hardware/md380' -> …/wiki/hardware-md380. */
const wikiPage = (page) => `${WIKI}/${page.replace(/^\/+|\/+$/g, '').replaceAll('/', '-')}`;

/** Pages that moved to the wiki; their old addresses redirect there. */
const MOVED_TO_WIKI = [
  'developers_guide',
  'compiling',
  'tests',
  'linux',
  'software',
  'nvm',
  'software_modes',
  'coding_style',
  'peripheral_table',
  'rtxlink',
  'binary_cps_format',
  'at1846_registers',
  'hardware/hardware',
  'hardware/cs7000',
  'hardware/ft2d',
  'hardware/gd77',
  'hardware/hd1',
  'hardware/md380',
  'hardware/md9600',
  'hardware/mduv380',
  'hardware/rt4d',
  'hardware/uv878',
  'm17/hw_mods',
  'm17/md380_mods',
  'm17/mduv380_mods',
];

/** The commit being built: BUILD_ID when CI gives it, otherwise the checked-out one. */
function buildId() {
  if (process.env.BUILD_ID) return process.env.BUILD_ID.slice(0, 7);
  try {
    return execSync('git rev-parse --short=7 HEAD', { stdio: ['ignore', 'pipe', 'ignore'] })
      .toString()
      .trim();
  } catch {
    return 'unknown';
  }
}

export default defineConfig({
  // An empty SITE_URL, as an unset CI variable arrives, counts as none.
  site: process.env.SITE_URL === '' ? undefined : process.env.SITE_URL,
  base,
  trailingSlash: 'always',
  // The old site's own redirect pages, to the M17 folder. Astro does not put the base in
  // front of a destination, so it is written in.
  redirects: {
    ...Object.fromEntries(MOVED_TO_WIKI.map((page) => [`/${page}`, wikiPage(page)])),
    // The old site's own redirect pages, for the M17 mods, now in the wiki.
    '/md380_mods': wikiPage('m17/md380_mods'),
    '/mduv380_mods': wikiPage('m17/mduv380_mods'),
    // Split pages: what a newcomer needs stayed on the site under a new name.
    '/user_guide': `${base}get_started/`,
    '/dev_status': `${base}supported_radios/`,
    // Pages that belong with something else.
    '/docrepository': 'https://github.com/OpenRTX/OpenRTX-external-docs',
    '/website': `${REPO}#readme`,
    // The hackathon page became a news post.
    '/hackathon': `${base}posts/2025-01-31-hackathon-before-fosdem/`,
  },
  integrations: [
    starlight({
      title: 'OpenRTX',
      description: 'Free and open source firmware for digital amateur radios.',
      logo: { src: './src/assets/openrtx_logo.svg', alt: '' },
      favicon: '/favicon.ico',
      customCss: [
        '@fontsource/ubuntu/latin-400.css',
        '@fontsource/ubuntu/latin-500.css',
        '@fontsource/ubuntu/latin-700.css',
        '@fontsource/ubuntu-mono/latin-400.css',
        '@fontsource/vt323/latin-400.css',
        './src/styles/theme.css',
      ],
      social: [{ icon: 'github', label: 'OpenRTX on GitHub', href: 'https://github.com/OpenRTX/OpenRTX' }],
      editLink: { baseUrl: `${REPO}/edit/master/` },
      // Dark only, as the radio's own screen is: no theme switch, no stored choice.
      components: {
        ThemeSelect: './src/components/Empty.astro',
        ThemeProvider: './src/components/DarkOnly.astro',
        Footer: './src/components/Footer.astro',
        // Only the home page has a hero: its own, with a photo and the radio's screen.
        Hero: './src/components/home/Hero.astro',
      },
      head: [
        {
          // The old site was docsify, whose pages were `/#/page?id=heading`. Those
          // links are all over the firmware's README and the forums; send them on.
          tag: 'script',
          content: `(function(){var h=location.hash;if(h.indexOf('#/')!==0)return;var p=h.slice(2).split('?');var path=p[0].replace(/\\.md$/,'').replace(/^\\/+|\\/+$/g,'').toLowerCase();var id=/(?:^|&)id=([^&]+)/.exec(p[1]||'');location.replace(${JSON.stringify(base)}+(path?path+'/':'')+(id?'#'+id[1]:''));})();`,
        },
      ],
      sidebar: [
        { label: 'Flash your radio', link: FLASHER, attrs: { 'data-testid': 'sidebar-flasher' } },
        {
          label: 'Users',
          items: [
            { slug: 'get_started' },
            { slug: 'supported_radios' },
            { slug: 'accessibility' },
            { slug: 'm17/m17' },
          ],
        },
        { label: 'Radios', collapsed: true, items: [{ autogenerate: { directory: 'hardware' } }] },
        {
          label: 'Developers',
          collapsed: true,
          items: [
            { label: "Developers' guide (wiki)", link: wikiPage('developers_guide') },
            { label: 'Source code', link: 'https://github.com/OpenRTX/OpenRTX' },
            { label: 'OpenRTX-external-docs', link: 'https://github.com/OpenRTX/OpenRTX-external-docs' },
          ],
        },
        {
          label: 'News',
          collapsed: true,
          items: [{ slug: 'posts', label: 'All posts' }, { autogenerate: { directory: 'posts' } }],
        },
        {
          label: 'Project',
          items: [
            { slug: 'about', label: 'About OpenRTX' },
            { slug: 'get_in_touch' },
            { slug: 'contribute' },
            { slug: 'credits' },
          ],
        },
      ],
    }),
  ],
  vite: {
    define: {
      __BUILD_ID__: JSON.stringify(buildId()),
      __FLASHER_URL__: JSON.stringify(FLASHER.replace(/\/?$/, '/')),
      __WIKI_URL__: JSON.stringify(WIKI),
    },
    plugins: [tailwindcss()],
  },
});
