/**
 * The demo circuit of groth16-implementation (src/main.rs), in plain numbers instead of
 * field elements, so the case study can draw the real matrices and polynomials.
 */
export const WIRES = ['1', 'x', 'y', 'z', 'x²', 'y²', 'x⁴', '5x²y²'] as const;
export const WITNESS: readonly number[] = [1, 2, 3, 196, 4, 9, 16, 180];

type Row = Record<number, number>;
const dense = (rows: Row[]) => rows.map((r) => WIRES.map((_, i) => r[i] ?? 0));

export const A = dense([{ 1: 1 }, { 2: 1 }, { 4: 1 }, { 4: 5 }, { 6: 1, 7: 1 }]);
export const B = dense([{ 1: 1 }, { 2: 1 }, { 4: 1 }, { 5: 1 }, { 0: 1 }]);
export const C = dense([{ 4: 1 }, { 5: 1 }, { 6: 1 }, { 7: 1 }, { 3: 1 }]);

export const CONSTRAINTS = [
  { rule: 'x · x = x²', values: '2 · 2 = 4' },
  { rule: 'y · y = y²', values: '3 · 3 = 9' },
  { rule: 'x² · x² = x⁴', values: '4 · 4 = 16' },
  { rule: '5x² · y² = 5x²y²', values: '20 · 9 = 180' },
  { rule: '(x⁴ + 5x²y²) · 1 = z', values: '196 · 1 = 196' },
];

/** Matrix times witness: one value per constraint. */
export const product = (m: number[][], w: readonly number[] = WITNESS) =>
  m.map((row) => row.reduce((sum, v, i) => sum + v * w[i]!, 0));

/** The polynomial through (1, v1), (2, v2), and so on, by Lagrange. */
export function interpolate(values: number[]): (t: number) => number {
  return (t) =>
    values.reduce((sum, v, k) => {
      if (v === 0) return sum;
      let basis = v;
      for (let j = 0; j < values.length; j++) if (j !== k) basis *= (t - j - 1) / (k - j);
      return sum + basis;
    }, 0);
}

/** A(t)·B(t) − C(t) for a witness. */
export function numerator(w: readonly number[] = WITNESS): (t: number) => number {
  const [a, b, c] = [A, B, C].map((m) => interpolate(product(m, w)));
  return (t) => a!(t) * b!(t) - c!(t);
}

/** Divisible by (t−1)…(t−5) exactly when it vanishes at every constraint. */
export const quotientIsExact = (w: readonly number[]) => {
  const p = numerator(w);
  return A.every((_, i) => Math.abs(p(i + 1)) < 1e-6);
};
