# openrtx.org

The website of [OpenRTX](https://github.com/OpenRTX/OpenRTX), free and open source
firmware for digital ham radios. The pages are in
[`src/content/docs/`](src/content/docs/): the about page that used to be this README is
[`about.md`](src/content/docs/about.md).

To change a page, see [CONTRIBUTING.md](CONTRIBUTING.md), or the site's own
[Help improve this site](https://openrtx.org/contribute/) page.

## Building the site

The site is built with [Astro](https://astro.build) and
[Starlight](https://starlight.astro.build). It needs Node.js 22.12 or newer.

```sh
npm install
npm run data      # the flasher's radios and the contributors, for the home page
npm run dev       # a live preview at http://localhost:4321/
npm run build     # the site, in dist/
```

`npm run data` fetches two things the home page shows; neither is needed to build, and
when they cannot be fetched the last copies (in `~/.cache/openrtx-website`) are used:

- the flasher's `radios.json`, from `FLASHER_URL` (default
  `https://turnrye.github.io/openrtx-web-flasher/`), with each radio's drawing. Without
  the flasher and without a copy, `tests/fixtures/radios.json` stands in. Set
  `ORTX_RADIOS_JSON=<file>` to use a local file instead.
- the firmware's contributors and their pictures, from GitHub.

### Checks

```sh
npm run check                         # formatting and unit tests
SITE_BASE=/sub/path/ npm run build    # a build for a sub-path, as the browser tests expect
npx playwright install chromium
SITE_BASE=/sub/path/ npm run e2e      # the browser tests
```

### Publishing

`.github/workflows/site.yml` builds and tests every pull request, and on `master`
publishes the site to GitHub Pages. `SITE_BASE`, the path the site is served under, comes
from Pages: `/` on openrtx.org, `/<repository>/` on a fork. The Pages source in the
repository's settings must be "GitHub Actions".
