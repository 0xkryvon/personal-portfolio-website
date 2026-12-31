import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { ScrambleTextPlugin } from 'gsap/ScrambleTextPlugin';
import { SplitText } from 'gsap/SplitText';
import Lenis from 'lenis';
import 'lenis/dist/lenis.css';

gsap.registerPlugin(ScrollTrigger, SplitText, ScrambleTextPlugin);

// Not `once: true`: those triggers delete themselves mid-refresh, which breaks pins that are
// created while the page is already scrolled (switching motion back on, for example).
const PLAY_ONCE = 'play none none none';

const all = <T extends Element = HTMLElement>(s: string, root: ParentNode = document) => [...root.querySelectorAll<T>(s)];

/** Pinning changes the page's height, so hold on to whatever the visitor is looking at. */
function keepPlace(change: () => void): void {
  const middle = innerHeight / 2;
  const here = all('main > *, main > article > *, [data-finale]').find((el) => {
    const r = el.getBoundingClientRect();
    return r.top <= middle && r.bottom >= middle;
  });
  const top = here?.getBoundingClientRect().top ?? 0;
  change();
  if (here && scrollY > 0) scrollBy({ top: here.getBoundingClientRect().top - Math.max(top, -here.offsetHeight), behavior: 'instant' });
}

const WIDE = '(min-width: 1024px) and (min-height: 620px)';

/** Give the browser a chance to paint between sections, so starting up never blocks it. */
const breathe = () => new Promise<void>((r) => setTimeout(r, 0));

export function startScroll(): () => void {
  const undo: (() => void)[] = [];
  let stopped = false;
  const mm = gsap.matchMedia();
  let lenis: Lenis | null = null;

  // Order matters: pins first, from the top of the page down, so later triggers know the new height.
  const steps: (() => void)[] = [
    () => mm.add(WIDE, projects),
    () => mm.add('(min-width: 1024px) and (min-height: 690px)', stackCards),
    () => mm.add('(min-width: 960px) and (min-height: 620px)', () => walk(true)),
    () => mm.add('not all and (min-width: 960px) and (min-height: 620px)', () => walk(false)),
    () => mm.add('(min-height: 480px)', (context) => finale(context, () => lenis)),
    () => mm.add('(min-width: 1px)', nearby),
  ];

  const begin = async () => {
    for (const step of steps) {
      await breathe();
      if (stopped) return;
      keepPlace(step);
    }
    ScrollTrigger.sort();
    if (ScrollTrigger.getAll().length) keepPlace(() => ScrollTrigger.refresh());
    if (location.hash === '#contact') document.dispatchEvent(new CustomEvent('gotocontact'));
    else if (location.hash && scrollY > 0) document.querySelector(location.hash)?.scrollIntoView();
  };
  void begin();
  undo.push(() => keepPlace(() => mm.revert()));

  if (matchMedia('(hover: hover) and (pointer: fine)').matches) {
    const smooth = (lenis = new Lenis({ anchors: true, lerp: 0.12 }));
    const raf = (time: number) => smooth.raf(time * 1000);
    smooth.on('scroll', ScrollTrigger.update);
    gsap.ticker.add(raf);
    gsap.ticker.lagSmoothing(0);
    undo.push(() => {
      gsap.ticker.remove(raf);
      smooth.destroy();
      lenis = null;
    });
  }
  return () => {
    stopped = true;
    undo.reverse().forEach((f) => f());
  };
}

/**
 * Everything that is not pinned is prepared only when its section is half a screen away, so a
 * long page costs nothing at the start.
 */
function nearby(context: gsap.Context): () => void {
  const pointer = matchMedia('(hover: hover) and (pointer: fine)').matches;
  const off: (() => void)[] = [];
  const watch = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        watch.unobserve(entry.target);
        const root = entry.target as HTMLElement;
        context.add(() => {
          for (const prepare of [headlines, about, ribbon, bars, weaves, figures, rules, scramble, gateway, chain]) prepare(root);
          if (pointer) off.push(tilt(root));
        });
      }
    },
    { rootMargin: '50% 0px' },
  );
  // The hero animates itself, and the footer belongs to finale().
  // An article is skipped in favour of its sections: preparing an element twice would record its
  // hidden starting state as the one to end on.
  for (const el of all('main > *:not(.hero, article), main > article > *')) watch.observe(el);
  return () => {
    watch.disconnect();
    off.forEach((f) => f());
  };
}

