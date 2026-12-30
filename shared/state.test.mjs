// 사람마다 진도(바꿔 끼우기·주인·주인 없는 자료·서버와 견주기·백업 가져오기) 확인: node kids-hub/shared/state.test.mjs
import { readFileSync } from "node:fs";
import vm from "node:vm";
import assert from "node:assert/strict";

const ctx = {};
vm.runInNewContext(readFileSync(new URL("./tt.js", import.meta.url), "utf8"), ctx);
const { claim, keep, plan, hash, grab, fromBackup, chessPeople, clean, packAll, unpack, restoreWith, MAX_APP, MAX_FILE } = ctx.TT_RULES;

class Fake { // localStorage 흉내
  constructor(o = {}) { this.m = new Map(Object.entries(o)); }
  get length() { return this.m.size; }
  key(i) { return [...this.m.keys()][i] ?? null; }
  getItem(k) { return this.m.has(k) ? this.m.get(k) : null; }
  setItem(k, v) { this.m.set(k, String(v)); }
  removeItem(k) { this.m.delete(k); }
  obj() { return Object.fromEntries(this.m); }
}
const eq = (a, b) => assert.deepEqual(JSON.parse(JSON.stringify(a)), b); // vm 안 객체라 한 번 풀어서
const J = JSON.stringify, P = (s, k) => JSON.parse(s.getItem(k));

// 1. 3단계 전 자료(주인 없음): 아무에게도 주지 않고 tt.orphan으로, 다른 앱 칸·tt 칸은 그대로
let s = new Fake({ "chess.u.p1.path": "[1]", "chess.mute": "true", "hg-quiz": "{}", "tt.profile": "{}", "prog": "{}" });
assert.equal(claim(s, "chess", "A", 1), null);
eq(P(s, "tt.orphan.chess").data, { "chess.u.p1.path": "[1]", "chess.mute": "true" });
assert.equal(s.getItem("chess.mute"), null);
assert.equal(s.getItem("hg-quiz"), "{}"); assert.equal(s.getItem("prog"), "{}"); assert.equal(s.getItem("tt.profile"), "{}");
assert.equal(s.getItem("tt.owner.chess"), "A");

// 2. A가 놀고 → B로 바꾸면 A 것은 보관함, B는 빈 칸에서 → 다시 A면 A 것이 그대로 돌아옴
s.setItem("chess.u.p1.path", "[A]");
s.setItem("tt.synced.chess", J({ at: 5, h: "x" }));
assert.equal(claim(s, "chess", "B", 2), "A");
eq(P(s, "tt.stash.A.chess"), { data: { "chess.u.p1.path": "[A]" }, at: 5, h: "x" });
eq(grab(s, "chess"), {});
s.setItem("chess.u.p1.path", "[B]");
claim(s, "chess", "A", 3);
eq(grab(s, "chess"), { "chess.u.p1.path": "[A]" });
eq(P(s, "tt.synced.chess"), { at: 5, h: "x" });
assert.equal(s.getItem("tt.stash.A.chess"), null);
eq(P(s, "tt.stash.B.chess").data, { "chess.u.p1.path": "[B]" });
assert.equal(claim(s, "chess", "A", 4), "A"); // 같은 사람: 아무것도 안 바꿈
eq(grab(s, "chess"), { "chess.u.p1.path": "[A]" });
// 두 번째 주인 없는 자료는 덮어쓰지 않고 따로
s.removeItem("tt.owner.chess"); claim(s, "chess", "A", 9);
assert.ok(s.getItem("tt.orphan.chess.9")); assert.ok(s.getItem("tt.orphan.chess"));

// 기덕쿵(rhythm): teumtak- 칸만 사람마다 바꿔 끼움(다른 앱 칸은 그대로)
s = new Fake({ "tt.owner.rhythm": "A", "teumtak-5": "A's", "maze-people": "m" });
claim(s, "rhythm", "B", 1);
assert.equal(s.getItem("teumtak-5"), null); assert.equal(s.getItem("maze-people"), "m");
claim(s, "rhythm", "A", 2);
assert.equal(s.getItem("teumtak-5"), "A's");

