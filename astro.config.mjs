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
    '/md380_mods': `${base}m17/md380_mods/`,
    '/mduv380_mods': `${base}m17/mduv380_mods/`,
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
            { slug: 'user_guide' },
            { slug: 'dev_status' },
            { slug: 'accessibility' },
            { label: 'M17', collapsed: true, items: [{ autogenerate: { directory: 'm17' } }] },
          ],
        },
        { label: 'Radios', collapsed: true, items: [{ autogenerate: { directory: 'hardware' } }] },
        {
          label: 'Developers',
          collapsed: true,
          items: [
            // The developers' guide, then its pages in its own order, then the references.
            { slug: 'developers_guide' },
            { slug: 'compiling' },
            { slug: 'tests' },
            { slug: 'linux' },
            { slug: 'software' },
            { slug: 'nvm' },
            { slug: 'software_modes' },
            { slug: 'coding_style' },
            { slug: 'peripheral_table' },
            { slug: 'rtxlink' },
            { slug: 'website' },
            { slug: 'binary_cps_format' },
            { slug: 'at1846_registers' },
            { slug: 'docrepository' },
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
    },
    plugins: [tailwindcss()],
  },
});
