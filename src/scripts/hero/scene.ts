import {
  BufferAttribute,
  BufferGeometry,
  Camera,
  Color,
  CustomBlending,
  DataTexture,
  DynamicDrawUsage,
  HalfFloatType,
  LinearFilter,
  LineSegments,
  Mesh,
  NearestFilter,
  NoBlending,
  OneFactor,
  OneMinusSrcAlphaFactor,
  Points,
  RedFormat,
  Scene,
  ShaderMaterial,
  Texture,
  Vector2,
  Vector3,
  Vector4,
  WebGLRenderer,
  WebGLRenderTarget,
  type IUniform,
  type ShaderMaterialParameters,
} from 'three';
import { buildNetwork, gossip, nearest, type Gossip, type Network } from '../../lib/network';
import { TILE, weaveDraft } from '../../lib/weave';
import * as glsl from './shaders';

export interface HeroScene {
  start(): void;
  stop(): void;
}

interface Options {
  root: HTMLElement;
  canvas: HTMLCanvasElement;
  portrait: HTMLImageElement;
  onLost: () => void;
}

interface Wave extends Gossip {
  born: number;
  strength: number;
}

const GOSSIP_SPEED = 850; // px per second
const MAX_PULSES = 160;
const CURSOR_LINKS = 4;
const CURSOR_REACH = 260;

const rgb = (hex: string) => {
  // Raw sRGB values: the shaders write straight to the screen.
  const n = parseInt(hex.slice(1), 16);
  return new Vector3((n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255);
};
const COLORS = {
  uInk: { value: rgb('#0b0e16') },
  uThread: { value: rgb('#2b3247') },
  uMist: { value: rgb('#aab2c8') },
  uCoral: { value: rgb('#ff5436') },
  uNode: { value: rgb('#66729a') },
};

const premultiplied: ShaderMaterialParameters = {
  transparent: true,
  depthTest: false,
  depthWrite: false,
  blending: CustomBlending,
  blendSrc: OneFactor,
  blendDst: OneMinusSrcAlphaFactor,
};

const fullQuad = () => {
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, -1, 1, 0, 1, 1, 0]), 3));
  g.setIndex([0, 1, 2, 2, 1, 3]);
  return g;
};

