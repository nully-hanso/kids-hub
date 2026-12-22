// 시간 규칙 확인: node kids-hub/shared/tt.test.mjs
import { readFileSync } from "node:fs";
import vm from "node:vm";
import assert from "node:assert/strict";

const ctx = {};
vm.runInNewContext(readFileSync(new URL("./tt.js", import.meta.url), "utf8"), ctx);
const { decide, nag } = ctx.TT_RULES;
const M = 60000, T0 = Date.UTC(2026, 11, 16, 9);

// 하루를 1분씩 흘려 보내며 아이가 늘 바로 쉬고(ask→rest), 끝나면 이야기를 보는 하루를 흉내
function day(daily) {
  const rows = [], log = [];
  let now = T0, play = null;
  for (let i = 0; i < 400; i++, now += M) {
    if (play) play.e = now;
    const s = decide({ kind: "child", daily, rows, now, grace: null });
    if (log[log.length - 1]?.[0] !== s.state) log.push([s.state, Math.round(s.used)]);
    if (s.state === "play") { if (!play) rows.push(play = { kind: "play", s: now, e: now }); continue; }
    play = null;
    if (s.state === "ask" && !s.last) rows.push({ kind: "rest", s: now });
    if (s.state === "ask" && s.last) rows.push({ kind: "story", s: now });
    if (s.state === "done") break;
  }
  return log.map(([st, u]) => `${st}${st === "play" ? "" : "@" + u}`).join(" ");
}
assert.equal(day(20), "play ask@20 done@20");
assert.equal(day(30), "play ask@20 rest@20 play ask@30 done@30");
assert.equal(day(40), "play ask@20 rest@20 play ask@40 done@40");
assert.equal(day(60), "play ask@20 rest@20 play ask@40 rest@40 play ask@60 done@60");

// 이 판 끝내고: 5분 더, 끝나면 due(바로 쉬기), 같은 경계에서 다시 묻지 않음
const rows = [{ kind: "play", s: T0, e: T0 + 20 * M }];
let s = decide({ kind: "child", daily: 40, rows, now: T0 + 20 * M, grace: null });
assert.equal(s.state, "ask"); assert.equal(s.at, 1); assert.equal(s.more, 20);
const grace = { at: 1, until: T0 + 25 * M };
assert.equal(decide({ kind: "child", daily: 40, rows, now: T0 + 22 * M, grace }).state, "play");
assert.equal(decide({ kind: "child", daily: 40, rows, now: T0 + 26 * M, grace }).state, "due");
// 쉬는 중: 남은 분, 10분 지나면 다시 놀기
rows.push({ kind: "rest", s: T0 + 26 * M });
s = decide({ kind: "child", daily: 40, rows, now: T0 + 29 * M, grace });
assert.equal(s.state, "rest"); assert.equal(s.restLeft, 7);
assert.equal(decide({ kind: "child", daily: 40, rows, now: T0 + 36 * M, grace }).state, "play");
// 마지막 경계: 더 놀기 끝나면 last, 이야기 보면 done. 기본 하루 40분
const full = [{ kind: "play", s: T0, e: T0 + 40 * M }, { kind: "rest", s: T0 - 60 * M }];
assert.equal(decide({ kind: "child", daily: null, rows: full, now: T0 + 50 * M, grace: null }).last, true);
assert.equal(decide({ kind: "child", daily: null, rows: full, now: T0 + 50 * M, grace: { at: "last", until: T0 + 45 * M } }).state, "last");
assert.equal(decide({ kind: "child", daily: null, rows: [...full, { kind: "story", s: T0 + 50 * M }], now: T0 + 51 * M }).state, "done");
// 오늘만 더 준 시간: 끝에 붙고 그 안엔 쉬기 없음, 이야기를 이미 봤으면 끝날 때 done
const rest20 = { kind: "rest", s: T0 + 20 * M };
let x = decide({ kind: "child", daily: 40, bonus: 20, rows: [{ kind: "play", s: T0, e: T0 + 20 * M }], now: T0 + 20 * M });
assert.equal(x.state, "ask"); assert.equal(x.more, 40); assert.equal(x.daily, 60);
assert.equal(decide({ kind: "child", daily: 40, bonus: 20, rows: [{ kind: "play", s: T0, e: T0 + 50 * M }, rest20], now: T0 + 50 * M }).state, "play");
x = decide({ kind: "child", daily: 40, bonus: 20, rows: [{ kind: "play", s: T0, e: T0 + 60 * M }, rest20], now: T0 + 60 * M });
assert.equal(x.state, "ask"); assert.equal(x.last, true);
const watched = [{ kind: "play", s: T0, e: T0 + 40 * M }, rest20, { kind: "story", s: T0 + 41 * M }];
assert.equal(decide({ kind: "child", daily: 40, bonus: 10, rows: watched, now: T0 + 42 * M }).state, "play");
assert.equal(decide({ kind: "child", daily: 40, bonus: 10, rows: [...watched, { kind: "play", s: T0 + 42 * M, e: T0 + 52 * M }], now: T0 + 52 * M }).state, "done");
assert.equal(decide({ kind: "child", daily: 30, rows: [{ kind: "play", s: T0, e: T0 + 20 * M }], now: T0 + 20 * M }).more, 10);
// 마지막 이야기를 끈 아이: 경계에서 묻고(nostory), 더 놀기가 끝나면 last 없이 done
x = decide({ kind: "child", daily: 40, story: false, rows: full, now: T0 + 50 * M });
assert.equal(x.state, "ask"); assert.equal(x.nostory, true);
assert.equal(decide({ kind: "child", daily: 40, story: false, rows: full, now: T0 + 50 * M, grace: { at: "last", until: T0 + 45 * M } }).state, "done");
assert.equal(decide({ kind: "child", daily: 40, story: false, rows: [{ kind: "play", s: T0, e: T0 + 20 * M }], now: T0 + 20 * M }).nostory, false); // 쉬는 경계는 그대로
// 열린 줄(e 없음)은 지금까지로 셈
assert.equal(decide({ kind: "child", daily: 40, rows: [{ kind: "play", s: T0 }], now: T0 + 12 * M }).used, 12);
// 어른은 막지 않음
assert.equal(decide({ kind: "parent", daily: null, rows: full, now: T0 + 50 * M }).state, "play");

