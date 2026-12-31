import { createHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { link } from '../src/lib/chain';

describe('link', () => {
  const chain = link(['a', 'b', 'c']);
  it('hashes each block over its content and the previous hash', () => {
    let prev = '0'.repeat(64);
    chain.forEach((b, i) => {
      expect(b.prev).toBe(prev);
      expect(b.hash).toBe(createHash('sha256').update(`${prev}|${['a', 'b', 'c'][i]}`).digest('hex'));
      prev = b.hash;
    });
  });
  it('changes every later hash when an early block changes', () => {
    const other = link(['x', 'b', 'c']);
    other.forEach((b, i) => expect(b.hash).not.toBe(chain[i]!.hash));
  });
});