// 3. 서버에서 받아 둔 자료(tt.pending): 같은 사람일 때만 넣고, 늘 지움
s = new Fake({ "tt.owner.maze": "A", "maze-people": "old", "tt.pending.maze": J({ pid: "A", data: { "maze-people": "new" }, at: 70 }) });
claim(s, "maze", "A", 1);
assert.equal(s.getItem("maze-people"), "new");
eq(P(s, "tt.synced.maze"), { at: 70, h: hash({ "maze-people": "new" }) });
assert.equal(s.getItem("tt.pending.maze"), null);
s.setItem("tt.pending.maze", J({ pid: "B", data: { "maze-people": "B's" }, at: 80 }));
claim(s, "maze", "A", 2);
assert.equal(s.getItem("maze-people"), "new");

// 4. 서버와 견주기
const d = { prog: "1" }, h = hash(d);
assert.equal(plan({ meta: { at: 10, h }, row: { data: { prog: "2" }, at: 20 }, data: d }), "pull");
assert.equal(plan({ meta: { at: 10, h: "old" }, row: { data: d, at: 20 }, data: d }), "mark");
assert.equal(plan({ meta: { at: 20, h: "old" }, row: { data: {}, at: 20 }, data: d }), "push");
assert.equal(plan({ meta: { at: 20, h }, row: { data: {}, at: 20 }, data: d }), "none");
assert.equal(plan({ meta: {}, row: null, data: {} }), "none"); // 새 사람 빈 칸은 안 올림
assert.equal(plan({ meta: {}, row: null, data: d }), "push");
// 화면을 떠날 때 keepalive로 보냄(sent, 서버 시각 모름): 그대로 다시 열면 none, 몰라도 mark. 그 뒤 더 놀았으면 pull이 아니라 push
assert.equal(plan({ meta: { at: 10, h: "old", sent: h }, row: { data: d, at: 20 }, data: d }), "none");
assert.equal(plan({ meta: { at: 10, h: "old", sent: h }, row: { data: d, at: 20 }, data: { prog: "3" } }), "push");
assert.equal(plan({ meta: { at: 10, h: "old" }, row: { data: d, at: 20 }, data: { prog: "3" } }), "pull"); // sent가 없으면 다른 기기 것으로 봄
assert.equal(plan({ meta: { at: 10, h: "old", sent: "zz" }, row: { data: d, at: 20 }, data: { prog: "3" } }), "pull"); // 보낸 것이 안 들어감
// iPhone: 첫 번째 보낸 것만 서버에 들어가고 두 번째는 빠짐 → 내 옛 자료로 덮지(pull) 말고 지금 것을 올림(push)
assert.equal(plan({ meta: { at: 10, h: "old", sent: [h, "zz"] }, row: { data: d, at: 20 }, data: { prog: "3" } }), "push");
assert.equal(plan({ meta: { at: 10, h: "old", sent: ["zz"] }, row: { data: d, at: 20 }, data: { prog: "3" } }), "pull"); // 다른 기기 것은 그대로 받음

// 4-1. 덮기 전에 못 올린 자료는 tt.keep에 하나(덮어씀). 올린 그대로거나 비었으면 남기지 않음
s = new Fake();
keep(s, "A", "maze", { data: d, h }, 1); assert.equal(s.getItem("tt.keep.A.maze"), null);
keep(s, "A", "maze", { data: {}, h: "" }, 1); assert.equal(s.getItem("tt.keep.A.maze"), null);
keep(s, "A", "maze", { data: { "maze-people": "1" }, h }, 5);
keep(s, "A", "maze", { data: { "maze-people": "2" }, h }, 6);
eq(P(s, "tt.keep.A.maze"), { data: { "maze-people": "2" }, at: 6 });

