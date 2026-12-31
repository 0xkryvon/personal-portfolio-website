import { onMotion } from '../../lib/motion';

/** Loads the scroll animations once the page is ready, and removes them when motion is off. */
export function mountScroll(): void {
  let stop: (() => void) | null = null;
  let wanted = false;
  let busy = false;

  const sync = async () => {
    if (busy) return;
    busy = true;
    try {
      while (wanted !== !!stop) {
        if (!wanted) {
          stop!();
          stop = null;
          continue;
        }
        await loaded();
        const { startScroll } = await import('./animations');
        if (wanted) stop = startScroll();
      }
    } catch (error) {
      console.info('Scroll animations are unavailable; the page works without them.', error);
    } finally {
      busy = false;
    }
  };
  onMotion((m) => {
    wanted = m === 'on';
    void sync();
  });
}

const loaded = async () => {
  if (document.readyState !== 'complete') await new Promise((r) => addEventListener('load', r, { once: true }));
  await document.fonts.ready;
};
