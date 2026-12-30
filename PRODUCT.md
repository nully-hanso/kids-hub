# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Stack

static HTML/CSS/JS (no framework): `index.html` is the front door, `taps.html` shows tap counts, `shared/` is used by every app. Hosted on GitHub Pages under nully-hanso.github.io, with Supabase for the family login, profiles, progress and play log.

## Users

- **Child (primary):** uses the iPad alone, in landscape. The child picks what to play and taps in without help.
- **Parent:** reviews and adjusts on both iPad and iPhone. The parent area (엄마 아빠) and adult profiles open with a 6-digit passcode.

## Product Purpose

틈틈의 세계 is the single front door to the family's apps: 신중한 체스 (chess), 곧곳의 역사 (world-history globe), 영+튜브 and 아침 극장 (two entrances to one English TV app), 선택해 미로 (maze), 기덕쿵 (rhythm game) and 얀의 물감 (coloring). It keeps one set of rules for all of them: a daily play budget, a nudge to rest, and a calm ending.

Goal: it is clear at a glance what to tap and how much play is left, and the rest break and the end of the day feel calm.

## Positioning

Not a store or a feed. A parent-made gate whose job is restraint as much as fun: it recommends only three things and, unless the parent turns it off, closes the day with one short English story.

## Operating Context

- Daily budget: 40 minutes across all apps by default, set per child. After 20 minutes it suggests a 10-minute rest with two choices: 바로 쉬기 (rest now) and 이 판 끝내고 (finish this round, up to 5 more minutes, then rest).
- When the budget is used up, it offers one English story video of 5 to 7 minutes from a short fixed list in `index.html`, then shows 오늘은 여기까지 and returns to the profile picker. The story can be turned off per child; then the day ends without it.
- Adults have no limit; they get a suggestion to rest after every 25 minutes of continuous play.
- "You can continue later" is shown only for the apps marked as resumable in `shared/tt.js` (now chess and the globe).
- Home shows three recommendations: first the last app played, if that was today or yesterday and it is resumable, otherwise the most played one; then the most played of the rest; then the one not played for the longest time (all from the last 14 days of play). The other apps sit below.

## Capabilities and Constraints

- All apps live under nully-hanso.github.io; each keeps its own look and world.
- One family login with several profiles. Play time and progress are kept per profile, on the device and in Supabase. If the server or internet is unavailable, play continues on the device's own record.
- Coloring pictures stay on the device only; they are not in the server progress or the backup file. The parent area can export them to the photo library.
- Parent area: profiles, today's play log, extra minutes for today only (10, 20 or 30, on that device), backup and restore, tap counts, background music, passcode.
- Back up existing progress before any change to how it is stored.

## Brand Commitments

- Name: **틈틈의 세계** (틈 = a gap in time and a gap in space). Sister naming: 곧곳의 역사 (곧 = time, 곳 = place).
- The parent's four reasons for building these apps, used to judge every feature: **연결 (connection), 확장 (expansion), 재미 (fun), 절제 (restraint).** Fun never at the cost of restraint.
- Korean typefaces: Jua for buttons, titles and short labels; Pretendard for text meant to be read.
- Parent's explicit direction for this surface: the interface must show exactly what to tap first; layout, hierarchy and usability before decoration; the base interface stays clean so each app's own character shows. Rejected so far: white card grid with emoji, a toy-town illustration, a vehicle-shaped time marker.

## Evidence on Hand

- App posters: `img/posters/`. Profile pictures: `img/avatars/`.
- Play log and tap counts are collected in Supabase (`play_log`, `tap_count`). Do not invent play statistics.

## Product Principles

1. One obvious next tap. The child should never wonder where to press.
2. Restraint is a feature: few choices, visible time, a gentle stop.
3. The hub stays quiet; each app brings its own world.
4. Never lie to the child: "you can continue later" must really continue.

## Accessibility & Inclusion

- Keep on-screen text short. Meaning must not depend on reading.
- Large touch targets for small fingers; landscape iPad first, parent checks on iPhone portrait too.
