import { onMotion } from '../lib/motion';

/** Diamond cursor and magnetic buttons. Fine pointers only, and only with motion on. */
export function mountPointer(): void {
  if (!matchMedia('(hover: hover) and (pointer: fine)').matches) return;
  const root = document.documentElement;
  const cursor = document.createElement('div');
  cursor.className = 'cursor';
  cursor.setAttribute('aria-hidden', 'true');
  cursor.dataset['hidden'] = '';
  let on = false;

  const move = (e: PointerEvent) => {
    if (e.pointerType !== 'mouse') return;
    cursor.style.transform = `translate(${e.clientX}px, ${e.clientY}px)`;
    delete cursor.dataset['hidden'];
    const link = (e.target as Element).closest('a, button');
    cursor.toggleAttribute('data-on-link', !!link);
    cursor.toggleAttribute('data-on-coral', !!(e.target as Element).closest('[data-coral], [data-talk]'));
  };
  const hide = () => (cursor.dataset['hidden'] = '');

  const magnets = [...document.querySelectorAll<HTMLElement>('[data-magnetic]')];
  for (const el of magnets) {
    el.addEventListener('pointermove', (e) => {
      if (!on) return;
      const r = el.getBoundingClientRect();
      el.style.transition = 'transform 0.12s linear, background-color 0.25s, color 0.25s';
      el.style.transform = `translate(${(e.clientX - r.left - r.width / 2) * 0.22}px, ${(e.clientY - r.top - r.height / 2) * 0.32}px)`;
    });
    el.addEventListener('pointerleave', () => {
      el.style.transition = 'transform 0.6s cubic-bezier(0.2, 1.6, 0.3, 1), background-color 0.25s, color 0.25s';
      el.style.transform = '';
    });
  }

  onMotion((m) => {
    if ((m === 'on') === on) return;
    on = m === 'on';
    root.classList.toggle('has-cursor', on);
    if (on) {
      document.body.append(cursor);
      addEventListener('pointermove', move, { passive: true });
      root.addEventListener('pointerleave', hide);
    } else {
      cursor.remove();
      removeEventListener('pointermove', move);
      root.removeEventListener('pointerleave', hide);
      magnets.forEach((el) => (el.style.transform = ''));
    }
  });
}
