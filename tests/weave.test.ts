import { describe, expect, it } from 'vitest';
import { weaveDraft, weaveRings, weaveSvg, TILE } from '../src/lib/weave';
import { commits } from '../src/data/commits';

const hash = commits.groth16.hash;

describe('weaveDraft', () => {
  it('is square and mirrored on both axes', () => {
    const d = weaveDraft(hash);
    expect(d).toHaveLength(TILE);
    for (let y = 0; y < TILE; y++) {
      expect(d[y]).toHaveLength(TILE);
      for (let x = 0; x < TILE; x++) {
        expect(d[y]![x]).toBe(d[y]![TILE - 1 - x]);
        expect(d[y]![x]).toBe(d[TILE - 1 - y]![x]);
      }
    }
  });

  it('is deterministic, and differs for every project commit', () => {
    expect(weaveDraft(hash)).toEqual(weaveDraft(hash));
    const all = Object.values(commits).map((c) => JSON.stringify(weaveDraft(c.hash)));
    expect(new Set(all).size).toBe(all.length);
  });

  it('uses only the three tones and always contains some warp', () => {
    for (const c of Object.values(commits)) {
      const tones = weaveDraft(c.hash).flat();
      expect(tones.every((t) => t === 0 || t === 1 || t === 2)).toBe(true);
      expect(tones).toContain(2);
    }
  });

  it('rejects input that is not a hash', () => {
    expect(() => weaveDraft('hello')).toThrow(/hash/i);
    expect(() => weaveDraft('')).toThrow(/hash/i);
  });
});

describe('weaveSvg', () => {
  it('returns path data for warp and weft', () => {
    const s = weaveSvg(hash);
    expect(s.warp).toMatch(/^M/);
    expect(s.weft).toMatch(/^M/);
    expect(s.size).toBeGreaterThan(0);
  });
});

describe('weaveRings', () => {
  it('splits the tile into rings that together hold every cell once', () => {
    const rings = weaveRings(hash);
    expect(rings).toHaveLength((TILE + 1) / 2);
    const count = (d: string) => (d.match(/M/g) ?? []).length;
    const tones = weaveDraft(hash).flat();
    expect(rings.reduce((n, r) => n + count(r.warp), 0)).toBe(tones.filter((t) => t === 2).length);
    expect(rings.reduce((n, r) => n + count(r.weft), 0)).toBe(tones.filter((t) => t === 1).length);
    expect(count(rings[0]!.warp + rings[0]!.weft)).toBeLessThanOrEqual(1);
  });
});