// 4-2. 다른 스크립트가 Storage.prototype을 덮어써도(지구본 어른 테스트: hg… → hg…~test) 진짜 칸을 바꿔 끼움
class Storage extends Fake {}
const ctx2 = { Storage };
vm.runInNewContext(readFileSync(new URL("./tt.js", import.meta.url), "utf8"), ctx2);
const raw = Storage.prototype.getItem;
Storage.prototype.getItem = function (k) { return raw.call(this, k.startsWith("hg") ? k + "~test" : k); };
Storage.prototype.setItem = () => { throw new Error("덮어쓴 setItem을 씀"); };
s = new Storage({ "tt.owner.globe": "A", "hg-quiz": "A's", "hg-quiz~test": "test", "tt.stash.B.globe": J({ data: { "hg-quiz": "B's" }, at: 3, h: "b" }) });
const ss = new Storage({ "hg-view": "x", "tt.picked": "1" });
ctx2.TT_RULES.claim(s, "globe", "B", 1, ss);
assert.equal(s.m.get("hg-quiz"), "B's");
eq(JSON.parse(s.m.get("tt.stash.A.globe")).data, { "hg-quiz": "A's", "hg-quiz~test": "test" });
eq(ss.obj(), { "tt.picked": "1" }); // 사람이 바뀌면 지구본 보던 자리(sessionStorage hg…)는 지움

// 5. 칸 목록·믿을 수 없는 자료
eq(clean("english-tv", { prog: "1", "chess.mute": "x", tt: "y" }), { prog: "1" });
assert.equal(clean("english-tv", { prog: 1 }), null);
assert.equal(clean("nope", {}), null);
assert.equal(clean("globe", []), null);
eq(clean("globe", { "hg-quiz": "a", "hg.cards.v1": "b", "hg-quiz~test": "c", "chess.x": "d" }), { "hg-quiz": "a", "hg.cards.v1": "b", "hg-quiz~test": "c" });

// 6. 백업 가져오기: 체스는 고른 체스 안 프로필 하나만, 이름은 틈틈의 세계 이름
const chess = { app: "chess", data: {
  "chess.profiles": J([{ id: "p1", name: "나", emoji: "" }, { id: "k9", name: "아이1", emoji: "🦊" }]), "chess.current": J("p1"),
  "chess.mute": "true", "chess.u.p1.path": "[1]", "chess.u.k9.path": "[9]", "chess.u.k9.badges": "[]", "hg-quiz": "{}" } };
eq(chessPeople(chess.data).map(p => p.name), ["나", "아이1"]);
const r = fromBackup(chess, { name: "아이하나", chessId: "k9" });
eq(Object.keys(r.data).sort(), ["chess.current", "chess.mute", "chess.profiles", "chess.u.k9.badges", "chess.u.k9.path"]);
eq(JSON.parse(r.data["chess.profiles"]), [{ id: "k9", name: "아이하나", emoji: "🦊" }]);
assert.equal(JSON.parse(r.data["chess.current"]), "k9");
assert.equal(fromBackup(chess, { chessId: "zz" }), null);
eq(fromBackup({ app: "english-tv", data: { prog: "1", "chess.mute": "1" } }).data, { prog: "1" });
assert.equal(fromBackup({ app: "english-tv", data: { other: "1" } }), null);
assert.equal(fromBackup({ app: "evil", data: { prog: "1" } }), null);

// 7. 한 사람 모든 앱 백업: 저장 → 가져오기가 같은 진도로. 진도와 이름만
const server = {
  chess: { data: { "chess.profiles": J([{ id: "k9", name: "아이1" }]), "chess.current": J("k9"), "chess.u.k9.path": "[9]" }, at: 1 },
  globe: { data: { "hg-quiz": "{\"a\":1}" }, at: 2 }, maze: { data: { "maze-people": "[]" }, at: 3 },
  rhythm: { data: { "teumtak-stars": "12" }, at: 4 }, "english-tv": { data: { prog: "5", basket: "[]" }, at: 5 } };
