# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Stack

static HTML/CSS/JS (one page, no framework), GitHub Pages under nully-hanso.github.io — inferred from how every other family app is built and deployed; the parent did not answer the stack question, so treat it as delegated.

## Users

- **Child (primary):** a 6-year-old boy who uses the iPad alone, in landscape, as a home-screen web app. He picks what to play and taps in by himself. Likes monster trucks, LEGO and cooking.
- **Parent (reviewer):** reviews and adjusts on both iPad and iPhone. Enters only through a parent check (the multiplication question already used in English TV).

## Product Purpose

틈틈의 세계 is the single front door to the apps the parent builds for the child (chess, 곧곳의 지구 world-history globe, maze, English TV split into 아침 방송 and 극장, a rhythm game later). It turns "I want to do everything" into a system: a daily play budget, a nudge to rest, and a calm ending, so the rules run themselves instead of being argued.

Success: the child can see at a glance what to tap and how much play is left, picks one thing he is curious about, accepts the rest break and the end of the day without a fight.

## Positioning

Not a store or a feed. A parent-made gate whose job is restraint as much as fun: it recommends only three things and closes the day with one short English story.

## Operating Context

- Daily budget 40 minutes across all apps. After 20 minutes it suggests a 10-minute rest with two choices: 바로 쉬기 (rest now) and 마무리하고 쉬기 (finish this round, then rest).
- When 40 minutes are used, it offers one English story video of about 5 minutes (from English TV's pool, e.g. Storyline Online, Bluey) and then ends the day.
- Apps where "finishing" is unclear (chess puzzles, the globe) tell the child he can pick up where he left off next time; this must be true.
- Home shows three recommendations: 이어하기 (continue what he left), 자주 하는 것 (most played), 오랜만 (not played in a long while, nudged gently like Duolingo). The rest of the apps sit below.
- The old per-app home-screen icons will be removed once the hub works; the child does not yet use Safari URLs or change the iPad clock.

## Capabilities and Constraints

- All apps live under nully-hanso.github.io; each keeps its own look and world.
- Identity, play time and progress are to be managed centrally in the cloud (Supabase, not yet set up). Existing progress must be backed up before any storage change (backup step shipped 2026-12-15).
- English TV's own timer, door limits and once-a-day rule are replaced by the hub's budget.
- Undecided: exact parent controls; how 이어하기 is chosen per app.

## Brand Commitments

- Name: **틈틈의 세계** (틈 = a gap in time and a gap in space). Sister naming: 곧곳의 지구 (곧 = time, 곳 = place).
- The parent's four reasons for building these apps, used to judge every feature: **연결 (connection), 확장 (expansion), 재미 (fun), 절제 (restraint).** Fun never at the cost of restraint.
- Family apps use the Jua typeface.
- Parent's explicit direction for this surface: the interface must show exactly what to tap first; layout, hierarchy and usability before decoration; the base interface stays clean so each app's own character shows. Rejected so far: white card grid with emoji, a LEGO-town illustration, a truck time marker.

## Evidence on Hand

- Existing app art (temporary posters): chess-trainer/img/ui/pic-kingdom.webp, history-globe/design/app-icon-flow.png, kids-english-tv/assets/ (sky, curtains, valance, book). The maze has no art yet.
- Story pool: kids-english-tv/pool.json (41 English story videos of 4–7 minutes).
- No usage data yet; do not invent play statistics.

## Product Principles

1. One obvious next tap. The child should never wonder where to press.
2. Restraint is a feature: few choices, visible time, a gentle stop.
3. The hub stays quiet; each app brings its own world.
4. Never lie to the child: "you can continue later" must really continue.

## Accessibility & Inclusion

- Child reads short Korean words; sentences are hard (inferred from the conversation, not confirmed). Meaning must not depend on reading.
- Large touch targets for small fingers; landscape iPad first, parent checks on iPhone portrait too.