/** Letters open from narrow to wide, like the name in the hero. */
function headlines(root: HTMLElement): void {
  for (const el of all('[data-letters]', root)) {
    if (el.getBoundingClientRect().top < innerHeight * 0.8) continue;
    const split = SplitText.create(el, { type: 'words,chars' });
    gsap.from(split.chars, {
      scaleX: 0.2,
      yPercent: 35,
      opacity: 0,
      transformOrigin: '0% 100%',
      duration: 0.8,
      ease: 'power3.out',
      stagger: 0.028,
      scrollTrigger: { trigger: el, start: 'top 86%', toggleActions: PLAY_ONCE },
      onComplete: () => split.revert(),
    });
  }
}

function projects(): (() => void) | void {
  const section = document.querySelector<HTMLElement>('[data-projects]');
  if (!section) return;
  const pin = section.querySelector<HTMLElement>('[data-pin]')!;
  const track = section.querySelector<HTMLElement>('[data-track]')!;
  section.dataset['horizontal'] = '';
  const distance = () => track.scrollWidth - innerWidth;

  const slide = gsap.to(track, {
    x: () => -distance(),
    ease: 'none',
    scrollTrigger: { trigger: pin, pin: true, scrub: true, start: 'top top', end: () => `+=${distance()}`, invalidateOnRefresh: true },
  });
  const panels = all('[data-panel]', track);
  const stops = all('[data-stop]', section);
  gsap.fromTo(section.querySelector('[data-progress]'), { scaleX: 0 }, { scaleX: 1, ease: 'none', scrollTrigger: { trigger: pin, start: 'top top', end: () => `+=${distance()}`, scrub: true } });
  panels.forEach((panel, i) => {
    ScrollTrigger.create({
      trigger: panel,
      containerAnimation: slide,
      start: i ? 'left 45%' : 'left right',
      onEnter: () => stops[i]?.setAttribute('data-reached', ''),
      onLeaveBack: () => stops[i]?.removeAttribute('data-reached'),
    });
    if (i === 0) return;
    const at = { trigger: panel, containerAnimation: slide, start: 'left 96%', end: 'left 14%', scrub: true };
    gsap.from(all<SVGGElement>('[data-ring]', panel), { scale: 0, opacity: 0, svgOrigin: '0 0', stagger: 0.12, ease: 'power1.out', scrollTrigger: at });
    gsap.from(panel.querySelector('.panel-text'), { x: 180, ease: 'none', scrollTrigger: { ...at } });
  });

  // Tabbing to a link in a panel that is off to the side brings that panel into view.
  const reveal = (e: FocusEvent) => {
    const panel = (e.target as Element).closest<HTMLElement>('[data-panel]');
    const st = slide.scrollTrigger!;
    if (!panel) return;
    const r = panel.getBoundingClientRect();
    if (r.left >= 0 && r.right <= innerWidth + 1) return;
    track.parentElement!.scrollLeft = 0;
    const want = Math.min(distance(), panel.offsetLeft - innerWidth * 0.06);
    scrollTo({ top: st.start + want, behavior: 'instant' });
  };
  track.addEventListener('focusin', reveal);
  return () => {
    track.removeEventListener('focusin', reveal);
    delete section.dataset['horizontal'];
  };
}

/**
 * The node cards pile up like file tabs: each stops just below the name of the one before. The
 * covered card keeps its colour and only its text recedes, so nothing flashes or darkens.
 */
function stackCards(): (() => void) | void {
  const list = document.querySelector<HTMLElement>('[data-cards]');
  if (!list) return;
  list.dataset['stacked'] = '';
  const cards = all('[data-card]', list);
  // Where a card would sit without sticking. Asking the card itself gives its stuck position.
  const at = (i: number) =>
    cards.slice(0, i + 1).reduce((y, c, k) => {
      const { marginTop, marginBottom } = getComputedStyle(c);
      return y + parseFloat(marginTop) + (k < i ? c.offsetHeight + parseFloat(marginBottom) : 0);
    }, list.getBoundingClientRect().top + scrollY);
  const rest = (i: number) => parseFloat(getComputedStyle(cards[i]!).top);

  cards.forEach((card, i) => {
    if (i === 0) return;
    const start = () => at(i) - innerHeight;
    const end = () => at(i) - rest(i);
    gsap.from(card.querySelector('[data-card-in]'), { scale: 0.94, ease: 'none', scrollTrigger: { start, end, scrub: true, invalidateOnRefresh: true } });
    // Only the card being read keeps its coral name; the ones above it become a quiet index.
    const covered = cards[i - 1]!;
    const late = () => ({ start: () => (start() + end()) / 2, end, scrub: true, invalidateOnRefresh: true });
    gsap.to(covered.querySelector('[data-card-body]'), { opacity: 0.25, y: -36, ease: 'none', scrollTrigger: late() });
    gsap.to(covered.querySelector('.name'), { color: '#aab2c8', ease: 'none', scrollTrigger: late() });
  });
  return () => delete list.dataset['stacked'];
}

