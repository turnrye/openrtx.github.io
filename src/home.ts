/**
 * What the home page shows that comes from elsewhere, read once at build time: the
 * flasher's list of radios and the newest release (scripts/radios.mjs), the
 * contributors (scripts/community.mjs), the photos in _media, and the news posts.
 * Anything missing comes back empty and the home page leaves that part out.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { ImageMetadata } from 'astro';
import { getCollection } from 'astro:content';

/** The site's top, with a slash at the end. */
export const top = import.meta.env.BASE_URL.replace(/\/?$/, '/');

/** Where people can suggest a change or send a photo without editing a file. */
export const SUGGEST_URL = 'https://github.com/OpenRTX/openrtx.github.io/issues/new';

/** Reads a JSON file under public/, or null when the build did not make it. */
function publicJson<T>(path: string): T | null {
  try {
    return JSON.parse(readFileSync(join(process.cwd(), 'public', path), 'utf8')) as T;
  } catch {
    return null;
  }
}

/** What a radio needs for M17, as the website's M17 and development status pages say. */
export type M17Need = 'built-in' | 'mod' | 'none' | 'not-yet' | 'unknown';

/** One radio as the flasher lists it in its radios.json. */
export interface FlasherRadio {
  id: string;
  name: string;
  aka?: string;
  maker: string;
  alsoSoldBy?: string[];
  /** Whether the newest release has firmware for it. */
  inRelease: boolean;
  m17: { need: M17Need; note?: string; guide?: string };
  /** Its drawing and its place in the flasher, both relative to the flasher's address. */
  art: string;
  flash: string;
  /** Its drawing as this site serves it (scripts/radios.mjs), or null without one. */
  picture?: string | null;
}

/** The flasher's radios.json, as scripts/radios.mjs saved it. */
interface FlasherList {
  version: number;
  flasher: string;
  release: { id: string; date: string; url: string } | null;
  radios: FlasherRadio[];
}

const list = publicJson<FlasherList>('flasher/radios.json');

/** The flasher's address, with a slash at the end. */
export const flasher = (list?.flasher ?? __FLASHER_URL__).replace(/\/?$/, '/');

/** Every radio the flasher knows; empty when the build had no list. */
export const radios: FlasherRadio[] = list?.radios ?? [];

/** The newest OpenRTX release, or null when the build had no list. */
export const latestRelease = list?.release ?? null;

/** Where a radio is chosen in the flasher. */
export function flashUrl(radio: FlasherRadio): string {
  return new URL(radio.flash, flasher).href;
}

/** What a radio needs for M17, in a few words, and whether that is good news for someone choosing. */
export function m17Label(radio: Pick<FlasherRadio, 'm17'>): { text: string; tone: 'good' | 'mod' | 'none' } {
  const { need, note } = radio.m17;
  const text = {
    'built-in': 'M17 built in',
    mod: 'M17 after a hardware mod',
    none: 'No M17: the hardware cannot',
    'not-yet': 'M17 not working yet',
    unknown: 'M17 not known yet',
  }[need];
  const tone = need === 'built-in' ? 'good' : need === 'mod' ? 'mod' : 'none';
  return { text: note ? `${text} (${note})` : text, tone };
}

/** One person from GitHub's contributor list (scripts/community.mjs). */
export interface Contributor {
  login: string;
  url: string;
  /** Path of their picture under the site's top, or null when it could not be fetched. */
  picture: string | null;
  contributions: number;
}

/** Stars, start date and contributors of the firmware repository, or null without them. */
export const community = publicJson<{ stars: number; created?: string; contributors: Contributor[] }>(
  'community/community.json',
);

/** A date as the site writes it: 4 Oct 2026. */
export function shortDate(iso: string): string {
  return new Date(iso).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

// The website's photos, imported so Astro can make them the size the page shows.
const media = import.meta.glob<{ default: ImageMetadata }>(
  './content/docs/_media/*.{jpg,jpeg,JPEG,JPG,png}',
  {
    eager: true,
  },
);

/** A photo from the _media folder by file name, or undefined when it is not there. */
export function photo(name: string): ImageMetadata | undefined {
  return media[`./content/docs/_media/${name}`]?.default;
}

/** One news post: its address under the site's top, title and date. */
export interface Post {
  href: string;
  title: string;
  date: Date;
}

/**
 * The news posts, newest first. Their dates are in their file names: either at the start
 * (2025-10-05-announcing…) or at the end (…-20261019).
 */
export async function posts(): Promise<Post[]> {
  const entries = await getCollection('docs', (e) => e.id.startsWith('posts/'));
  return entries
    .map((e) => {
      const name = e.id.slice('posts/'.length);
      const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(name) ?? /(\d{4})(\d{2})(\d{2})$/.exec(name);
      return m
        ? { href: `${top}${e.id}/`, title: e.data.title, date: new Date(`${m[1]}-${m[2]}-${m[3]}T00:00:00Z`) }
        : null;
    })
    .filter((p): p is Post => p !== null)
    .sort((a, b) => b.date.getTime() - a.date.getTime());
}

/**
 * Where reference material for contributors lives: the wiki, once it is set up. Until
 * then this is a placeholder that points at the page's current place on this site, so
 * the links work today and move to the wiki by changing this one function.
 *
 * @param page the page's address under the site's top, such as 'compiling'.
 */
export function wiki(page: string): string {
  return `${top}${page.replace(/^\/+|\/+$/g, '')}/`;
}