const pk = await packAll("아이1", async app => server[app] ?? null, Date.UTC(2026, 11, 27));
eq(pk.failed, []);
eq(Object.keys(pk.file).sort(), ["apps", "kind", "name", "savedAt", "v"]);
assert.equal(pk.file.savedAt, "2026-12-27T00:00:00.000Z");
const back = unpack(JSON.parse(J(pk.file)));
eq(back.bad, []); assert.equal(back.name, "아이1");
for (const app in server) eq(fromBackup({ app, data: back.apps[app] }, { name: "아이1", chessId: "k9" }).data, server[app].data);
// 진도 없는 앱은 빠지고, 못 읽은 앱(undefined)·이상한 서버 줄이 하나라도 있으면 파일을 만들지 않음
eq(Object.keys((await packAll("아이2", async app => app === "maze" ? server.maze : null, 0)).file.apps), ["maze"]);
const half = await packAll("아이1", async app => app === "globe" ? undefined : server[app], 0);
eq(half.failed, ["globe"]); assert.equal(half.file, undefined);
eq((await packAll("아이1", async app => { if (app === "maze") throw new Error("net"); return server[app]; }, 0)).failed, ["maze"]);
eq((await packAll("아이1", async app => app === "rhythm" ? { data: { "teumtak-stars": 3 } } : server[app], 0)).failed, ["rhythm"]);
// 예전 앱 하나짜리 진도백업-*.json도 받음
const oldFile = unpack({ app: "maze", savedAt: "2026-12-01T00:00:00Z", data: { "maze-people": "[1]", "chess.mute": "1" } });
eq(oldFile.apps, { maze: { "maze-people": "[1]" } }); eq(oldFile.bad, []); assert.equal(oldFile.name, "");
// 깨진 파일: 아님(null). 일부 앱만 이상하면 그 앱만 빼고 bad로 알림
for (const x of [null, "x", 3, [], {}, { kind: "teumteum-backup" }, { kind: "teumteum-backup", apps: [] }, { kind: "teumteum-backup", apps: { maze: { "maze-people": 1 } } }, { app: "evil", data: { prog: "1" } }, { app: "maze", data: "x" }])
  assert.equal(unpack(x), null, J(x));
const mixed = unpack({ kind: "teumteum-backup", apps: { maze: { "maze-people": "[]" }, globe: { "hg-quiz": 7 }, evil: { x: "1" } } });
eq(Object.keys(mixed.apps), ["maze"]); eq(mixed.bad, ["globe", "evil"]);

// 8. 크기: 저장이 만든 파일은 늘 가져올 수 있음. 다섯 앱이 모두 한도 가까이, 한글·이모지·따옴표 투성이여도
{
  const fill = (key, unit) => { const room = MAX_APP - J({ [key]: "" }).length; return { [key]: unit.repeat(Math.floor(room / J(unit).slice(1, -1).length)) }; };
  const units = { chess: "한", globe: "🦊", maze: "\"", rhythm: "기덕쿵", "english-tv": "가" };
  const keys = { chess: "chess.u.k9.path", globe: "hg-quiz", maze: "maze-people", rhythm: "teumtak-stars", "english-tv": "prog" };
  const rows = Object.fromEntries(Object.keys(keys).map(a => [a, { data: fill(keys[a], units[a]) }]));
  for (const a in rows) assert.ok(J(rows[a].data).length <= MAX_APP && J(rows[a].data).length > MAX_APP - 10, a);
  const full = await packAll("아이1", async a => rows[a], 0);
  eq(full.failed, []); eq(full.big, []);
  const bytes = Buffer.byteLength(J(full.file));
  assert.ok(bytes > 2e6 * 2 && bytes <= MAX_FILE, `파일 ${bytes} > 한도 ${MAX_FILE}`);
  const again = unpack(JSON.parse(J(full.file)));
  for (const a in rows) assert.ok(J(again.apps[a]).length <= MAX_APP, a); // 가져오기의 앱별 검사도 통과
  // 앱 하나가 한도를 넘으면 가져올 수 없는 파일을 만들지 않고 big으로 알림
  const over = await packAll("아이1", async a => a === "maze" ? { data: { "maze-people": "x".repeat(MAX_APP) } } : rows[a], 0);
  eq(over.big, ["maze"]); assert.equal(over.file, undefined);
}