/** Each drawing builds itself: lines run, blocks land, bars grow. */
function figures(root: HTMLElement): void {
  for (const fig of all('[data-figure]', root)) {
    const tl = gsap.timeline({ scrollTrigger: { trigger: fig, start: 'top 72%', toggleActions: PLAY_ONCE } });
    const lines = all<SVGPathElement>('[data-n-draw]', fig);
    if (lines.length) tl.fromTo(lines, { strokeDasharray: '1000 1000', strokeDashoffset: 1000 }, { strokeDashoffset: 0, duration: 0.9, stagger: 0.07, ease: 'power2.inOut', clearProps: 'strokeDasharray,strokeDashoffset' }, 0);
    const pops = all<SVGElement>('[data-n-pop]', fig);
    if (pops.length) tl.from(pops, { scale: 0, opacity: 0, transformOrigin: '50% 50%', duration: 0.5, stagger: 0.07, ease: 'back.out(2)' }, 0.15);
    const grow = all<SVGElement>('[data-n-grow]', fig);
    if (grow.length) tl.from(grow, { scaleX: 0, transformOrigin: '0 50%', duration: 1.1, stagger: 0.2, ease: 'power3.inOut' }, 0);
  }
}

/** The introduction lights up word by word, at the speed of reading. */
function about(root: HTMLElement): void {
  const lead = root.querySelector<HTMLElement>('[data-fill]');
  if (!lead) return;
  const split = SplitText.create(lead.querySelectorAll('p'), { type: 'words', aria: 'none' });
  gsap.fromTo(split.words, { color: '#7d87a6' }, { color: '#eef0f6', stagger: 0.1, ease: 'none', scrollTrigger: { trigger: lead, start: 'top 78%', end: 'bottom 45%', scrub: 0.3 } });
}

/** Two woven rows pull against each other, and lean with the speed of the scroll. */
function ribbon(band: HTMLElement): void {
  if (!band.matches('[data-ribbon]')) return;
  const rows = all('[data-ribbon-row]', band);
  rows.forEach((row, i) => {
    const [from, to] = i ? [-33.33, 0] : [0, -33.33];
    gsap.fromTo(row, { xPercent: from }, { xPercent: to, ease: 'none', scrollTrigger: { trigger: band, start: 'top bottom', end: 'bottom top', scrub: 0.5 } });
  });
  const lean = gsap.quickTo(rows, 'skewX', { duration: 0.5, ease: 'power3.out' });
  const limit = gsap.utils.clamp(-14, 14);
  ScrollTrigger.create({ trigger: band, start: 'top bottom', end: 'bottom top', onUpdate: (st) => lean(limit(st.getVelocity() / -160)), onToggle: (st) => !st.isActive && lean(0) });
}

/** The gas bars grow one after the other, so the difference is seen, not just read. */
function bars(root: HTMLElement): void {
  all('[data-bar]', root).forEach((bar, i) => {
    gsap.from(bar, { scaleX: 0, duration: 1.1, delay: i * 0.35, ease: 'power3.inOut', scrollTrigger: { trigger: bar.closest('figure'), start: 'top 78%', toggleActions: PLAY_ONCE } });
  });
}

/** Tiles outside the project strip weave themselves from the centre out. */
function weaves(root: HTMLElement): void {
  const strip = root.hasAttribute('data-horizontal') || !!root.querySelector('[data-horizontal]');
  for (const tile of all<SVGSVGElement>('[data-weave]', root)) {
    if (tile.closest('[data-block], .cover, .foot') || (strip && tile.closest('[data-panel]:not(:first-child)'))) continue;
    gsap.from(all<SVGGElement>('[data-ring]', tile), { scale: 0, opacity: 0, svgOrigin: '0 0', duration: 0.7, stagger: 0.09, ease: 'back.out(1.5)', scrollTrigger: { trigger: tile, start: 'top 82%', toggleActions: PLAY_ONCE } });
  }
}

