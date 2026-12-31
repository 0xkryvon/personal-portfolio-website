import { onMotion } from '../../lib/motion';
import type { HeroScene } from './scene';

const idle = () =>
  new Promise<void>((resolve) => {
    const wait = () => ('requestIdleCallback' in window ? requestIdleCallback(() => resolve(), { timeout: 600 }) : setTimeout(resolve, 120));
    if (document.readyState === 'complete') wait();
    else addEventListener('load', wait, { once: true });
  });

/** The still network and photo are plain HTML. WebGL replaces them only once it works. */
export function mountHero(): void {
  const root = document.querySelector<HTMLElement>('[data-hero]');
  const canvas = root?.querySelector<HTMLCanvasElement>('[data-hero-canvas]');
  const portrait = root?.querySelector<HTMLImageElement>('[data-hero-portrait]');
  if (!root || !canvas || !portrait) return;

  const letters = root.querySelectorAll('.ch');
  letters[letters.length - 1]?.addEventListener('animationend', () => (root.dataset['named'] = ''));

  let scene: HeroScene | null = null;
  let loading: Promise<void> | null = null;
  let wanted = false;

  const load = async () => {
    // Ask before downloading three.js: without WebGL the still version is the final one.
    if (!document.createElement('canvas').getContext('webgl2')) throw new Error('WebGL 2 is not available');
    await idle();
    const { createHeroScene } = await import('./scene');
    scene = await createHeroScene({
      root,
      canvas,
      portrait,
      onLost: () => {
        delete root.dataset['gl'];
        scene = null;
      },
    });
  };

  onMotion(async (m) => {
    wanted = m === 'on';
    if (!wanted) {
      root.dataset['named'] = '';
      scene?.stop();
      delete root.dataset['gl'];
      return;
    }
    try {
      await (loading ??= load());
    } catch (error) {
      console.info('Hero: using the still version.', error);
      return;
    }
    if (wanted && scene) {
      scene.start();
      root.dataset['gl'] = '';
    }
  });
}
