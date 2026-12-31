/** The hero's peer-to-peer network: layout, links and gossip timing. No rendering here. */
export interface Peer {
  x: number;
  y: number;
  /** 0..1, used for size and drift so peers do not move in step. */
  phase: number;
}
export interface Network {
  nodes: Peer[];
  links: [number, number][];
}
export interface Hop {
  from: number;
  to: number;
}
export interface Gossip {
  /** Distance travelled before each peer hears the message; 0 at the origin. */
  arrival: number[];
  hops: Hop[];
}

function seeded(seed: string): () => number {
  let s = 2166136261;
  for (const ch of seed) s = Math.imul(s ^ ch.charCodeAt(0), 16777619);
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32;
  };
}

const dist = (a: Peer, b: Peer) => Math.hypot(a.x - b.x, a.y - b.y);

export function buildNetwork(o: { count: number; width: number; height: number; seed: string }): Network {
  const rnd = seeded(o.seed);
  const cols = Math.max(1, Math.round(Math.sqrt((o.count * o.width) / o.height)));
  const rows = Math.ceil(o.count / cols);
  const cells = Array.from({ length: cols * rows }, (_, i) => i);
  for (let i = cells.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [cells[i], cells[j]] = [cells[j]!, cells[i]!];
  }
  const nodes = cells.slice(0, o.count).map((c) => ({
    x: (((c % cols) + 0.1 + rnd() * 0.8) / cols) * o.width,
    y: ((Math.floor(c / cols) + 0.1 + rnd() * 0.8) / rows) * o.height,
    phase: rnd(),
  }));

  const keys = new Set<string>();
  const links: [number, number][] = [];
  const link = (a: number, b: number) => {
    const k = a < b ? `${a}-${b}` : `${b}-${a}`;
    if (a === b || keys.has(k)) return;
    keys.add(k);
    links.push(a < b ? [a, b] : [b, a]);
  };
  // A minimum spanning tree guarantees one network; two nearest peers each add the mesh.
  const inTree = new Set([0]);
  while (inTree.size < nodes.length) {
    let best: [number, number] = [0, 0];
    let bestD = Infinity;
    for (const a of inTree)
      nodes.forEach((n, b) => {
        if (inTree.has(b)) return;
        const d = dist(nodes[a]!, n);
        if (d < bestD) { bestD = d; best = [a, b]; }
      });
    inTree.add(best[1]);
    link(...best);
  }
  nodes.forEach((n, i) => nearest(nodes, n.x, n.y, 3).forEach((j) => link(i, j)));
  return { nodes, links };
}

export function nearest(nodes: readonly Peer[], x: number, y: number, count: number): number[] {
  return nodes
    .map((n, i) => ({ i, d: (n.x - x) ** 2 + (n.y - y) ** 2 }))
    .sort((a, b) => a.d - b.d)
    .slice(0, count)
    .map((e) => e.i);
}

/** Shortest-path spread of one message from `origin`. */
export function gossip(net: Network, origin: number): Gossip {
  const n = net.nodes.length;
  const peers: number[][] = Array.from({ length: n }, () => []);
  for (const [a, b] of net.links) { peers[a]!.push(b); peers[b]!.push(a); }
  const arrival = new Array<number>(n).fill(Infinity);
  const parent = new Array<number>(n).fill(-1);
  const settled = new Array<boolean>(n).fill(false);
  arrival[origin] = 0;
  const hops: Hop[] = [];
  for (;;) {
    let u = -1;
    for (let i = 0; i < n; i++)
      if (!settled[i] && arrival[i]! < Infinity && (u < 0 || arrival[i]! < arrival[u]!)) u = i;
    if (u < 0) break;
    settled[u] = true;
    if (parent[u]! >= 0) hops.push({ from: parent[u]!, to: u });
    for (const v of peers[u]!) {
      const d = arrival[u]! + dist(net.nodes[u]!, net.nodes[v]!);
      if (d < arrival[v]!) { arrival[v] = d; parent[v] = u; }
    }
  }
  return { arrival, hops };
}