function rules(root: HTMLElement): void {
  for (const line of all('.ruled', root)) gsap.fromTo(line, { '--line': 0 }, { '--line': 1, duration: 1.1, ease: 'power3.inOut', scrollTrigger: { trigger: line, start: 'top 90%', toggleActions: PLAY_ONCE } });
  for (const row of all('[data-talk], [data-fact]', root)) gsap.from(row.children, { y: 26, opacity: 0, duration: 0.6, stagger: 0.06, ease: 'power3.out', clearProps: 'transform,opacity', scrollTrigger: { trigger: row, start: 'top 90%', toggleActions: PLAY_ONCE } });
}

/** Names arrive as hex and resolve into text. */
function scramble(root: HTMLElement): void {
  for (const el of all('[data-scramble]', root)) {
    const text = el.textContent ?? '';
    const host = el.closest('h3, h4');
    host?.setAttribute('aria-label', host.textContent?.replace(/\s+/g, ' ').trim() ?? text);
    gsap.to(el, { duration: 0.5 + text.length * 0.045, ease: 'none', scrambleText: { text, chars: '0123456789abcdef', speed: 0.5 }, scrollTrigger: { trigger: el, start: 'top 84%', toggleActions: PLAY_ONCE }, onComplete: () => host?.removeAttribute('aria-label') });
  }
}

/** Requests run down the gateway until a check stops them. */
function gateway(root: HTMLElement): void {
  for (const row of all('[data-request]', root)) {
    const stop = Number(row.dataset['stop']);
    const tl = gsap.timeline({ scrollTrigger: { trigger: row, start: 'top 80%', toggleActions: PLAY_ONCE } });
    const gates = all('[data-gate]', row);
    tl.from(row.querySelector('[data-run]'), { scaleX: 0, duration: 0.3 + stop * 0.28, ease: 'none' }, 0.2);
    gates.forEach((gate, i) => i <= stop && tl.from(gate, { scale: i === stop ? 0 : 0.4, opacity: i === stop ? 0 : 0.3, duration: 0.35, ease: 'back.out(3)' }, 0.25 + i * 0.28));
    tl.from(row.querySelector('[data-why]'), { opacity: 0, x: -14, duration: 0.35 }, '>-0.15');
  }
}

/** Each block weaves itself when the link from the previous one reaches it. */
function chain(root: HTMLElement): void {
  all('[data-block]', root).forEach((block, i, blocks) => {
    const at = { trigger: block, start: 'top 72%', toggleActions: 'play none none reverse' };
    gsap.from(all<SVGGElement>('[data-ring]', block), { scale: 0, opacity: 0, svgOrigin: '0 0', duration: 0.55, stagger: 0.06, ease: 'back.out(1.7)', scrollTrigger: at });
    gsap.from(block.querySelector('.text'), { x: 60, opacity: 0, duration: 0.7, ease: 'power3.out', scrollTrigger: { ...at } });
    if (i < blocks.length - 1)
      gsap.fromTo(block, { '--grown': 0 }, { '--grown': 1, ease: 'none', scrollTrigger: { trigger: block, start: 'center 72%', end: 'bottom 68%', scrub: true } });
  });
}

/** Large tiles lean toward the pointer. */
function tilt(root: HTMLElement): () => void {
  const off: (() => void)[] = [];
  for (const tile of all<SVGSVGElement>('.panel-weave, [data-top-weave] svg', root)) {
    gsap.set(tile, { transformPerspective: 900 });
    const x = gsap.quickTo(tile, 'rotationY', { duration: 0.6, ease: 'power3.out' });
    const y = gsap.quickTo(tile, 'rotationX', { duration: 0.6, ease: 'power3.out' });
    const host = tile.closest<HTMLElement>('[data-panel], .top') ?? tile.parentElement!;
    const move = (e: PointerEvent) => {
      const r = tile.getBoundingClientRect();
      x(gsap.utils.clamp(-22, 22, ((e.clientX - r.left - r.width / 2) / r.width) * 26));
      y(gsap.utils.clamp(-22, 22, ((e.clientY - r.top - r.height / 2) / r.height) * -26));
    };
    const rest = () => { x(0); y(0); };
    host.addEventListener('pointermove', move);
    host.addEventListener('pointerleave', rest);
    off.push(() => { host.removeEventListener('pointermove', move); host.removeEventListener('pointerleave', rest); });
  }
  return () => off.forEach((f) => f());
}