export async function createHeroScene({ root, canvas, portrait, onLost }: Options): Promise<HeroScene> {
  const coarse = matchMedia('(pointer: coarse)').matches;
  let dpr = Math.min(devicePixelRatio, coarse ? 1.25 : 1.75);

  await portrait.decode();
  const renderer = new WebGLRenderer({ canvas, alpha: true, antialias: dpr < 1.5, powerPreference: 'high-performance' });
  renderer.setClearColor(new Color(0), 0);
  renderer.autoClear = true;

  const size = new Vector2(1, 1);
  const uRes: IUniform<Vector2> = { value: size };
  const camera = new Camera();
  const add = (scene: Scene, object: Mesh | LineSegments | Points, order: number) => {
    object.frustumCulled = false;
    object.renderOrder = order;
    scene.add(object);
  };

  // Liquid -----------------------------------------------------------------
  const target = () =>
    new WebGLRenderTarget(2, 2, { type: HalfFloatType, minFilter: LinearFilter, magFilter: LinearFilter, depthBuffer: false });
  let front = target();
  let back = target();
  const liquid = {
    uPrev: { value: front.texture },
    uTexel: { value: new Vector2() },
    uFrom: { value: new Vector2(-1, -1) },
    uTo: { value: new Vector2(-1, -1) },
    uVelocity: { value: new Vector2() },
    uAspect: { value: 1 },
    uDt: { value: 0 },
    uForce: { value: 0 },
    uRadius: { value: 0.13 },
  };
  const liquidScene = new Scene();
  add(
    liquidScene,
    new Mesh(fullQuad(), new ShaderMaterial({ vertexShader: glsl.fullscreenVertex, fragmentShader: glsl.liquidFragment, uniforms: liquid, blending: NoBlending, depthTest: false, depthWrite: false })),
    0,
  );

  // Portrait ---------------------------------------------------------------
  // Drawn to a canvas first: SVGs would otherwise upload at their on-page size, and large
  // photos are capped here.
  const picture = document.createElement('canvas');
  const fit = Math.min(1, 1400 / portrait.naturalHeight);
  picture.width = Math.round(portrait.naturalWidth * fit);
  picture.height = Math.round(portrait.naturalHeight * fit);
  picture.getContext('2d')!.drawImage(portrait, 0, 0, picture.width, picture.height);
  const photo = new Texture(picture);
  photo.minFilter = LinearFilter;
  photo.generateMipmaps = false;
  photo.needsUpdate = true;
  const draft = new DataTexture(new Uint8Array(weaveDraft(root.dataset['draft']!).flat()), TILE, TILE, RedFormat);
  draft.minFilter = draft.magFilter = NearestFilter;
  draft.unpackAlignment = 1;
  draft.needsUpdate = true;

  const woven = {
    ...COLORS,
    uRes,
    uPhoto: { value: photo },
    uDraft: { value: draft },
    uLiquid: { value: front.texture },
    uRect: { value: new Vector4() },
    uCell: { value: 6 },
    uPixel: { value: 1 },
    uTile: { value: TILE },
    uIntro: { value: 0 },
    uTime: { value: 0 },
  };
  const scene = new Scene();
  add(scene, new Mesh(fullQuad(), new ShaderMaterial({ ...premultiplied, vertexShader: glsl.portraitVertex, fragmentShader: glsl.portraitFragment, uniforms: woven, side: 2 })), 3);

  // Network ----------------------------------------------------------------
  let net: Network = { nodes: [], links: [] };
  let waves: Wave[] = [];
  let heat = new Float32Array(0);
  let where = new Float32Array(0);
  const dynamic = (n: number, items: number) => new BufferAttribute(new Float32Array(n * items), items).setUsage(DynamicDrawUsage);
  const lineGeo = new BufferGeometry();
  const pointGeo = new BufferGeometry();
  add(scene, new LineSegments(lineGeo, new ShaderMaterial({ ...premultiplied, vertexShader: glsl.lineVertex, fragmentShader: glsl.lineFragment, uniforms: { ...COLORS, uRes } })), 1);
  const uDpr = { value: dpr };
  add(scene, new Points(pointGeo, new ShaderMaterial({ ...premultiplied, vertexShader: glsl.pointVertex, fragmentShader: glsl.pointFragment, uniforms: { ...COLORS, uRes, uDpr } })), 2);

  const layout = () => {
    const box = root.getBoundingClientRect();
    if (box.width === size.x && box.height === size.y) return;
    size.set(box.width, box.height);
    renderer.setPixelRatio(dpr);
    renderer.setSize(size.x, size.y, false);
    uDpr.value = dpr;

    const w = 224;
    const h = Math.max(2, Math.round((w * size.y) / size.x));
    front.setSize(w, h);
    back.setSize(w, h);
    liquid.uTexel.value.set(1 / w, 1 / h);
    liquid.uAspect.value = size.x / size.y;
    liquid.uRadius.value = coarse ? 0.1 : 0.12;

    const p = portrait.getBoundingClientRect();
    woven.uRect.value.set(p.left - box.left, p.top - box.top, p.width, p.height);
    woven.uCell.value = Math.max(3.4, p.width / 150);
    woven.uPixel.value = 0.75 / dpr;

    const count = Math.round(Math.min(72, Math.max(24, (size.x * size.y) / 19000)));
    net = buildNetwork({ count, width: size.x, height: size.y, seed: root.dataset['seed']! });
    waves = [];
    heat = new Float32Array(count);
    where = new Float32Array(count * 2);
    const segments = (net.links.length + CURSOR_LINKS) * 2;
    lineGeo.setAttribute('position', dynamic(segments, 3));
    lineGeo.setAttribute('aHeat', dynamic(segments, 1));
    const dots = count + MAX_PULSES;
    pointGeo.setAttribute('position', dynamic(dots, 3));
    pointGeo.setAttribute('aSize', dynamic(dots, 1));
    pointGeo.setAttribute('aHeat', dynamic(dots, 1));
  };

  // Pointer ----------------------------------------------------------------
  const pointer = { x: -1e4, y: -1e4, px: -1e4, py: -1e4, inside: false, moved: false };
  let travelled = 0;
  let lastWave = -10;
  const broadcast = (x: number, y: number, strength: number) => {
    if (!net.nodes.length) return;
    lastWave = time;
    waves.push({ ...gossip(net, nearest(net.nodes, x, y, 1)[0]!), born: time, strength });
    if (waves.length > 3) waves.shift();
  };
  const onMove = (e: PointerEvent) => {
    const box = root.getBoundingClientRect();
    const x = e.clientX - box.left;
    const y = e.clientY - box.top;
    if (!pointer.inside) {
      pointer.px = x;
      pointer.py = y;
    }
    travelled += Math.hypot(x - pointer.x, y - pointer.y);
    Object.assign(pointer, { x, y, inside: true, moved: true });
    if (travelled > 260 && time - lastWave > 1.1) {
      travelled = 0;
      broadcast(x, y, 0.75);
    }
  };
  const onDown = (e: PointerEvent) => {
    onMove(e);
    broadcast(pointer.x, pointer.y, 1);
  };
  const onLeave = () => {
    pointer.inside = false;
  };

  // Frame ------------------------------------------------------------------
  let time = 0;
  let last = 0;
  let raf = 0;
  let running = false;
  let visible = true;
  let hint = 0; // seconds into the opening sweep
  let nextHint = Infinity;

  /** One sweep of liquid over the portrait, so visitors discover it. */
  const sweep = (dt: number) => {
    if (!document.documentElement.classList.contains('ready')) return false;
    if (pointer.moved && !coarse) return false;
    hint += dt;
    const t = (hint - 0.9) / 1.5;
    if (t > 1 && coarse && hint > nextHint) {
      hint = 0.9;
      nextHint = Infinity;
    }
    if (t < 0 || t > 1) {
      if (t > 1 && nextHint === Infinity) nextHint = hint + 7;
      return false;
    }
    const r = woven.uRect.value;
    const at = (s: number) => [r.x + r.z * (0.2 + 0.62 * s), r.y + r.w * (0.52 - 0.3 * Math.sin(s * Math.PI * 1.15))] as const;
    splat(at(Math.max(0, t - dt / 1.5)), at(t), dt, 0.85);
    return true;
  };
  const splat = (a: readonly [number, number], b: readonly [number, number], dt: number, force: number) => {
    liquid.uFrom.value.set(a[0] / size.x, 1 - a[1] / size.y);
    liquid.uTo.value.set(b[0] / size.x, 1 - b[1] / size.y);
    const limit = (v: number) => Math.max(-1.6, Math.min(1.6, v));
    liquid.uVelocity.value.set(limit((b[0] - a[0]) / size.x / dt), limit(-(b[1] - a[1]) / size.y / dt));
    liquid.uForce.value = force * Math.min(1, dt * 60);
  };

  const updateNetwork = (dt: number) => {
    const { nodes, links } = net;
    const cool = Math.exp(-dt * 2.4);
    nodes.forEach((n, i) => {
      const a = n.phase * 6.283;
      let x = n.x + Math.sin(time * 0.35 + a) * 7;
      let y = n.y + Math.cos(time * 0.28 + a * 1.7) * 6;
      const dx = pointer.x - x;
      const dy = pointer.y - y;
      const d = Math.hypot(dx, dy);
      if (pointer.inside && d < CURSOR_REACH) {
        const pull = (1 - d / CURSOR_REACH) ** 2 * 0.16;
        x += dx * pull;
        y += dy * pull;
      }
      where[i * 2] = x;
      where[i * 2 + 1] = y;
      heat[i]! *= cool;
    });

    const pp = pointGeo.attributes['position'] as BufferAttribute;
    const ps = pointGeo.attributes['aSize'] as BufferAttribute;
    const ph = pointGeo.attributes['aHeat'] as BufferAttribute;
    let dot = nodes.length;
    const edgeHeat = new Map<number, number>();
    const key = (a: number, b: number) => (a < b ? a * 1000 + b : b * 1000 + a);
    waves = waves.filter((w) => {
      const reach = (time - w.born) * GOSSIP_SPEED;
      let active = false;
      w.arrival.forEach((d, i) => {
        if (d > reach) active = true;
        else if (reach - d < GOSSIP_SPEED * dt * 1.5) heat[i] = Math.max(heat[i]!, w.strength);
      });
      for (const h of w.hops) {
        const from = w.arrival[h.from]!;
        const to = w.arrival[h.to]!;
        const since = (reach - to) / GOSSIP_SPEED;
        if (reach < from || since > 0.5) continue;
        if (since > 0) {
          active = true;
          edgeHeat.set(key(h.from, h.to), (1 - since * 2) * 0.7 * w.strength);
          continue;
        }
        const t = (reach - from) / (to - from);
        edgeHeat.set(key(h.from, h.to), 0.7 * w.strength);
        if (dot >= nodes.length + MAX_PULSES) continue;
        const ax = where[h.from * 2]!;
        const ay = where[h.from * 2 + 1]!;
        pp.setXYZ(dot, ax + (where[h.to * 2]! - ax) * t, ay + (where[h.to * 2 + 1]! - ay) * t, 0);
        ps.setX(dot, 9);
        ph.setX(dot, 1);
        dot++;
      }
      return active;
    });
    nodes.forEach((n, i) => {
      pp.setXYZ(i, where[i * 2]!, where[i * 2 + 1]!, 0);
      ps.setX(i, 9 + n.phase * 7 + heat[i]! * 9);
      ph.setX(i, heat[i]!);
    });
    pointGeo.setDrawRange(0, dot);
    pp.needsUpdate = ps.needsUpdate = ph.needsUpdate = true;

    const lp = lineGeo.attributes['position'] as BufferAttribute;
    const lh = lineGeo.attributes['aHeat'] as BufferAttribute;
    let v = 0;
    const segment = (ax: number, ay: number, bx: number, by: number, h: number) => {
      lp.setXYZ(v, ax, ay, 0);
      lh.setX(v++, h);
      lp.setXYZ(v, bx, by, 0);
      lh.setX(v++, h);
    };
    for (const [a, b] of links) segment(where[a * 2]!, where[a * 2 + 1]!, where[b * 2]!, where[b * 2 + 1]!, edgeHeat.get(key(a, b)) ?? 0);
    if (pointer.inside && !coarse)
      for (const i of nearest(nodes, pointer.x, pointer.y, CURSOR_LINKS)) {
        const d = Math.hypot(where[i * 2]! - pointer.x, where[i * 2 + 1]! - pointer.y);
        if (d < CURSOR_REACH) segment(pointer.x, pointer.y, where[i * 2]!, where[i * 2 + 1]!, 1 - d / CURSOR_REACH);
      }
    lineGeo.setDrawRange(0, v);
    lp.needsUpdate = lh.needsUpdate = true;
  };

  /**
   * Try a lower resolution on devices that miss frames. If that brings no gain, the frame
   * rate is capped (a 30 Hz screen, battery saver), so go back to full resolution for good.
   */
  const pace = { frames: 0, sum: 0, before: 0, full: dpr, settled: false };
  const resize = (to: number) => {
    dpr = to;
    size.set(0, 0);
    layout();
  };
  const adapt = (dt: number) => {
    if (pace.settled || dt >= 0.05) return;
    pace.sum += dt;
    if (++pace.frames < 60) return;
    const mean = pace.sum / pace.frames;
    pace.frames = pace.sum = 0;
    if (pace.before) {
      if (mean > pace.before * 0.85) resize(pace.full);
      pace.settled = true;
    } else if (mean > 0.024 && dpr > 1) {
      pace.before = mean;
      resize(Math.max(1, dpr * 0.7));
    }
  };

  const frame = (now: number) => {
    raf = requestAnimationFrame(frame);
    const dt = Math.min(0.05, (now - last) / 1000 || 0.016);
    last = now;
    time += dt;
    layout();

    adapt(dt);

    liquid.uForce.value = 0;
    if (!sweep(dt) && pointer.inside && pointer.moved) {
      const far = Math.hypot(pointer.x - pointer.px, pointer.y - pointer.py);
      if (far > 0.5) splat([pointer.px, pointer.py], [pointer.x, pointer.y], dt, Math.min(1, 0.25 + far / 40));
    }
    pointer.px = pointer.x;
    pointer.py = pointer.y;

    liquid.uDt.value = dt;
    liquid.uPrev.value = front.texture;
    renderer.setRenderTarget(back);
    renderer.render(liquidScene, camera);
    renderer.setRenderTarget(null);
    [front, back] = [back, front];
    woven.uLiquid.value = front.texture;

    if (document.documentElement.classList.contains('ready')) woven.uIntro.value = Math.min(1, woven.uIntro.value + dt / 1.3);
    woven.uTime.value = time;
    updateNetwork(dt);
    renderer.render(scene, camera);
  };

  const sync = () => {
    const go = running && visible && !document.hidden;
    if (go && !raf) {
      last = performance.now();
      raf = requestAnimationFrame(frame);
    } else if (!go && raf) {
      cancelAnimationFrame(raf);
      raf = 0;
    }
  };
  new IntersectionObserver(([e]) => {
    visible = e!.isIntersecting;
    sync();
  }).observe(root);
  document.addEventListener('visibilitychange', sync);
  root.addEventListener('pointermove', onMove, { passive: true });
  root.addEventListener('pointerdown', onDown, { passive: true });
  root.addEventListener('pointerleave', onLeave);
  canvas.addEventListener('webglcontextlost', () => {
    running = false;
    sync();
    onLost();
  });

  layout();
  return {
    start() {
      running = true;
      sync();
      if (lastWave < 0) broadcast(size.x * 0.7, size.y * 0.4, 1);
    },
    stop() {
      running = false;
      sync();
    },
  };
}
