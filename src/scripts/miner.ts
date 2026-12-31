import { RATIO, weaveSvg } from '../lib/weave';
import type { MineReport, MineRequest } from './miner.worker';

const MINE_MS = 950;
const OPEN_MS = 800;
/** The found tile's empty centre is 3 cells of 10 units; the drawing is 270 units wide. */
const HOLE = 30 / 270;

export function runMiner(): void {
  const root = document.documentElement;
  const el = document.querySelector<HTMLElement>('[data-miner]');
  if (!el) return;
  if (!root.classList.contains('mining')) return el.remove();
  root.dataset['miner'] = 'running';

  const pick = <T extends Element>(s: string) => el.querySelector<T>(s)!;
  const tile = pick<HTMLElement>('[data-miner-tile]');
  const warp = pick<SVGPathElement>('[data-warp]');
  const weft = pick<SVGPathElement>('[data-weft]');
  const outline = pick<SVGPathElement>('[data-outline]');
  const hashText = pick<HTMLElement>('[data-miner-hash]');
  const state = pick<HTMLElement>('[data-miner-state]');

  const draw = (hash: string) => {
    const w = weaveSvg(hash);
    warp.setAttribute('d', w.warp);
    weft.setAttribute('d', w.weft);
    outline.setAttribute('d', w.outline);
    hashText.textContent = hash;
  };

  let opening = false;
  const worker = new Worker(new URL('./miner.worker.ts', import.meta.url), { type: 'module' });
  worker.onmessage = ({ data }: MessageEvent<MineReport>) => {
    if (opening) return;
    draw(data.hash);
    if (!data.done) return;
    warp.style.transition = 'fill 0.2s';
    warp.style.fill = 'var(--color-coral)';
    state.textContent = `Block found at nonce ${data.nonce.toLocaleString('en')}`;
    setTimeout(() => open(OPEN_MS), 420);
  };
  worker.onerror = () => open(280);
  setTimeout(() => open(280), 5000); // never keep a visitor waiting on a stuck worker
  worker.postMessage({ work: Number(el.dataset['work']), ms: MINE_MS } satisfies MineRequest);

  /** Travel through the hole the proof of work left in the tile. */
  const open = (duration: number) => {
    if (opening) return;
    opening = true;
    worker.terminate();
    const box = tile.getBoundingClientRect();
    const cx = box.left + box.width / 2;
    const cy = box.top + box.height / 2;
    const from = box.width * HOLE;
    const to = innerWidth / 2 + innerHeight / 2 / RATIO + 20;
    root.classList.add('ready');
    let t0 = 0;
    const tick = (now: number) => {
      t0 ||= now;
      const t = Math.min(1, (now - t0) / duration);
      const e = t < 0.5 ? 8 * t ** 4 : 1 - (-2 * t + 2) ** 4 / 2;
      const r = from * (to / from) ** e;
      const h = r * RATIO;
      tile.style.transform = `scale(${r / from})`;
      el.style.clipPath = `polygon(evenodd, 0 0, 100% 0, 100% 100%, 0 100%, 0 0, ${cx - r}px ${cy}px, ${cx}px ${cy - h}px, ${cx + r}px ${cy}px, ${cx}px ${cy + h}px, ${cx - r}px ${cy}px)`;
      if (t < 1) requestAnimationFrame(tick);
      else done();
    };
    requestAnimationFrame(tick);
  };

  const skip = () => open(280);
  const done = () => {
    root.classList.remove('mining');
    delete root.dataset['miner'];
    removeEventListener('keydown', skip);
    try {
      sessionStorage.setItem('mined', '1');
    } catch {
      /* Private mode: the intro simply plays again next time. */
    }
    el.remove();
  };

  el.addEventListener('click', skip);
  addEventListener('keydown', skip);
  addEventListener('wheel', skip, { once: true, passive: true });
}