/**
 * The end of the page mirrors its beginning. The last block weaves itself while the page holds
 * still, then the hole left by its proof of work opens onto the footer. It is built when the
 * visitor comes near, or asks for #contact; it only adds height at the very end of the page.
 */
function finale(context: gsap.Context, lenis: () => Lenis | null): (() => void) | void {
  const root = document.querySelector<HTMLElement>('[data-finale]');
  if (!root) return;
  const cover = root.querySelector<HTMLElement>('[data-cover]')!;
  const foot = root.querySelector<HTMLElement>('[data-foot]')!;
  const tile = cover.querySelector<SVGSVGElement>('.cover-tile')!;
  const seal = cover.querySelector<HTMLElement>('[data-seal]')!;
  const big = root.querySelector<HTMLElement>('[data-big]')!;
  let trigger: ScrollTrigger | undefined;

  const build = () => {
    if (trigger) return;
    root.dataset['live'] = '';

    const hole = { r: 0 };
    const cut = () => {
      if (hole.r < 0.5) {
        cover.style.clipPath = 'none';
        return;
      }
      const cx = cover.clientWidth / 2;
      const cy = cover.clientHeight / 2;
      const h = hole.r * 0.65;
      cover.style.clipPath = `polygon(evenodd, 0 0, 100% 0, 100% 100%, 0 100%, 0 0, ${cx - hole.r}px ${cy}px, ${cx}px ${cy - h}px, ${cx + hole.r}px ${cy}px, ${cx}px ${cy + h}px, ${cx - hole.r}px ${cy}px)`;
    };
    // The tile's empty centre is 3 of its 13 cells wide; its drawing is 270 units across.
    const first = () => tile.clientWidth * (30 / 270);
    const full = () => cover.clientWidth / 2 + cover.clientHeight / 2 / 0.65 + 20;

    const tl = gsap.timeline({
      defaults: { ease: 'none' },
      scrollTrigger: {
        trigger: root,
        pin: true,
        scrub: 0.35,
        start: 'top top',
        end: '+=230%',
        invalidateOnRefresh: true,
        anticipatePin: 1,
        onUpdate: (st) => {
          const words = st.progress > 0.47 ? 'Last block sealed' : 'Weaving the last block';
          if (seal.textContent !== words) seal.textContent = words;
        },
      },
    });
    tl.from(all<SVGGElement>('[data-ring]', tile).reverse(), { scale: 2.6, opacity: 0, rotation: (i: number) => (i % 2 ? 50 : -50), svgOrigin: '0 0', duration: 0.32, stagger: 0.085, ease: 'power2.out' }, 0)
      .fromTo(hole, { r: 0 }, { r: () => first(), duration: 0.12, onUpdate: cut, ease: 'power1.in' }, 0.92)
      .to(hole, { r: () => full(), duration: 0.8, onUpdate: cut, ease: 'power3.in' }, 1.04)
      .to(tile, { scale: () => full() / first(), duration: 0.8, ease: 'power3.in' }, 1.04)
      .to(cover.querySelector('.cover-read'), { opacity: 0, duration: 0.15 }, 1.04)
      .set(cover, { autoAlpha: 0 }, 1.85)
      .from(all('.ask > *', foot), { y: 90, opacity: 0, duration: 0.3, stagger: 0.06, ease: 'power2.out' }, 1.5)
      .from(all('.cols > *', foot), { y: 60, opacity: 0, duration: 0.28, stagger: 0.05, ease: 'power2.out' }, 1.66);

    // The name opens as wide as it goes: during the pin if it is on screen, otherwise when it arrives.
    const letters = all('span', big);
    const open = { fontStretch: '150%', fontWeight: 850, stagger: 0.03, ease: 'power1.out' };
    const closed = { fontStretch: '50%', fontWeight: 300 };
    if (foot.offsetHeight <= innerHeight * 1.04) tl.fromTo(letters, closed, { ...open, duration: 0.3 }, 1.7);
    else gsap.fromTo(letters, closed, { ...open, scrollTrigger: { trigger: big, start: 'top 98%', end: 'bottom 80%', scrub: 0.3 } });
    tl.to({}, { duration: 0.12 });
    trigger = tl.scrollTrigger!;
    // Measure now: a link to #contact needs the end position, and Lenis the new page height.
    trigger.refresh();
    lenis()?.resize();
  };
  const ready = () => {
    context.add(build);
    return trigger!;
  };
  const watch = new IntersectionObserver(([e]) => {
    if (!e!.isIntersecting) return;
    watch.disconnect();
    ready();
  }, { rootMargin: '120% 0px' });
  watch.observe(root);

  const go = (smooth: boolean) => {
    const top = ready().end + 1;
    const l = lenis();
    if (l && smooth) l.scrollTo(top, { duration: 1.6 });
    else scrollTo({ top, behavior: 'instant' });
  };
  // Links to #contact mean the footer itself, not the block in front of it.
  const click = (e: MouseEvent) => {
    const link = (e.target as Element).closest<HTMLAnchorElement>('a[href$="#contact"]');
    if (!link || link.pathname !== location.pathname) return;
    e.preventDefault();
    e.stopPropagation();
    history.pushState(null, '', '#contact');
    go(true);
  };
  const focus = () => scrollY < ready().end - 2 && go(false);
  const jump = () => go(false);
  document.addEventListener('click', click, true);
  document.addEventListener('gotocontact', jump);
  foot.addEventListener('focusin', focus);
  return () => {
    watch.disconnect();
    document.removeEventListener('click', click, true);
    document.removeEventListener('gotocontact', jump);
    foot.removeEventListener('focusin', focus);
    cover.style.clipPath = '';
    delete root.dataset['live'];
  };
}

