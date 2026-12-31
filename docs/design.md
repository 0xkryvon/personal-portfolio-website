# Portfolio design

Approved 2026-12-31. Direction: **Hash weave**.

## Why this exists
Within 30 seconds a visitor should see that Lyes Boudjabout is working toward blockchain
security engineering, down to the node level. Readers: Master's admission committees,
supervisors of blockchain research projects, and recruiters for blockchain roles.

## Goals
- Case studies that state problem, approach, architecture, results and limitations.
- A visual identity generated from the work itself, not decoration.
- 60 fps, Lighthouse 80+ on mobile, fully usable with motion off and without WebGL.

## Not doing
- GitHub stat widgets, skill bars, DeFi / NFT / web app / coursework repos.
- Any metric, date, title or ranking that has no source. Gaps are marked `[TODO]`,
  unfinished work "In progress".

## Directions considered
1. **Hash weave (chosen).** A hash becomes a symmetric weaving pattern. Projects, blocks
   and the portrait are woven from real commit hashes.
2. Fault line. Giant type cracking open to show contract code. Most energy, but reads as
   "hacker" more than "researcher".
3. Proof sheet. Serif type and proof curves. Closest to academia, furthest from the energy
   asked for.

## Tokens
| Name | Value | Use |
|---|---|---|
| ink | `#0B0E16` | page |
| loom | `#151A28` | raised surface, empty weave cells |
| thread | `#2B3247` | weft, links, borders |
| mist | `#AAB2C8` | secondary text |
| paper | `#EEF0F6` | primary text |
| coral | `#FF5436` | the only accent: warp, active block, focus |

Type: Anybody (variable width) for display, Instrument Sans for reading, Martian Mono for
real hashes and code only. Headline letters open from narrow to wide.

## Pages
- `/`: Hero, About, Featured projects, Node and systems, Security and CTFs, Leadership,
  Talks and teaching, and a footer that is also the contact section.
- `/projects/groth16`, `/projects/zk-voting` (in progress), `/projects/ctf-infra`,
  `/projects/soc-false-positives` (published with ENAGEO's agreement; public dataset only).
- Node projects have no pages yet. They are shown as in progress, with a question and a
  finish line instead of results.

## Motion
| Where | Motion | Motion off |
|---|---|---|
| Intro | mines a real SHA-256 block, skippable, once per visit | skipped |
| Hero | peers gossip around the cursor; liquid clears the weave over the portrait | still network, plain photo |
| About | words light up at reading speed; facts and rules draw in | plain text |
| Ribbon | two woven rows pull apart and lean with scroll speed | still band |
| Projects | pinned horizontal scroll, tiles weave themselves, progress chain, pointer tilt | vertical list |
| Nodes | gas bars grow; cards pile up like file tabs, names staying visible; each drawing builds itself | plain list |
| Security | names resolve out of hex | plain text |
| Leadership | each block weaves when the link reaches it | finished chain |
| Talks | a coral block slides across the row under the pointer | plain rows |
| Footer | the last block weaves, then its opening becomes the page | coral footer |
| Groth16, CTF infrastructure | scroll-driven walkthrough; requests run until a check stops them | still figures |

The footer mirrors the intro on purpose: the site opens with its first block and closes with
its last, which is chained to it.

Motion is off when the system asks for reduced motion, or when the header switch is off.

## Build order
Hero prototype (needs approval), layout, content, animations, polish, README, deploy.
Deployment is GitHub Pages through Actions and always needs a yes first.
