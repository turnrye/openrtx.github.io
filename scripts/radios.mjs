#!/usr/bin/env node
/**
 * Fetches the flasher's list of radios for the home page, at build time:
 *
 *   public/flasher/radios.json      the flasher's radios.json, each radio with the path of
 *                                   its drawing as this site serves it (`picture`)
 *   public/flasher/art/<id>.svg     the drawings, served from this site
 *
 * Where the list comes from, first match wins:
 *   1. ORTX_RADIOS_JSON=<path>, a local file (tests, offline builds);
 *   2. <FLASHER_URL>radios.json, default https://turnrye.github.io/openrtx-web-flasher/;
 *   3. the last list fetched, kept in the cache (scripts/cache.mjs);
 *   4. tests/fixtures/radios.json, so a first build without the flasher still has cards.
 * It never fails the build.
 *
 *   node scripts/radios.mjs [--out public]
 */
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { cacheDir, download } from './cache.mjs';

/** The list the repository carries, from the flasher's catalogue: the last resort. */
export const FIXTURE = fileURLToPath(new URL('../tests/fixtures/radios.json', import.meta.url));

/** The flasher's address when FLASHER_URL does not say. */
export const DEFAULT_FLASHER = 'https://turnrye.github.io/openrtx-web-flasher/';

const NEEDS = new Set(['built-in', 'mod', 'none', 'not-yet', 'unknown']);

/**
 * Checks a radios.json against the flasher's contract (version 1) and returns it; throws
 * on anything the home page could not use, so a broken file falls back like a missing one.
 * @param {unknown} data
 * @returns {{version: number, flasher: string, release: object | null, radios: object[]}}
 */
export function checkList(data) {
  const fail = (why) => {
    throw new Error(`radios.json: ${why}`);
  };
  if (!data || typeof data !== 'object') fail('not an object');
  if (data.version !== 1) fail(`version ${String(data.version)}, not 1`);
  if (typeof data.flasher !== 'string' || !/^https?:\/\//.test(data.flasher)) fail('no flasher address');
  if (
    data.release !== null &&
    (typeof data.release?.id !== 'string' || typeof data.release?.date !== 'string')
  )
    fail('a release without an id and a date');
  if (!Array.isArray(data.radios) || data.radios.length === 0) fail('no radios');
  for (const radio of data.radios) {
    if (typeof radio?.id !== 'string' || !/^[a-z0-9]+$/.test(radio.id)) fail(`a radio with id ${radio?.id}`);
    if (typeof radio.name !== 'string') fail(`${radio.id} has no name`);
    if (typeof radio.inRelease !== 'boolean') fail(`${radio.id} does not say whether it is in the release`);
    if (!NEEDS.has(radio.m17?.need)) fail(`${radio.id} has no M17 need`);
    if (typeof radio.art !== 'string' || radio.art.includes('..') || /^[a-z]+:/i.test(radio.art))
      fail(`${radio.id} has no drawing path`);
    if (typeof radio.flash !== 'string') fail(`${radio.id} has no place in the flasher`);
  }
  return data;
}

/**
 * Finds the list: a local file, the flasher, the cache, then the fixture.
 * @param {{local?: string, url: string, cached: string, fetchText: (url: string) => Promise<string>}} from
 * @returns {Promise<{list: ReturnType<typeof checkList>, source: 'local' | 'flasher' | 'cache' | 'fixture'}>}
 */
export async function findList({ local, url, cached, fetchText }) {
  if (local) return { list: checkList(JSON.parse(readFileSync(local, 'utf8'))), source: 'local' };
  try {
    const list = checkList(JSON.parse(await fetchText(url)));
    writeFileSync(`${cached}.part`, JSON.stringify(list, null, 2) + '\n');
    renameSync(`${cached}.part`, cached);
    return { list, source: 'flasher' };
  } catch (error) {
    console.warn(`radios: ${url} did not give a list (${String(error.message).split('\n')[0]})`);
  }
  if (existsSync(cached)) {
    try {
      return { list: checkList(JSON.parse(readFileSync(cached, 'utf8'))), source: 'cache' };
    } catch {
      // A damaged copy is no better than none.
    }
  }
  return { list: checkList(JSON.parse(readFileSync(FIXTURE, 'utf8'))), source: 'fixture' };
}

/** True when `bytes` look like an SVG drawing, so nothing else is served as one. */
export function isSvg(bytes) {
  const head = new TextDecoder().decode(bytes.slice(0, 512)).trimStart();
  return head.startsWith('<svg') || (head.startsWith('<?xml') && head.includes('<svg'));
}

/** Fetches the list and the drawings, and writes them under `--out`. */
async function main() {
  const args = process.argv.slice(2);
  const outArg = args.indexOf('--out');
  const out = join(outArg >= 0 ? args[outArg + 1] : 'public', 'flasher');
  const flasherUrl = (process.env.FLASHER_URL || DEFAULT_FLASHER).replace(/\/?$/, '/');
  const cache = join(cacheDir(), 'flasher');
  mkdirSync(join(cache, 'art'), { recursive: true });
  const headers = { 'User-Agent': 'openrtx-website' };
  const { list, source } = await findList({
    local: process.env.ORTX_RADIOS_JSON || undefined,
    url: `${flasherUrl}radios.json`,
    cached: join(cache, 'radios.json'),
    fetchText: async (url) => new TextDecoder().decode(await download(url, headers)),
  });

  rmSync(out, { recursive: true, force: true });
  mkdirSync(join(out, 'art'), { recursive: true });
  const base = list.flasher.replace(/\/?$/, '/');
  let drawn = 0;
  const radios = [];
  for (const radio of list.radios) {
    const address = new URL(radio.art, base).href;
    const kept = join(cache, 'art', createHash('sha256').update(address).digest('hex').slice(0, 24));
    let bytes = null;
    try {
      bytes = await download(address, headers);
      writeFileSync(kept, bytes);
    } catch {
      // Drawings change rarely: the last copy will do.
    }
    if (!bytes && existsSync(kept)) bytes = readFileSync(kept);
    const picture = bytes && isSvg(bytes) ? `flasher/art/${radio.id}.svg` : null;
    if (picture) {
      writeFileSync(join(out, 'art', `${radio.id}.svg`), bytes);
      drawn++;
    }
    radios.push({ ...radio, picture });
  }
  writeFileSync(join(out, 'radios.json'), JSON.stringify({ ...list, radios }, null, 2) + '\n');
  console.log(`radios: ${radios.length} radios from the ${source} list, ${drawn} with drawings`);
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  main().catch((error) => {
    // Never the reason a build fails: the home page does without its radio cards.
    console.warn(`radios: ${String(error?.message ?? error)}`);
  });
}