/** The Groth16 walkthrough: one pinned stage on wide screens, one step at a time elsewhere. */
function walk(pinned: boolean): (() => void) | void {
  const root = document.querySelector<HTMLElement>('[data-walk]');
  if (!root) return;
  const steps = all('[data-step]', root);

  const build = (step: HTMLElement) => {
    const tl = gsap.timeline({ defaults: { ease: 'power2.out' } });
    const has = (s: string) => all<HTMLElement>(s, step);
    const add = (s: string, from: gsap.TweenVars, at: number) => {
      const els = has(s);
      if (els.length) tl.from(els, from, at);
    };
    add('[data-rule]', { opacity: 0, x: -16, duration: 0.3, stagger: 0.16 }, 0);
    add('[data-cell="on"]', { scale: 0, transformOrigin: '50% 50%', duration: 0.3, stagger: 0.05 }, 0.05);
    const curves = has('[data-draw]');
    if (curves.length) tl.fromTo(curves, { strokeDasharray: '1000 1000', strokeDashoffset: 1000 }, { strokeDashoffset: 0, duration: 1, stagger: 0.08, ease: 'none' }, 0);
    add('[data-dot]', { scale: 0, transformOrigin: '50% 50%', duration: 0.3, stagger: 0.16, ease: 'back.out(3)' }, curves.length ? 0.25 : 0);
    add('[data-term]', { opacity: 0, y: 40, duration: 0.4, stagger: 0.18 }, 0);
    add('[data-equals]', { scale: 0, duration: 0.35, ease: 'back.out(4)' }, 0.8);
    return tl;
  };

  if (!pinned) {
    for (const step of steps) {
      const tl = build(step).timeScale(0.8).pause();
      ScrollTrigger.create({ trigger: step.querySelector('.see'), start: 'top 78%', onEnter: () => tl.play() });
    }
    return;
  }

  root.dataset['live'] = '';
  const tl = gsap.timeline({
    scrollTrigger: { trigger: root.querySelector('[data-stage]'), pin: true, scrub: 0.4, start: 'top top', end: `+=${steps.length * 95}%`, anticipatePin: 1 },
  });
  steps.forEach((step, i) => {
    const at = i * 2.1;
    if (i > 0) tl.fromTo(step, { opacity: 0, y: 60 }, { opacity: 1, y: 0, duration: 0.3, ease: 'power2.out' }, at);
    tl.add(build(step), at + (i ? 0.1 : 0));
    if (i < steps.length - 1) tl.to(step, { opacity: 0, y: -60, duration: 0.3, ease: 'power2.in' }, at + 1.8);
  });
  tl.to({}, { duration: 0.35 });
  return () => delete root.dataset['live'];
}
