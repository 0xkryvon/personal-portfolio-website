import { describe, expect, it } from 'vitest';
import { buildNetwork, gossip, nearest } from '../src/lib/network';

const opts = { count: 60, width: 1440, height: 900, seed: 'ade1e52bddb29fae' };

describe('buildNetwork', () => {
  const net = buildNetwork(opts);
  it('places every peer inside the frame', () => {
    expect(net.nodes).toHaveLength(60);
    for (const n of net.nodes) {
      expect(n.x).toBeGreaterThanOrEqual(0);
      expect(n.x).toBeLessThanOrEqual(1440);
      expect(n.y).toBeGreaterThanOrEqual(0);
      expect(n.y).toBeLessThanOrEqual(900);
    }
  });
  it('is one connected network without duplicate or self links', () => {
    const seen = new Set<string>();
    for (const [a, b] of net.links) {
      expect(a).not.toBe(b);
      const k = a < b ? `${a}-${b}` : `${b}-${a}`;
      expect(seen.has(k)).toBe(false);
      seen.add(k);
    }
    expect(gossip(net, 0).arrival.every(Number.isFinite)).toBe(true);
  });
  it('is the same for the same seed and different for another', () => {
    expect(buildNetwork(opts)).toEqual(net);
    expect(buildNetwork({ ...opts, seed: 'c6c7a164fda329c5' })).not.toEqual(net);
  });
  it('stays connected for small and large networks', () => {
    for (const count of [2, 8, 28, 120]) {
      const n = buildNetwork({ ...opts, count });
      expect(gossip(n, 0).arrival.every(Number.isFinite)).toBe(true);
    }
  });
});

describe('gossip', () => {
  const net = buildNetwork(opts);
  it('reaches the origin first and every hop after its parent', () => {
    const g = gossip(net, 5);
    expect(g.arrival[5]).toBe(0);
    for (const h of g.hops) {
      expect(g.arrival[h.to]!).toBeGreaterThan(g.arrival[h.from]!);
    }
    expect(g.hops).toHaveLength(net.nodes.length - 1);
  });
});

describe('nearest', () => {
  it('returns the closest peers in order', () => {
    const net = buildNetwork(opts);
    const r = nearest(net.nodes, 700, 400, 4);
    expect(r).toHaveLength(4);
    const d = r.map((i) => Math.hypot(net.nodes[i]!.x - 700, net.nodes[i]!.y - 400));
    expect([...d].sort((a, b) => a - b)).toEqual(d);
    const min = Math.min(...net.nodes.map((n) => Math.hypot(n.x - 700, n.y - 400)));
    expect(d[0]).toBe(min);
  });
});
