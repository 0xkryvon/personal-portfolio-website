import { describe, expect, it } from 'vitest';
import { A, B, C, WIRES, WITNESS, interpolate, product, quotientIsExact } from '../src/lib/groth16-demo';

describe('the demo circuit x^4 + 5x^2y^2 = z', () => {
  it('has the shape of the repo: 5 constraints over 8 wires', () => {
    for (const m of [A, B, C]) {
      expect(m).toHaveLength(5);
      for (const row of m) expect(row).toHaveLength(8);
    }
    expect(WIRES).toHaveLength(8);
    expect(WITNESS[3]).toBe(2 ** 4 + 5 * 2 ** 2 * 3 ** 2);
  });
  it('is satisfied by the witness, row by row', () => {
    const a = product(A);
    const b = product(B);
    const c = product(C);
    a.forEach((v, i) => expect(v * b[i]!).toBe(c[i]));
  });
});

describe('interpolate', () => {
  it('goes through every point and is constant for constant values', () => {
    const f = interpolate([0, 0, 1, 5, 0]);
    [0, 0, 1, 5, 0].forEach((v, i) => expect(f(i + 1)).toBeCloseTo(v, 9));
    expect(interpolate([4, 4, 4])(2.37)).toBeCloseTo(4, 9);
  });
});

describe('quotient', () => {
  it('divides exactly for the honest witness only', () => {
    expect(quotientIsExact(WITNESS)).toBe(true);
    const wrong = [...WITNESS];
    wrong[3] = 197;
    expect(quotientIsExact(wrong)).toBe(false);
  });
});
