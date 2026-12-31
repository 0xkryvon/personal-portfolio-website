/** One switch for all motion. The inline script in Base.astro sets it before first paint. */
export type Motion = 'on' | 'off';

export const motion = (): Motion => (document.documentElement.dataset['motion'] === 'on' ? 'on' : 'off');

export function setMotion(value: Motion): void {
  document.documentElement.dataset['motion'] = value;
  try {
    localStorage.setItem('motion', value);
  } catch {
    /* Private mode: the choice lasts for this page only. */
  }
  document.dispatchEvent(new CustomEvent('motionchange'));
}

/** Runs now and after every change. */
export function onMotion(run: (value: Motion) => void): void {
  run(motion());
  document.addEventListener('motionchange', () => run(motion()));
}
