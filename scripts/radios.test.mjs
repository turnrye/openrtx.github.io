import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { checkList, findList, FIXTURE, isSvg } from './radios.mjs';

const fixture = JSON.parse(readFileSync(FIXTURE, 'utf8'));
const unreachable = async () => {
  throw new Error('HTTP 404');
};

describe('findList', () => {
  it('takes the flasher’s list when it answers, and keeps a copy', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'radios-'));
    const cached = join(dir, 'radios.json');
    const fresh = { ...fixture, generated: '2026-12-01T00:00:00Z' };
    const found = await findList({ url: 'x', cached, fetchText: async () => JSON.stringify(fresh) });
    expect(found.source).toBe('flasher');
    expect(found.list.generated).toBe('2026-12-01T00:00:00Z');
    expect(JSON.parse(readFileSync(cached, 'utf8')).generated).toBe('2026-12-01T00:00:00Z');
  });

  it('uses the last copy when the flasher does not answer', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'radios-'));
    const cached = join(dir, 'radios.json');
    writeFileSync(cached, JSON.stringify({ ...fixture, generated: 'cached' }));
    const found = await findList({ url: 'x', cached, fetchText: unreachable });
    expect(found).toMatchObject({ source: 'cache', list: { generated: 'cached' } });
  });

  it('falls back to the fixture with neither, and to it rather than a broken answer', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'radios-'));
    const cached = join(dir, 'radios.json');
    expect((await findList({ url: 'x', cached, fetchText: unreachable })).source).toBe('fixture');
    const broken = await findList({ url: 'x', cached, fetchText: async () => '{"version":2}' });
    expect(broken.source).toBe('fixture');
    expect(broken.list.radios).toHaveLength(13);
  });

  it('reads a local file first', async () => {
    const found = await findList({
      local: FIXTURE,
      url: 'x',
      cached: '/nonexistent',
      fetchText: unreachable,
    });
    expect(found.source).toBe('local');
  });
});

describe('checkList', () => {
  it('accepts the fixture, which is the flasher’s contract', () => {
    expect(
      checkList(fixture)
        .radios.filter((r) => r.inRelease)
        .map((r) => r.id),
    ).toEqual(['md3x0', 'mduv3x0', 'dm1701', 'gd77', 'dm1801', 'cs7000', 'cs7000p', 'mod17']);
  });

  it('refuses drawings outside the flasher and radios without an M17 need', () => {
    const radio = fixture.radios[0];
    expect(() => checkList({ ...fixture, radios: [{ ...radio, art: '../x.svg' }] })).toThrow(/drawing/);
    expect(() => checkList({ ...fixture, radios: [{ ...radio, art: 'https://elsewhere/x.svg' }] })).toThrow(
      /drawing/,
    );
    expect(() => checkList({ ...fixture, radios: [{ ...radio, m17: {} }] })).toThrow(/M17/);
  });
});

describe('isSvg', () => {
  it('tells an SVG drawing from anything else', () => {
    expect(isSvg(new TextEncoder().encode('<?xml version="1.0"?>\n<svg xmlns="x"></svg>'))).toBe(true);
    expect(isSvg(new TextEncoder().encode('<svg></svg>'))).toBe(true);
    expect(isSvg(new TextEncoder().encode('<!doctype html><html>'))).toBe(false);
  });
});