// 9. 가져오기: 앞 진도를 먼저 tt.undo에 쓰고 확인한 뒤에 덮음
{
  const db = { maze: { data: { "maze-people": "old" } }, rhythm: null, globe: { data: { "hg-quiz": "g0" } } };
  const log = [];
  const get = async a => (log.push("get " + a), a === "chess" ? undefined : db[a]);
  const put = async (a, d) => { log.push("put " + a); if (a === "globe") return 0; db[a] = { data: d }; return 5; };
  const s = new Fake({ "tt.undo": J({ pid: "old" }) });
  const res = await restoreWith(s, { pid: "A", name: "아이1", apps: { maze: { "maze-people": "new" }, rhythm: { "teumtak-stars": "9" }, globe: { "hg-quiz": "g1" }, chess: { "chess.mute": "1" } } }, get, put, 7);
  eq(res, { ok: ["maze", "rhythm"], failed: ["chess", "globe"] });
  assert.ok(log.indexOf("put maze") > log.lastIndexOf("get chess"), "모두 읽은 뒤에 덮음");
  eq(P(s, "tt.undo"), { pid: "A", name: "아이1", at: 7, apps: { maze: { "maze-people": "old" }, rhythm: {} } }); // 못 덮은 globe·못 읽은 chess는 뺌
  // 되돌리기 자료를 못 쓰면(저장 공간 꽉 참) 아무것도 덮지 않고, 그 전 tt.undo도 그대로
  class Full extends Fake { setItem(k, v) { if (k === "tt.undo") throw new Error("QuotaExceededError"); super.setItem(k, v); } }
  class Silent extends Fake { setItem(k, v) { if (k !== "tt.undo") super.setItem(k, v); } } // 오류 없이 안 써짐
  for (const S2 of [Full, Silent]) {
    const s2 = new S2({ "tt.undo": J({ pid: "old" }) }), puts = [];
    const r2 = await restoreWith(s2, { pid: "A", name: "아이1", apps: { maze: { "maze-people": "x" } } }, async () => db.maze, async a => (puts.push(a), 5), 8);
    eq(r2, { ok: [], failed: ["maze"], noUndo: true }); eq(puts, []); eq(P(s2, "tt.undo"), { pid: "old" });
  }
  // 하나도 못 덮으면(서버 오류) 그 전 tt.undo를 잃지 않음. 그 전 것이 없었으면 없는 채로
  const s3 = new Fake({ "tt.undo": J({ pid: "old" }) });
  eq(await restoreWith(s3, { pid: "A", name: "아이1", apps: { maze: {} } }, async () => null, async () => 0, 9), { ok: [], failed: ["maze"] });
  eq(P(s3, "tt.undo"), { pid: "old" });
  const s4 = new Fake();
  await restoreWith(s4, { pid: "A", name: "아이1", apps: { maze: {} } }, async () => null, async () => { throw new Error("net"); }, 9);
  assert.equal(s4.getItem("tt.undo"), null);
  // 하나도 못 읽으면 덮지도, tt.undo를 건드리지도 않음
  const s5 = new Fake({ "tt.undo": J({ pid: "old" }) });
  eq(await restoreWith(s5, { pid: "A", name: "아이1", apps: { maze: {} } }, async () => undefined, async () => 5, 9), { ok: [], failed: ["maze"] });
  eq(P(s5, "tt.undo"), { pid: "old" });
}

console.log("state ok");