// 어른 25분 알림: 이어서 25분이면 알림, 계속하기 뒤 25분 더, 5분 넘게 쉬면 처음부터
const a = [{ kind: "play", s: T0, e: T0 + 10 * M }, { kind: "play", s: T0 + 12 * M, e: T0 + 27 * M }];
assert.equal(nag({ rows: a, now: T0 + 26 * M }).due, false);
let n = nag({ rows: a, now: T0 + 27 * M });
assert.equal(n.due, true); assert.equal(n.cont, 25);
const ack = { start: n.start, at: n.cont };
a[1].e = T0 + 51 * M;
assert.equal(nag({ rows: a, now: T0 + 51 * M, ack }).due, false);
a[1].e = T0 + 52 * M;
assert.equal(nag({ rows: a, now: T0 + 52 * M, ack }).due, true);
assert.equal(nag({ rows: a, now: T0 + 60 * M, ack }).due, false); // 8분째 안 놀면 쉰 것
const b = [{ kind: "play", s: T0, e: T0 + 20 * M }, { kind: "play", s: T0 + 30 * M, e: T0 + 50 * M }];
assert.equal(nag({ rows: b, now: T0 + 50 * M }).due, false); // 10분 쉬었으니 20분째

console.log("tt rules ok");

// 누름 세기: 바뀐 것만 보내고, 30일 넘은 것은 버림
{
  const { tapDue, tapPrune } = ctx.TT_RULES;
  const k = (d, l) => ["p1", d, "chess", "index.html", l].join("\t");
  const taps = { [k("2026-12-16", "퍼즐")]: 3, [k("2026-12-16", "레슨")]: 1, [k("2026-10-01", "대국")]: 9 };
  const sent = { [k("2026-12-16", "퍼즐")]: 3, [k("2026-12-16", "레슨")]: 0 };
  assert.equal(JSON.stringify(tapDue(taps, sent, "2026-11-16")), JSON.stringify([[k("2026-12-16", "레슨"), 1]]));
  assert.equal(Object.keys(tapPrune(taps, "2026-11-16")).length, 2);
}
console.log("tap rules ok");
{
  const { barMove } = ctx.TT_RULES;
  assert.equal(barMove(0, 40), "show");      // 맨 위 근처는 늘 보임
  assert.equal(barMove(200, 220), "hide");   // 내리면 숨김
  assert.equal(barMove(220, 200), "show");   // 올리면 보임
  assert.equal(barMove(200, 205), null);     // 조금 흔들린 건 무시
}
console.log("bar rules ok");
{
  const { tourSpot } = ctx.TT_RULES, v = { w: 1180, h: 820 }, b = { w: 400, h: 200 };
  const inside = s => s.x >= 0 && s.y >= 0 && s.x + b.w <= v.w && s.y + b.h <= v.h;
  assert.equal(tourSpot({ x: 700, y: 100, w: 100, h: 64 }, b, v).y, 182);        // 아래에 자리가 있으면 아래
  assert.equal(tourSpot({ x: 700, y: 700, w: 100, h: 64 }, b, v).y, 482);        // 없으면 위
  assert.equal(tourSpot({ x: 18, y: 114, w: 694, h: 694 }, b, v).x, 730);        // 큰 체스판이면 오른쪽
  assert.ok(inside(tourSpot({ x: 0, y: 0, w: 1180, h: 820 }, b, v)));            // 화면을 다 덮어도 화면 안
  assert.ok(inside(tourSpot({ x: 1150, y: 0, w: 30, h: 30 }, b, v)));            // 구석이어도 화면 안
}
console.log("tour rules ok");
