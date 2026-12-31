import { createHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { sha256, Miner, GENESIS, mineChain } from '../src/lib/mine';

const ref = (s: string) => createHash('sha256').update(s).digest('hex');

describe('sha256', () => {
  it('matches node:crypto around every padding boundary', () => {
    for (const n of [0, 1, 3, 54, 55, 56, 57, 63, 64, 65, 119, 120, 128, 300]) {
      const s = 'a'.repeat(n);
      expect(sha256(s)).toBe(ref(s));
    }
  });
  it('handles non-ASCII text as UTF-8', () => {
    expect(sha256('École ⵣ')).toBe(ref('École ⵣ'));
  });
});

describe('Miner', () => {
  it('finds a nonce whose hash really meets the difficulty', () => {
    const m = new Miner(GENESIS);
    while (!m.done) m.step(500);
    expect(m.hash.startsWith('0'.repeat(GENESIS.difficulty))).toBe(true);
    expect(m.hash).toBe(ref(`${GENESIS.prev}|${GENESIS.data}|${m.nonce}`));
  });
  it('gives the same result whatever the step size, and stops once found', () => {
    const a = new Miner(GENESIS);
    const b = new Miner(GENESIS);
    while (!a.done) a.step(7);
    while (!b.done) b.step(4096);
    expect(a.nonce).toBe(b.nonce);
    const n = a.nonce;
    a.step(50);
    expect(a.nonce).toBe(n);
  });
  it('needs enough work to be worth showing, but not too much for a phone', () => {
    const m = new Miner(GENESIS);
    while (!m.done) m.step(500);
    expect(m.nonce).toBeGreaterThan(4_000);
    expect(m.nonce).toBeLessThan(40_000);
  });
});

describe('mineChain', () => {
  it('starts with the intro block and chains the last block onto it', () => {
    const [first, last] = mineChain();
    expect(first!.hash).toBe(ref(`${GENESIS.prev}|${GENESIS.data}|${first!.nonce}`));
    expect(last!.prev).toBe(first!.hash);
    expect(last!.hash).toBe(ref(`${last!.prev}|${last!.data}|${last!.nonce}`));
    expect(last!.hash.startsWith('0000')).toBe(true);
  });
});
