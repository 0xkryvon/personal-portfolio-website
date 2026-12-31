/** A small synchronous SHA-256, so the preloader can mine a real block frame by frame. */
const K = new Uint32Array(64);
const H0 = new Uint32Array(8);
(() => {
  const frac = (x: number) => ((x - Math.floor(x)) * 2 ** 32) >>> 0;
  for (let n = 2, i = 0; i < 64; n++) {
    let prime = true;
    for (let d = 2; d * d <= n; d++) if (n % d === 0) { prime = false; break; }
    if (!prime) continue;
    if (i < 8) H0[i] = frac(Math.sqrt(n));
    K[i++] = frac(Math.cbrt(n));
  }
})();

const W = new Uint32Array(64);
const encoder = new TextEncoder();
const rotr = (x: number, n: number) => (x >>> n) | (x << (32 - n));

export function sha256(text: string): string {
  const bytes = encoder.encode(text);
  const padded = new Uint8Array((((bytes.length + 8) >> 6) + 1) << 6);
  padded.set(bytes);
  padded[bytes.length] = 0x80;
  const view = new DataView(padded.buffer);
  view.setUint32(padded.length - 8, Math.floor((bytes.length * 8) / 2 ** 32));
  view.setUint32(padded.length - 4, (bytes.length * 8) >>> 0);

  const h = H0.slice();
  for (let off = 0; off < padded.length; off += 64) {
    for (let i = 0; i < 16; i++) W[i] = view.getUint32(off + i * 4);
    for (let i = 16; i < 64; i++) {
      const a = W[i - 15]!;
      const b = W[i - 2]!;
      const s0 = rotr(a, 7) ^ rotr(a, 18) ^ (a >>> 3);
      const s1 = rotr(b, 17) ^ rotr(b, 19) ^ (b >>> 10);
      W[i] = W[i - 16]! + s0 + W[i - 7]! + s1;
    }
    let [a, b, c, d, e, f, g, x] = h as unknown as [number, number, number, number, number, number, number, number];
    for (let i = 0; i < 64; i++) {
      const s1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
      const t1 = (x + s1 + ((e & f) ^ (~e & g)) + K[i]! + W[i]!) | 0;
      const s0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
      const t2 = (s0 + ((a & b) ^ (a & c) ^ (b & c))) | 0;
      x = g; g = f; f = e; e = (d + t1) | 0;
      d = c; c = b; b = a; a = (t1 + t2) | 0;
    }
    h[0]! += a; h[1]! += b; h[2]! += c; h[3]! += d;
    h[4]! += e; h[5]! += f; h[6]! += g; h[7]! += x;
  }
  let hex = '';
  for (const word of h) hex += word.toString(16).padStart(8, '0');
  return hex;
}

export interface BlockTemplate {
  prev: string;
  data: string;
  /** Leading zero hex digits the hash needs. */
  difficulty: number;
}

/** Built on the latest groth16-implementation commit. */
export const GENESIS: BlockTemplate = {
  prev: 'ade1e52bddb29fae36afdc277c30c48e06c36df0',
  data: 'Lyes Boudjabout, 0xkryvon',
  difficulty: 4,
};

export class Miner {
  nonce = -1;
  hash = '';
  done = false;
  private readonly prefix: string;
  private readonly target: string;

  constructor(block: BlockTemplate) {
    this.prefix = `${block.prev}|${block.data}|`;
    this.target = '0'.repeat(block.difficulty);
  }

  /** Try up to `attempts` more nonces. */
  step(attempts: number): void {
    for (let i = 0; i < attempts && !this.done; i++) {
      this.nonce++;
      this.hash = sha256(this.prefix + this.nonce);
      this.done = this.hash.startsWith(this.target);
    }
  }
}

export interface MinedBlock extends BlockTemplate {
  nonce: number;
  hash: string;
}

let mined: MinedBlock[] | undefined;

/** The intro's block and the footer's, mined once at build time. The second extends the first. */
export function mineChain(): MinedBlock[] {
  if (mined) return mined;
  mined = [];
  let prev = GENESIS.prev;
  for (const data of [GENESIS.data, 'Write to me']) {
    const template = { prev, data, difficulty: GENESIS.difficulty };
    const m = new Miner(template);
    while (!m.done) m.step(1000);
    mined.push({ ...template, nonce: m.nonce, hash: m.hash });
    prev = m.hash;
  }
  return mined;
}
