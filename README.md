# Lyes Boudjabout, portfolio

A static site built with Astro, TypeScript, Tailwind, GSAP, Lenis and three.js. Its patterns
are woven from real hashes: each project's tile comes from its latest commit.

## Run it

Needs Node 22.22 or later.

```sh
npm install
npm run dev      # http://localhost:4321
npm test         # hash, mining, network and circuit logic
npm run check    # types
npm run build    # writes dist/
npm run todos    # lists every [TODO] a visitor would see
```

## Add a project

1. Create `src/content/projects/my-project.md`. The file name becomes the address:
   `/projects/my-project`.
2. Start it with this block:

   ```md
   ---
   title: My project
   summary: One or two sentences for the home page and search results.
   order: 4
   status: complete            # or in-progress
   repo: https://github.com/0xkryvon/my-project
   commit: 0123456789abcdef0123456789abcdef01234567   # git rev-parse HEAD
   stack: [Rust, Foundry]
   credits:                    # optional: work it builds on
     - name: Original project
       url: https://example.com
       for: the part you reused
   ---
   ```

3. Write the case study below it with these headings: Problem, Approach, Architecture,
   Results, Limitations.

The project then appears on the home page, gets its own page, and gets its pattern. A missing
or wrong field stops the build with a message that names it.

Keep it honest: no number without a source. Mark a gap like this and it will be listed by
`npm run todos`:

```html
<span class="todo">[TODO] number of teams</span>
```

## Change other content

| What | Where |
|---|---|
| Name, email, links, description | `src/data/site.ts` |
| Node projects | `src/content/nodes/`. Add `repo:` when the code is public and the link replaces "In progress". Drawings are in `src/components/NodeFigure.astro` |
| CTFs | `src/content/notes/`: `area: write` or `area: play`. The EIP-7623 entry is there too |
| Leadership chain | `src/content/leadership/`, in `order` |
| Contact and footer | `src/components/Footer.astro` |
| Talks and teaching | `src/content/talks/`. Leave out `title` or `date` and the page shows [TODO]. Leave out `url` and the entry links to the GDG profile |
| About text | `src/components/sections/About.astro` |
| Colours and type | `src/styles/global.css`, under `@theme` |

After pushing new work to a project, update its `commit` and the pattern changes with it.

### The portrait

Put the photo in `public/`, then set `portrait` in `src/data/site.ts` (`src`, `width`,
`height` and `alt`). It needs a transparent background and should be square, with the face in
the upper third. About 1,400 px is enough.

## How motion works

`data-motion` on `<html>` is the single switch. It starts from the system's reduced-motion
setting, and the header button overrides it. Scripts listen through `src/lib/motion.ts` and undo
themselves when it turns off. Without JavaScript or WebGL the site is complete, only still.

| Part | File |
|---|---|
| Mining intro | `src/scripts/miner.ts`, in a worker |
| Hero network and portrait | `src/scripts/hero/` |
| Scroll animations | `src/scripts/scroll/animations.ts` |
| Footer finale | `finale()` in the same file, `src/components/Footer.astro` |
| Hash to pattern | `src/lib/weave.ts` |

## Deploy

`.github/workflows/deploy.yml` checks, tests, builds and publishes on every push to `main`.

1. Create the repository `0xkryvon.github.io` on the `0xkryvon` account.
2. In Settings, Pages, choose **GitHub Actions** as the source.
3. Push `main`.

For another address, change `site` (and `base` for a project page) in `astro.config.mjs`, and
the sitemap line in `public/robots.txt`.

## Licences of what it uses

Astro, Tailwind, Lenis and three.js are MIT. GSAP uses its own free standard licence. The fonts
Anybody, Instrument Sans and Martian Mono are under the SIL Open Font License.
