/**
 * Hash to weaving pattern.
 *
 * A tile is a TILE x TILE draft with full square symmetry, so only the cells of one
 * octant are free. They are filled from the centre outwards with 5 bits of the hash each.
 * A mined hash starts with zeros, so its tile has an open centre: the proof of work is
 * visible in the pattern.
 */
export type Tone = 0 | 1 | 2; // 0 empty, 1 weft, 2 warp

export const TILE = 13;
const HALF = (TILE - 1) / 2;
const BITS = 5;

/** Free cells of the octant, nearest ring first. */
const OCTANT: ReadonlyArray<readonly [number, number]> = (() => {
  const cells: [number, number][] = [];
  for (let ring = 0; ring <= HALF; ring++) for (let k = 0; k <= ring; k++) cells.push([ring, k]);
  return cells;
})();

export function weaveDraft(hash: string): Tone[][] {
  if (!/^[0-9a-f]{40,}$/i.test(hash)) throw new Error(`Not a commit or SHA-256 hash: "${hash}"`);
  const bit = (i: number) => (parseInt(hash[i >> 2]!, 16) >> (3 - (i & 3))) & 1;
  const draft: Tone[][] = Array.from({ length: TILE }, () => new Array<Tone>(TILE).fill(0));

  OCTANT.forEach(([a, b], cell) => {
    let v = 0;
    for (let i = 0; i < BITS; i++) v = (v << 1) | bit(cell * BITS + i);
    const tone: Tone = v >= 22 ? 2 : v >= 10 ? 1 : 0;
    for (const [p, q] of [[a, b], [b, a]] as const)
      for (const sx of [-1, 1])
        for (const sy of [-1, 1]) draft[HALF + sy * p]![HALF + sx * q] = tone;
  });
  return draft;
}

export interface WeaveSvg {
  /** The drawing is centred on 0,0 and spans size x size * RATIO. */
  size: number;
  warp: string;
  weft: string;
  outline: string;
}

export const RATIO = 0.65;
const CELL = 10;

export interface Ring {
  warp: string;
  weft: string;
}

const f = (n: number) => +n.toFixed(2);

/** The tile as SVG path data, one entry per ring from the centre out, so it can weave itself. */
export function weaveRings(hash: string): Ring[] {
  const rings: Ring[] = Array.from({ length: HALF + 1 }, () => ({ warp: '', weft: '' }));
  weaveDraft(hash).forEach((row, y) =>
    row.forEach((tone, x) => {
      if (tone === 0) return;
      // Turned 45 degrees and flattened, so the tile reads as a block.
      const cx = (x - y) * CELL;
      const cy = (x + y - 2 * HALF) * CELL * RATIO;
      const w = CELL * (tone === 2 ? 0.88 : 0.62);
      const h = w * RATIO;
      const ring = rings[Math.max(Math.abs(x - HALF), Math.abs(y - HALF))]!;
      ring[tone === 2 ? 'warp' : 'weft'] += `M${f(cx)} ${f(cy - h)}l${f(w)} ${f(h)}l${f(-w)} ${f(h)}l${f(-w)} ${f(-h)}z`;
    }),
  );
  return rings;
}

/** The whole tile as one path per tone. */
export function weaveSvg(hash: string): WeaveSvg {
  const rings = weaveRings(hash);
  const r = TILE * CELL + 4;
  return {
    size: 2 * r,
    warp: rings.map((k) => k.warp).join(''),
    weft: rings.map((k) => k.weft).join(''),
    outline: `M0 ${f(-r * RATIO)}L${r} 0L0 ${f(r * RATIO)}L${-r} 0z`,
  };
}
