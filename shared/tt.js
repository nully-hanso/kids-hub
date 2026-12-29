/* 틈틈의 세계: 시간 지키기. 모든 앱이 이 파일 하나를 씀: <head>에 defer 없이 <script src="/kids-hub/shared/tt.js"></script> (앱이 진도를 읽기 전에 사람마다 칸을 바꿔 끼워야 해서)
   아이: 20분 놀고 10분 쉬기, 하루 시간을 다 쓰면 마지막 이야기 하나, 그다음은 오늘은 여기까지.
   어른: 제한 없음, 25분 이어서 놀면 쉬어 가자고 한 번 알려 줌.
   진도: 앱마다 localStorage 칸을 지금 사람 것으로 바꿔 끼우고 app_state(사람×앱 한 줄)와 맞춤. node kids-hub/shared/state.test.mjs
   기록: 이 기기에서 생긴 기록은 localStorage tt.queue에 먼저 쓰고(인터넷이 없어도 셈) play_log로 보냄.
   잘 안 될 때는 열어 둠(fail open): 서버·인터넷이 안 돼도 기기 기록으로만 세고, 오류로 아이를 막지 않음.
   localhost에서만: ?mock=1|parent (가짜 프로필, 서버 안 씀), ?ttfake=분 ?ttrest=분전 ?ttrests=횟수 ?ttstory=1 ?ttgrace=on|used */
(function () {
  // 다른 스크립트가 Storage.prototype을 덮어써도(예: 세계사 지구본 어른 테스트) 진도는 진짜 칸으로 읽고 씀. 그래서 맨 먼저 잡아 둠
  const SP = typeof Storage === "undefined" ? null : Storage.prototype;
  const RAW = SP && { getItem: SP.getItem, setItem: SP.setItem, removeItem: SP.removeItem, key: SP.key };
  const S = (s, m, ...a) => (RAW && s instanceof Storage ? RAW[m] : s[m]).apply(s, a); // node 시험의 가짜 저장소는 자기 것
  // 틈틈의 세계 색: 입구(index.html :root)와 같은 값. 앱 안 껍데기(문·덮개)는 이것만 씀
  const C = { bg: "#141A2A", ink: "#F3E9D6", dim: "#B3AC9F", track: "#2A3350", well: "#1C2438" };
  const MIN = 60000, BLOCK = 20, REST = 10, GRACE = 5, NAG = 25, GAP = 5;

  // ── 규칙: 순수 함수. node kids-hub/shared/tt.test.mjs 로 확인 ──
  // rows: 오늘 기록 [{kind:'play'|'rest'|'story', s, e}] (ms, e 없으면 지금까지). grace: {at, until} "이 판 끝내고"
  // state: play | ask(경계에서 물어봄) | due(더 놀기 5분 끝, 바로 쉬기 시작) | rest | last(이야기 볼 차례) | done
  function decide({ kind, daily, bonus, story, rows, now, grace }) {
    const of = k => rows.filter(r => r.kind === k);
    const used = of("play").reduce((t, r) => t + Math.max(0, Math.min(r.e ?? now, now) - r.s), 0) / MIN;
    if (kind !== "child") return { state: "play", used };
    // bonus: 어른이 엄마 아빠 탭에서 오늘만 더 준 분. 끝에 붙고, 그 안에는 쉬는 시간이 없음. 이야기를 이미 봤으면 끝날 때 바로 done
    const D = daily ?? 40, T = D + (bonus || 0), base = { used, daily: T, left: Math.max(0, T - used) };
    const rests = of("rest").map(r => r.s).sort((a, b) => a - b), lastRest = rests[rests.length - 1];
    if (lastRest != null && now < lastRest + REST * MIN) return { ...base, state: "rest", restLeft: (lastRest + REST * MIN - now) / MIN };
    const R = Math.max(1, Math.ceil(D / BLOCK)) - 1, cap = u => Math.min(Math.floor(u / BLOCK), R), need = cap(used); // 쉬는 경계 수, 지나온 것
    // 쉰 횟수: 쉬기 줄 + 경계를 지난 뒤 10분 넘게 안 논 틈(화면을 끈 시간 등, 적지 않고 셈). 한 틈은 한 번만
    let done = 0, u = 0, end = -Infinity, rested = false; // u: ms로 더함(used와 같은 셈)
    const gap = t => { if (!rested && cap(u / MIN) > done && t - end >= REST * MIN) { done++; rested = true; } };
    for (const r of rows.filter(r => r.kind !== "story").sort((a, b) => a.s - b.s)) {
      if (r.kind === "rest") { done++; rested = true; continue; }
      gap(r.s); const e = Math.min(r.e ?? now, now); u += Math.max(0, e - r.s); end = Math.max(end, e); rested = false;
    }
    gap(now);
    let at; // 지금 걸린 경계: "last" 또는 몇 번째 쉬기
    if (used >= T) { if (of("story").length) return { ...base, state: "done" }; at = "last"; }
    else if (done < need) { at = need; base.restFrom = Math.min(end, now); } // 쉬기는 마지막 놀이가 끝난 때부터
    else return { ...base, state: "play" };
    const until = grace && grace.at === at ? grace.until : 0;
    if (until > now) return { ...base, state: "play", at, graceLeft: (until - now) / MIN };
    const nostory = story === false; // 엄마 아빠가 마지막 이야기를 끈 아이: 이야기 없이 바로 끝
    if (until) return { ...base, state: at !== "last" ? "due" : nostory ? "done" : "last", at };
    return { ...base, state: "ask", at, last: at === "last", nostory: at === "last" && nostory, more: at === "last" ? 0 : at < R ? BLOCK : T - at * BLOCK };
  }
  // 어른: 5분 넘게 쉰 적 없이 이어진 놀이 시간. ack = {start, at} 마지막으로 "계속하기"를 누른 때
  function nag({ rows, now, ack }) {
    let start = null, cont = 0, prev = -Infinity;
    for (const r of rows.filter(r => r.kind === "play").sort((a, b) => a.s - b.s)) {
      const e = Math.min(r.e ?? now, now);
      if (r.s - prev > GAP * MIN) { start = r.s; cont = 0; }
      cont += Math.max(0, e - r.s); prev = Math.max(prev, e);
    }
    if (now - prev > GAP * MIN) { start = null; cont = 0; }
    cont /= MIN;
    const from = ack && ack.start === start ? ack.at : 0;
    return { cont, start, due: start != null && cont - from >= NAG };
  }

  // ── 사람마다 진도: 앱의 localStorage 칸이 누구 것인지(tt.owner.<앱>) 적어 두고, 사람이 바뀌면 바꿔 끼움 ──
  // 같은 주소(nully-hanso.github.io)라 모든 앱이 localStorage 하나를 같이 씀. 앱마다 자기 칸만 옮김.
  // 칸 목록: 각 앱 코드가 쓰는 이름 (backup.js는 전부를 저장해서 목록이 없음)
  const TV = ["basket", "prog", "history", "sprog", "ptab", "quits", "timerEnd", "timeUp", "timerMin", "mode", "timerStart", "pausedLeft", "used"];
  const OWNS = { chess: k => k.startsWith("chess."), globe: k => k.startsWith("hg"), maze: k => k.startsWith("maze-"), rhythm: k => k.startsWith("teumtak-"), "english-tv": k => TV.includes(k) };
  const jget = (s, k) => { try { return JSON.parse(S(s, "getItem", k)); } catch { return null; } };
  const keysOf = (s, app, has = OWNS[app]) => { const o = []; for (let i = 0; i < s.length; i++) { const k = S(s, "key", i); if (has(k)) o.push(k); } return o; };
  const grab = (s, app) => Object.fromEntries(keysOf(s, app).map(k => [k, S(s, "getItem", k)]));
  const put = (s, app, data) => { keysOf(s, app).forEach(k => S(s, "removeItem", k)); for (const k in data) S(s, "setItem", k, data[k]); };
  const hash = d => { const t = JSON.stringify(Object.keys(d).sort().map(k => [k, d[k]])); let h = 5381; for (let i = 0; i < t.length; i++) h = (h * 33 ^ t.charCodeAt(i)) >>> 0; return h.toString(36); };
  // 믿을 수 없는 자료(서버·파일)에서 이 앱 칸만, 글자 값만
  function clean(app, data) {
    if (!OWNS[app] || !data || typeof data !== "object" || Array.isArray(data)) return null;
    const out = {};
    for (const k in data) { if (typeof data[k] !== "string") return null; if (OWNS[app](k)) out[k] = data[k]; }
    return out;
  }
  // 앱을 열 때 앱이 읽기 전에(동기). 칸을 지금 사람(pid) 것으로 바꿈. 지운 자료는 없음: 다른 사람 것은 보관함(stash)으로,
  // 주인 없는 예전 자료(3단계 전)는 tt.orphan.<앱>으로. 서버에서 받아 둔 새 자료(tt.pending)가 있으면 여기서 넣음
  // ss(sessionStorage)를 주면 사람이 바뀔 때 지구본의 보던 자리(hg…)도 지움
  function claim(s, app, pid, now, ss) {
    const owner = S(s, "getItem", "tt.owner." + app), meta = jget(s, "tt.synced." + app) || {};
    if (owner !== pid) {
      const cur = grab(s, app);
      if (owner) S(s, "setItem", `tt.stash.${owner}.${app}`, JSON.stringify({ data: cur, at: meta.at || 0, h: meta.h || "" }));
      else if (Object.keys(cur).length) S(s, "setItem", "tt.orphan." + app + (S(s, "getItem", "tt.orphan." + app) == null ? "" : "." + now), JSON.stringify({ data: cur, savedAt: now }));
      const mine = jget(s, `tt.stash.${pid}.${app}`) || { data: {}, at: 0, h: "" };
      put(s, app, mine.data);
      S(s, "setItem", "tt.synced." + app, JSON.stringify({ at: mine.at, h: mine.h }));
      S(s, "setItem", "tt.owner." + app, pid);
      S(s, "removeItem", `tt.stash.${pid}.${app}`);
      if (ss) keysOf(ss, app, k => k.startsWith("hg")).forEach(k => S(ss, "removeItem", k));
    }
    const pend = jget(s, "tt.pending." + app);
    if (pend && pend.pid === pid) { put(s, app, pend.data); S(s, "setItem", "tt.synced." + app, JSON.stringify({ at: pend.at, h: hash(pend.data) })); }
    S(s, "removeItem", "tt.pending." + app);
    return owner;
  }
  // 받은 자료로 덮기 전에: 아직 못 올린 기기 자료(box = {data, h})가 있으면 tt.keep.<사람>.<앱>에 하나 남김(덮어씀)
  function keep(s, pid, app, box, now) {
    if (Object.keys(box.data).length && hash(box.data) !== box.h) S(s, "setItem", `tt.keep.${pid}.${app}`, JSON.stringify({ data: box.data, at: now }));
  }
  // 서버 줄(row: {data, at} | null)과 기기 자료를 견줌: pull(서버 것이 새로움) | mark(내용이 같음) | push | none
  // meta.sent: 화면을 떠날 때 keepalive로 보낸 자료의 해시(서버 시각은 모름). 서버 줄이 그것이면 내가 올린 것
  // shortcut: last write wins if the same person plays on two devices at once (the losing device's unsent data is kept once in tt.keep), upgrade to per-key merge if it happens
  function plan({ meta, row, data }) {
    const h = hash(data);
    // sent는 최근 몇 번 보낸 것(옛 자료는 글자 하나). iPhone은 떠날 때 보낸 것이 자주 빠져서, 앞에 보낸 것이 서버에 남아도 내 것으로 알아봄
    const sent = [].concat(meta.sent || []);
    if (row && row.at > (meta.at || 0) && sent.includes(hash(row.data))) meta = { at: row.at, h: hash(row.data) };
    if (row && row.at > (meta.at || 0)) return hash(row.data) === h ? "mark" : "pull";
    if (h === meta.h || (!row && !meta.at && !Object.keys(data).length)) return "none";
    return "push";
  }
  // 백업 파일(backup.js가 만든 {app, savedAt, data})을 한 사람 진도로. 체스는 체스 안 프로필 하나만 남기고 이름을 바꿈
  function chessPeople(data) { try { const l = JSON.parse(data["chess.profiles"]); return Array.isArray(l) ? l.filter(p => p && typeof p.id === "string") : []; } catch { return []; } }
  function fromBackup(file, { name, chessId } = {}) {
    const data = file && clean(file.app, file.data);
    if (!data || !Object.keys(data).length) return null;
    if (file.app !== "chess") return { app: file.app, data };
    const who = chessPeople(data).find(p => p.id === chessId);
    if (!who) return null;
    const out = {};
    for (const k in data) if (!k.startsWith("chess.u.") || k.startsWith(`chess.u.${who.id}.`)) out[k] = data[k];
    out["chess.profiles"] = JSON.stringify([{ ...who, name: name || who.name }]);
    out["chess.current"] = JSON.stringify(who.id);
    return { app: "chess", data: out };
  }
  // 한 사람 모든 앱 백업 파일: {kind:"teumteum-backup", v:1, name, savedAt, apps:{앱: 진도}}. 진도와 이름만(로그인·id 없음)
  // 크기: 앱 하나는 JSON 글자 MAX_APP까지. 파일은 앱 수 × 글자 × 3(UTF-8 한 글자 최대 3바이트, 이모지는 글자 2개에 4바이트) + 여유 → 저장한 파일은 늘 가져올 수 있음
  const MAX_APP = 2e6, MAX_FILE = Object.keys(OWNS).length * MAX_APP * 3 + 1e5;
  // get(app) → {data, at} | null(진도 없음) | undefined(못 읽음). 못 읽은 앱(failed)이나 너무 큰 앱(big)이 하나라도 있으면 파일 없음
  async function packAll(name, get, now) {
    const apps = {}, failed = [], big = [];
    for (const app of Object.keys(OWNS)) {
      let row; try { row = await get(app); } catch {}
      if (row === undefined) { failed.push(app); continue; }
      const d = row && clean(app, row.data);
      if (row && !d) { failed.push(app); continue; }
      if (d && JSON.stringify(d).length > MAX_APP) { big.push(app); continue; }
      if (d && Object.keys(d).length) apps[app] = d;
    }
    return failed.length || big.length ? { failed, big } : { failed, big, file: { kind: "teumteum-backup", v: 1, name, savedAt: new Date(now).toISOString(), apps } };
  }
  // 새 파일과 예전 앱 하나짜리(진도백업-*.json {app, savedAt, data}) 모두 → {savedAt, name, apps, bad:[이상한 앱]} | null
  function unpack(file) {
    if (!file || typeof file !== "object") return null;
    const src = file.kind === "teumteum-backup" ? file.apps : file.app ? { [file.app]: file.data } : null;
    if (!src || typeof src !== "object" || Array.isArray(src)) return null;
    const apps = {}, bad = [];
    for (const app in src) { const d = clean(app, src[app]); if (d && Object.keys(d).length) apps[app] = d; else bad.push(app); }
    return Object.keys(apps).length ? { savedAt: file.savedAt, name: typeof file.name === "string" ? file.name : "", apps, bad } : null;
  }
  // 누름 세기(tap_count): 키 "사람\t날짜\t앱\t화면\t단추" → 횟수. 보낸 뒤 값이 달라진 것만, 30일 넘은 것은 버림
  const TAP_KEEP = 30;
  function tapDue(taps, sent, oldest) {
    const due = [];
    for (const k in taps) { const day = k.split("\t")[1]; if (day >= oldest && taps[k] !== sent[k]) due.push([k, taps[k]]); }
    return due;
  }
  function tapPrune(map, oldest) { const out = {}; for (const k in map) if (k.split("\t")[1] >= oldest) out[k] = map[k]; return out; }
  // 머리줄 숨김: 맨 위 근처는 늘 보이고, 8px 넘게 내리면 숨김, 8px 넘게 올리면 보임
  function barMove(prev, y) { if (y <= 64) return "show"; if (y - prev > 8) return "hide"; if (prev - y > 8) return "show"; return null; }
  // 튜토리얼 말풍선 자리: 가리키는 곳(r)의 아래 → 위 → 오른쪽 → 왼쪽 중 화면(v)에 들어가는 첫 자리, 없으면 화면 아래 가운데
  function tourSpot(r, b, v, gap = 18) {
    const cx = Math.min(Math.max(r.x + r.w / 2 - b.w / 2, gap), v.w - b.w - gap), cy = Math.min(Math.max(r.y + r.h / 2 - b.h / 2, gap), v.h - b.h - gap);
    const at = [[cx, r.y + r.h + gap], [cx, r.y - b.h - gap], [r.x + r.w + gap, cy], [r.x - b.w - gap, cy]];
    const [x, y] = at.find(([x, y]) => x >= gap && y >= gap && x + b.w <= v.w - gap && y + b.h <= v.h - gap) || [(v.w - b.w) / 2, v.h - b.h - gap];
    return { x, y };
  }
  // 고른 앱들을 덮어씀(s: localStorage, get/put: 서버). 덮기 전에 앞 진도를 모두 읽어 tt.undo에 쓰고, 정말 써졌을 때만 덮음
  // 하나도 못 덮으면 그 전 tt.undo를 그대로 둠. 못 덮은 앱은 되돌리기에서 뺌. noUndo: 되돌리기 자료를 못 써서 아무것도 안 덮음
  async function restoreWith(s, { pid, name, apps }, get, put, now) {
    const prior = {}, failed = [];
    for (const app in apps) { let r; try { r = await get(app); } catch {} if (r === undefined) failed.push(app); else prior[app] = (r && clean(app, r.data)) || {}; }
    if (!Object.keys(prior).length) return { ok: [], failed };
    const before = S(s, "getItem", "tt.undo");
    const save = v => { const t = JSON.stringify(v); try { S(s, "setItem", "tt.undo", t); } catch {} return S(s, "getItem", "tt.undo") === t; };
    const back = () => { try { before == null ? S(s, "removeItem", "tt.undo") : S(s, "setItem", "tt.undo", before); } catch {} };
    if (!save({ pid, name, at: now, apps: prior })) { back(); return { ok: [], failed: Object.keys(apps), noUndo: true }; }
    const ok = [];
    for (const app in prior) { let at = 0; try { at = await put(app, apps[app]); } catch {} (at ? ok : failed).push(app); }
    if (!ok.length) back();
    else if (ok.length < Object.keys(prior).length) save({ pid, name, at: now, apps: Object.fromEntries(ok.map(a => [a, prior[a]])) }); // 못 쓰면 앞 것이 남는데, 못 덮은 앱의 앞 진도는 지금과 같아 되돌려도 그대로
    return { ok, failed };
  }
  // 새해 인트로 그림 놓기: 화면(v)을 꽉 채우되 꼭 보일 곳(a.safe = [왼, 위, 오른, 아래] 0~1)이 잘리면 그만큼만 줄임. top: 맨 위 시계 자리
  function fitArt(v, a, top) {
    const [x0, y0, x1, y1] = a.safe, k = Math.min(Math.max(v.w / a.w, v.h / a.h), v.w / ((x1 - x0) * a.w), (v.h - top) / ((y1 - y0) * a.h));
    const at = (size, view, lo, s0, s1) => { let p = (view - size) / 2; if (size >= view) p = Math.min(0, Math.max(view - size, p)); return Math.max(lo - s0 * size, Math.min(view - s1 * size, p)); };
    const w = a.w * k, h = a.h * k;
    return { x: at(w, v.w, 0, x0, x1), y: at(h, v.h, top, y0, y1), w, h };
  }
  const STATE = { OWNS, clean, claim, keep, plan, hash, grab, chessPeople, fromBackup, packAll, unpack, restoreWith, MAX_APP, MAX_FILE };
  if (typeof document === "undefined") { globalThis.TT_RULES = { decide, nag, tapDue, tapPrune, barMove, tourSpot, fitArt, ...STATE }; return; }

  // ── 기기 기록 ──
  const LOCAL = /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname);
  const Q = new URLSearchParams(location.search);
  const MOCK = LOCAL && Q.get("mock");
  const SUPA = ["https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.120.1/dist/umd/supabase.js", "sha384-FwcSWLQVADltHPNUvAcFYVAWQOxfo21+ooyn1d4/w2k41CctUzs4Fn9o3nO11RE7"];
  // 쉬는 시간마다 하나씩 돌아가며: 화면 앞을 잠깐 떠나는 일. 그림은 shared/icons.svg
  const REST_IDEAS = [["물 마시고 오기", "r-water"], ["화장실 다녀오기", "r-toilet"], ["창밖 멀리 보기", "r-window"], ["엄마 아빠한테 가서 안아 달라고 하기", "r-hug"], ["기지개 쭉 펴기", "r-stretch"]];
  const restIdea = () => { const [text, icon] = REST_IDEAS[Math.floor(Date.now() / 864e5 * 2) % REST_IDEAS.length]; return { text, icon }; }; // shortcut: 반나절마다 바뀜, 실제로는 쉬는 횟수로 돌림
  const RESUMES = { chess: true, globe: true }; // 정말 이어지는 앱. 틈틈의 세계 APPS도 이걸 씀
  const read = (k, d, s = localStorage) => { try { return JSON.parse(S(s, "getItem", k)) ?? d; } catch { return d; } };
  const write = (k, v) => { try { S(localStorage, "setItem", k, JSON.stringify(v)); } catch {} };
  const iso = ms => new Date(ms).toISOString();
  const dayKey = (back = 0) => { const d = new Date(dayStart(back)); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
  const dayStart = (back = 0) => { const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - back); return +d; };
  const DEV = read("tt.device", null) || (() => { const d = "d-" + Math.random().toString(36).slice(2, 10); write("tt.device", d); return d; })();
  const profile = () => read("tt.profile", null);

  // tt.queue = 이 기기 기록(15일). id 없음/dirty = 아직 못 보낸 것
  const journal = () => read("tt.queue", []);
  const saveJ = j => write("tt.queue", j.filter(r => r.s > dayStart(15)));
  const patch = (k, fn) => { const j = journal(), r = j.find(x => x.k === k); if (r) { fn(r); saveJ(j); } return r; };
  const add = r => { const j = journal(); r = { k: Date.now() + "-" + Math.random().toString(36).slice(2, 6), dirty: true, ...r }; j.push(r); saveJ(j); return r; };

  // 화면 확인용 가짜 기록 (localhost만)
  const LOAD = Date.now(), F = LOCAL ? n => Q.get(n) : () => null;
  const fakeRows = () => [
    ...(F("ttfake") ? [{ kind: "play", app: F("ttapp") || "chess", s: LOAD - F("ttfake") * MIN, e: LOAD }] : []),
    ...Array.from({ length: +F("ttrests") || 0 }, () => ({ kind: "rest", s: dayStart() + 1 })),
    ...(F("ttrest") ? [{ kind: "rest", s: LOAD - F("ttrest") * MIN }] : []),
    ...(F("ttstory") ? [{ kind: "story", s: LOAD }] : []),
  ];

  const remote = {}; // 다른 기기 기록: { pid: rows }
  const rowsFor = (pid, since) => [
    ...journal().filter(r => r.p === pid).map(r => ({ app: r.app, kind: r.kind, s: r.s, e: r.e })),
    ...(remote[pid] || []), ...fakeRows(),
  ].filter(r => r.s >= since);

  // ── 서버 (게으르게, 실패하면 null) ──
  const load = (src, integrity) => new Promise((ok, no) => {
    const s = document.createElement("script");
    s.src = src; if (integrity) { s.integrity = integrity; s.crossOrigin = "anonymous"; }
    s.onload = ok; s.onerror = no; document.head.appendChild(s);
  });
  let sbP = null;
  function sb() {
    if (MOCK || window.FAMILY?.mock) return Promise.resolve(null);
    return sbP || (sbP = (async () => {
      if (window.FAMILY?.sb) return FAMILY.sb; // 틈틈의 세계는 이미 만든 것을 같이 씀
      if (!window.supabase) await load(...SUPA);
      if (!window.CLOUD) await load("/kids-hub/shared/cloud-config.js");
      return supabase.createClient(CLOUD.url, CLOUD.key);
    })().catch(() => { sbP = null; return null; }));
  }
  const timeout = (p, ms = 5000) => Promise.race([p, new Promise(r => setTimeout(r, ms))]);

  // ── 진도 서버(app_state). 가짜(mock)일 때는 localStorage tt.mock.app_state ──
  const mocked = () => MOCK || window.FAMILY?.mock;
  const MDB = "tt.mock.app_state";
  // 돌려줌: {data, at} | null(줄 없음) | undefined(못 물어봄)
  async function cloudGet(pid, app) {
    if (mocked()) { const r = read(MDB, {})[pid + "|" + app]; return r ? { data: r.data, at: r.at } : null; }
    const c = await sb(); if (!c) return;
    const { data, error } = await c.from("app_state").select("data,updated_at").eq("profile_id", pid).eq("app", app).maybeSingle();
    if (error) return;
    return data && { data: data.data, at: Date.parse(data.updated_at) };
  }
  // 돌려줌: 서버가 적은 시각(ms), 못 하면 0
  async function cloudPut(pid, app, d) {
    if (mocked()) { const db = read(MDB, {}), at = Date.now(); db[pid + "|" + app] = { data: d, at }; write(MDB, db); return at; }
    const c = await sb(); if (!c) return 0;
    const { data, error } = await c.from("app_state").upsert({ profile_id: pid, app, data: d }).select("updated_at").single();
    return error ? 0 : Date.parse(data.updated_at);
  }
  // 칸(지금 주인) 또는 보관함(다른 사람) 하나를 서버와 맞춤. 받은 새 자료는 지금 칸이면 tt.pending에 두고 한 번 다시 읽기
  let syncing = false;
  async function syncOne(app, pid, live) {
    if (!navigator.onLine) return;
    const sk = `tt.stash.${pid}.${app}`;
    const box = live ? { data: STATE.grab(localStorage, app), ...read("tt.synced." + app, {}) } : read(sk, null);
    if (!box || (live && S(localStorage, "getItem", "tt.owner." + app) !== pid)) return;
    const row = await cloudGet(pid, app);
    if (row === undefined) return;
    const meta = { at: box.at, h: box.h, sent: box.sent }, step = plan({ meta, row, data: box.data });
    const save = m => live ? write("tt.synced." + app, { ...read("tt.synced." + app, {}), ...m }) : (read(sk, null) && write(sk, { ...read(sk, null), ...m }));
    if (step === "mark") save({ at: row.at, h: hash(box.data) });
    if (step === "pull") {
      const d = clean(app, row.data); if (!d) return;
      keep(localStorage, pid, app, box, Date.now());
      if (!live) return write(sk, { data: d, at: row.at, h: hash(d) });
      write("tt.pending." + app, { pid, data: d, at: row.at });
      let again = true;
      try { again = S(sessionStorage, "getItem", "tt.reloaded." + app) !== String(row.at); S(sessionStorage, "setItem", "tt.reloaded." + app, row.at); } catch {}
      if (again) location.replace(location.pathname + location.search); // 다음 읽기 때 claim()이 넣음. 같은 자료로는 한 번만, # 없이
    }
    if (step === "push") { const at = await cloudPut(pid, app, box.data); if (at) save({ at, h: hash(box.data) }); }
  }
  let tok = null; // 화면을 떠날 때(beacon) 바로 쓰려고 맞출 때마다 받아 둔 로그인 열쇠
  async function syncApp(app, pid) {
    if (syncing) return;
    syncing = true;
    try {
      const c = !mocked() && await sb();
      if (c) tok = (await c.auth.getSession()).data.session?.access_token || null;
      await syncOne(app, pid, true);
      const others = Array.from({ length: localStorage.length }, (_, i) => /^tt\.stash\.(.+)\.([a-z-]+)$/.exec(S(localStorage, "key", i)))
        .filter(m => m && m[2] === app && m[1] !== pid).map(m => m[1]);
      for (const o of others) await syncOne(app, o, false); // 다른 사람 보관함 중 못 보낸 것
    } catch {} finally { syncing = false; }
  }
  // 화면을 떠날 때: 기다릴 수 없어 keepalive로 한 번에 보냄. 서버 시각은 모르니 보낸 것의 해시만 tt.synced.sent에 적음(plan이 알아봄)
  function beacon(app, pid) {
    const data = STATE.grab(localStorage, app), meta = read("tt.synced." + app, {});
    const body = JSON.stringify({ profile_id: pid, app, data });
    if (hash(data) === meta.h || mocked() || !tok || !window.CLOUD || !navigator.onLine || S(localStorage, "getItem", "tt.owner." + app) !== pid
      || new Blob([body]).size > 60000) return syncApp(app, pid); // keepalive는 64KB까지
    try {
      fetch(`${CLOUD.url}/rest/v1/app_state?on_conflict=profile_id,app`, { method: "POST", keepalive: true, body, headers: {
        apikey: CLOUD.key, Authorization: "Bearer " + tok, "Content-Type": "application/json", Prefer: "resolution=merge-duplicates,return=minimal" } }).catch(() => {});
      write("tt.synced." + app, { ...meta, sent: [...[].concat(meta.sent || []), hash(data)].slice(-5) });
    } catch { syncApp(app, pid); }
  }

  let flushing = false;
  async function flush() {
    if (flushing || !navigator.onLine) return;
    flushing = true;
    try {
      const c = await sb(); if (!c) return;
      for (const r of journal().filter(r => r.dirty)) {
        const e = r.e ?? Date.now();
        const row = { profile_id: r.p, app: r.app, kind: r.kind, started_at: iso(r.s), ended_at: iso(e), device: DEV };
        // 다시 보내도(앞 응답을 못 받았을 때) 한 줄: play_log_once(profile_id, device, started_at)에 맞으면 그 줄 id를 돌려받음
        let res = r.id ? await c.from("play_log").update({ ended_at: iso(e) }).eq("id", r.id).select("id")
          : await c.from("play_log").upsert(row, { onConflict: "profile_id,device,started_at" }).select("id").single();
        if (res.error?.code === "42P10") res = await c.from("play_log").insert(row).select("id").single(); // shortcut: 서버에 play_log_once가 아직 없으면 예전처럼, setup.sql을 돌리면 안 씀
        const { data, error } = res;
        // 지워진 프로필·잘못된 값: 다시 보내도 안 되니 버림. 나머지(인터넷·로그인)는 다음에 다시
        if (error) { if (/^(23503|22P02|23514)$/.test(error.code)) patch(r.k, x => { x.dirty = false; }); else break; continue; }
        patch(r.k, x => { if (!x.id) x.id = data.id; if ((x.e ?? 0) <= e) x.dirty = false; });
      }
      await sendTaps(c);
    } catch {} finally { flushing = false; }
  }
  // 누름 세기 보내기. 표(tap_count)가 아직 없으면(setup.sql 안 돌림) 조용히 다음에
  async function sendTaps(c) {
    const oldest = dayKey(TAP_KEEP), taps = tapPrune(read("tt.taps", {}), oldest), sent = tapPrune(read("tt.taps.sent", {}), oldest);
    write("tt.taps", taps); write("tt.taps.sent", sent);
    const due = tapDue(taps, sent, oldest).slice(0, 500);
    if (!due.length) return;
    const rows = due.map(([k, n]) => { const [profile_id, day, app, screen, label] = k.split("\t"); return { profile_id, device: DEV, day, app, screen, label, n }; });
    const { error } = await c.from("tap_count").upsert(rows, { onConflict: "profile_id,device,day,app,screen,label" });
    if (error) { if (/^(23503|22P02|23514)$/.test(error.code)) due.forEach(([k, n]) => { sent[k] = n; }); else return; } // 지워진 프로필 등은 버림
    else due.forEach(([k, n]) => { sent[k] = n; });
    write("tt.taps.sent", { ...read("tt.taps.sent", {}), ...sent });
  }
  async function pull(ids, since) {
    const c = await sb(); if (!c) return;
    const { data, error } = await c.from("play_log").select("profile_id,app,kind,started_at,ended_at,device")
      .in("profile_id", ids).gte("started_at", iso(since)).order("started_at").limit(3000);
    if (error) return;
    ids.forEach(id => { remote[id] = []; });
    data.filter(r => r.device !== DEV).forEach(r => remote[r.profile_id].push({
      app: r.app, kind: r.kind, s: Date.parse(r.started_at), e: r.ended_at ? Date.parse(r.ended_at) : null,
    }));
  }

  // ── 오늘 상태 ──
  const graceOf = p => { const g = read("tt.grace", null); return g && g.p === p.id && g.day === dayStart() ? g : null; };
  function today(p) {
    const now = Date.now(), rows = rowsFor(p.id, dayStart());
    let grace = graceOf(p);
    if (F("ttgrace")) grace = { at: decide({ ...args(p), rows, now }).at, until: F("ttgrace") === "on" ? LOAD + 3 * MIN : 1 };
    const s = decide({ ...args(p), rows, now, grace });
    if (s.state !== "due") return s;
    startRest(p, s.restFrom); // 5분 더 놀기가 끝남: 쉬는 시간 시작(마지막 놀이가 끝난 때부터)
    return today(p);
  }
  const bonusOf = id => { const b = read("tt.bonus", {})[id]; return b && b.day === dayStart() ? b.min : 0; }; // 그날만, 다음 날이면 0
  const setBonus = (id, min) => { const all = read("tt.bonus", {}); for (const k in all) if (all[k].day !== dayStart()) delete all[k]; if (min) all[id] = { day: dayStart(), min }; else delete all[id]; write("tt.bonus", all); };
  const args = p => ({ kind: p.kind, daily: p.daily_minutes, bonus: bonusOf(p.id), story: p.story });
  // 바로 쉬기: 마지막 놀이가 끝난 때부터(화면을 끄고 이미 쉰 만큼 빠짐)
  function startRest(p, from = decide({ ...args(p), rows: rowsFor(p.id, dayStart()), now: Date.now() }).restFrom) {
    const s = Math.min(from ?? Date.now(), Date.now()); add({ p: p.id, app: "hub", kind: "rest", s, e: s + REST * MIN }); flush();
  }
  function extend(p) { const s = today(p); write("tt.grace", { p: p.id, day: dayStart(), at: s.at, until: Date.now() + GRACE * MIN }); }
  // 14일 동안 앱마다 {min, last}
  function stats(p) {
    const out = {};
    rowsFor(p.id, dayStart(13)).filter(r => r.kind === "play").forEach(r => {
      const o = out[r.app] || (out[r.app] = { min: 0, last: 0 });
      o.min += Math.max(0, (r.e ?? Date.now()) - r.s) / MIN; o.last = Math.max(o.last, r.e ?? r.s);
    });
    return out;
  }
  const refresh = p => timeout(Promise.all([flush(), pull([p.id], dayStart(13))]));
  // 엄마 아빠 화면: 오늘 프로필마다 앱별 분
  async function familyToday(list) {
    await timeout(pull(list.map(p => p.id), dayStart()));
    return Object.fromEntries(list.map(p => {
      const m = {};
      rowsFor(p.id, dayStart()).filter(r => r.kind !== "rest").forEach(r => {
        const k = r.kind === "story" ? "story" : r.app;
        m[k] = (m[k] || 0) + Math.max(0, Math.min(r.e ?? Date.now(), Date.now()) - r.s) / MIN;
      });
      return [p.id, m];
    }));
  }

  // ── 지금 열린 놀이 한 줄: 보이는 동안만 셈 ──
  let cur = null, lastTick = 0;
  const open = (p, app, kind = "play") => { cur = add({ p: p.id, app, kind, s: Date.now(), e: Date.now() }); lastTick = Date.now(); };
  const close = () => { if (cur) patch(cur.k, r => { r.e = Math.min(Date.now(), lastTick + 15000); r.dirty = true; }); cur = null; };
  function tickRow(app) {
    if (!cur) return;
    const now = Date.now();
    // 기기가 잠들었다 깨면(타이머가 멈춘 사이) 그 시간은 빼고 새 줄로
    if (now - lastTick > 30000) { const p = { id: cur.p }, kind = cur.kind; close(); return open(p, app, kind); }
    if (app !== cur.app) { const p = { id: cur.p }; close(); return open(p, app); }
    patch(cur.k, r => { r.e = now; r.dirty = true; }); lastTick = now;
  }
  // 이야기: 틈틈의 세계에서만. 끝내는 함수를 돌려줌
  function story(p) {
    open(p, "story", "story"); flush();
    const t = setInterval(() => tickRow("story"), 10000);
    return () => { clearInterval(t); tickRow("story"); close(); flush(); };
  }

  window.TT = { decide, nag, today, bonusOf, setBonus, stats, refresh, familyToday, startRest, extend, story, flush, RESUMES, restIdea, ...STATE, cloudPut, backupAll, restoreApps, undoRestore };

  // ── 새해 인트로: 입구와 앱마다 하루에 처음 열 때 한 번(이 기기 기준), 3초. 누르면 바로 넘어감. 앱은 뒤에서 그대로 준비됨 ──
  const NY_DAYS = ["2027-01-01", "2027-02-07"]; // 보이는 날(처음과 끝 날 포함)
  // 그림 바꾸기: img/newyear/에 새 그림 셋(ipad·phone·2027.webp)을 넣고 아래 줄 끝의 "draft/"를 지움. draft가 있으면 임시 그림이라 localhost에서만 보임
  const NY_ART = "/kids-hub/img/newyear/draft/", NY_DRAFT = /draft/.test(NY_ART);
  // 자리는 그림 크기에 대한 비율. safe: 잘리면 안 되는 곳(여섯 얼굴과 2027), num: 2027의 [가운데 x, 위 y, 너비], say: 말풍선 아래 y, tip: 꼬리 끝(양의 머리 바로 위)
  const NY_PICS = [
    { src: "ipad.webp", w: 1600, h: 1200, safe: [.05, .08, .95, .74], num: [.5, .09, .4], say: .45, tip: [.645, .575] },
    { src: "phone.webp", w: 1080, h: 2340, safe: [.02, .13, .98, .71], num: [.5, .14, .72], say: .5, tip: [.66, .555] },
  ];
  const NY_SAY = { hub: "새해 복 많이 받아!", rhythm: "새해에는 신나는 일이 쿵덕쿵덕!", chess: "천천히 생각해도 괜찮은 한 해!", globe: "새해에는 더 넓은 세상을 만나자!", theater: "새해에는 웃을 일이 가득!", maze: "어느 길로 가도 즐거운 한 해!" }; // 없는 앱(얀의 물감·아침 극장)은 hub의 말
  const NY_WAIT = 1200, NY_SHOW = 3000; // 그림을 기다리는 시간(넘으면 인트로 없이 앱으로), 보이는 시간
  function newYear(app) {
    const day = (LOCAL && Q.get("ttday")) || dayKey(); // localhost에서만 ?ttday=2027-01-01
    if ((NY_DRAFT && !LOCAL) || day < NY_DAYS[0] || day > NY_DAYS[1] || read("tt.newyear", {})[app] === day) return;
    const still = matchMedia("(prefers-reduced-motion:reduce)").matches, root = document.createElement("div");
    root.className = "tt-ny"; root.setAttribute("role", "dialog"); root.setAttribute("aria-label", "새해 인사");
    root.innerHTML = `<style>
.tt-ny{position:fixed;inset:0;z-index:2147483647;overflow:hidden;background:#cfe0dc;cursor:pointer;touch-action:none;-webkit-user-select:none;user-select:none;-webkit-tap-highlight-color:transparent}
.tt-ny>*{position:absolute;margin:0;padding:0;max-width:none;max-height:none;opacity:0;pointer-events:none}
.tt-ny.tt-ny-on>*{opacity:1}.tt-ny .tt-ny-bg{inset:-40px;width:calc(100% + 80px);height:calc(100% + 80px);object-fit:cover;filter:blur(24px)}
.tt-ny p{width:max-content;box-sizing:border-box;padding:.62em 1em .5em;border-radius:1.1em;background:#FFFBF0;color:#3A2A22;font-family:"Jua",ui-rounded,"Apple SD Gothic Neo",sans-serif;font-weight:400;line-height:1.3;letter-spacing:0;text-align:center;word-break:keep-all}
.tt-ny svg{width:28px;overflow:visible;fill:#FFFBF0}
.tt-ny small{left:12px;bottom:12px;padding:4px 10px;background:#000;color:#fff;font:16px sans-serif}
@media (prefers-reduced-motion:no-preference){.tt-ny{transition:opacity .3s ease-in}.tt-ny>*{transition:opacity .4s ease-out}}
.tt-ny.tt-ny-off{opacity:0}</style><img class="tt-ny-bg" alt=""><img class="tt-ny-pic" alt=""><img class="tt-ny-num" alt="2027"><svg viewBox="0 0 28 10" preserveAspectRatio="none" aria-hidden="true"><path d="M0 0H28L14 10Z"/></svg><p></p>${NY_DRAFT ? "<small>임시 그림</small>" : ""}`;
    const [bg, pic, num] = root.querySelectorAll("img"), tail = root.querySelector("svg"), say = root.querySelector("p");
    say.textContent = NY_SAY[app] || NY_SAY.hub;
    const view = () => ({ w: innerWidth, h: innerHeight });
    const pick = () => { const v = view(), off = a => Math.abs(Math.log(v.w / v.h / (a.w / a.h))); return off(NY_PICS[0]) <= off(NY_PICS[1]) ? NY_PICS[0] : NY_PICS[1]; }; // 화면 비율에 더 가까운 그림
    let art = null, timer = 0, done = false;
    const place = () => {
      if (!art) return;
      const v = view(), r = fitArt(v, art, v.h > 500 ? 68 : 0), X = f => r.x + f * r.w, Y = f => r.y + f * r.h; // 68: iPad 시계 줄(tt.css --tt-sys)
      const size = Math.max(22, Math.min(40, v.w * .032));
      pic.style.cssText = `left:${r.x}px;top:${r.y}px;width:${r.w}px;height:${r.h}px`;
      num.style.cssText = `left:${X(art.num[0] - art.num[2] / 2)}px;top:${Y(art.num[1])}px;width:${art.num[2] * r.w}px;height:auto`;
      say.style.cssText = `font-size:${size}px;max-width:${v.w - 24}px;left:0;top:0`;
      const w = say.offsetWidth, x = Math.max(12, Math.min(v.w - 12 - w, X(art.tip[0]) - w / 2));
      say.style.left = x + "px"; say.style.top = Y(art.say) - say.offsetHeight + "px";
      tail.style.cssText = `left:${X(art.tip[0]) - 14}px;top:${Y(art.say) - 1}px;height:${Math.max(10, (art.tip[1] - art.say) * r.h)}px`;
    };
    const get = src => new Promise((ok, no) => { const i = new Image(); i.onload = ok; i.onerror = no; i.fetchPriority = "high"; i.src = NY_ART + src; });
    const use = a => { art = a; bg.src = pic.src = NY_ART + a.src; place(); };
    // 돌리면 그 모양의 그림을 받은 뒤에 바꿈. 그동안은 지금 그림을 줄여서 보임
    const turn = () => { place(); const a = pick(); if (art && a !== art) get(a.src).then(() => { if (!done && a === pick()) use(a); }, () => {}); };
    // 누름이 뒤의 앱으로 가지 않게 맨 먼저 받아 삼킴. 사라지는 동안에도(손을 뗀 뒤 늦게 오는 click까지)
    const EV = ["pointerdown", "pointerup", "mousedown", "mouseup", "touchstart", "touchend", "click", "dblclick", "contextmenu", "keydown", "keyup"];
    const eat = e => {
      if (e.metaKey || e.ctrlKey) return;
      e.stopImmediatePropagation(); if (e.cancelable && !/^touch/.test(e.type)) e.preventDefault();
      if (e.type === "pointerup" || e.type === "click" || e.type === "keydown") end();
    };
    const gone = () => { root.remove(); EV.forEach(t => removeEventListener(t, eat, true)); removeEventListener("resize", turn); };
    function end(quick) {
      if (done) return;
      done = true; clearTimeout(timer); removeEventListener("tt:pause", drop);
      if (art) write("tt.newyear", { ...read("tt.newyear", {}), [app]: day }); // 정말 본 날만 적음. 보는 중에 진도를 받아 다시 읽으면 처음부터 다시 보임
      if (quick) return gone();
      root.classList.add("tt-ny-off"); setTimeout(gone, 350);
    }
    const drop = () => end(true); // 그림이 없거나 늦음, 쉬는 시간 덮개가 뜸
    EV.forEach(t => addEventListener(t, eat, { capture: true, passive: false }));
    addEventListener("resize", turn); addEventListener("tt:pause", drop);
    document.documentElement.append(root);
    if (!document.querySelector('link[href*="family=Jua"]')) document.head.insertAdjacentHTML("beforeend", '<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Jua&display=swap">');
    timer = setTimeout(() => { timer = setTimeout(drop, 50); }, NY_WAIT); // 한 번 더: 앱 준비로 화면이 멈췄다 풀릴 때 이미 받은 그림을 놓치지 않게
    const a = pick(); num.src = NY_ART + "2027.webp";
    Promise.all([get(a.src), get("2027.webp")]).then(() => {
      if (done) return;
      clearTimeout(timer); use(a); turn();
      if (still) root.classList.add("tt-ny-on"); else requestAnimationFrame(() => root.classList.add("tt-ny-on"));
      timer = setTimeout(end, NY_SHOW);
    }, drop);
  }

  // ── 각 앱 안에서 (틈틈의 세계는 여기서 끝: 돌려보내기·재기 없음) ──
  const path = location.pathname;
  // 영어 TV는 입구 주소(?m=morning|theater)로 앱 이름을 정함. 옛 주소면 저장된 mode
  const tvMode = () => { const m = new URLSearchParams(location.search).get("m") || read("mode", null); return m === "morning" || m === "theater" ? m : "tv"; };
  const APP = /\/chess-trainer\//.test(path) ? () => "chess" : /\/history-globe\//.test(path) ? () => "globe"
    : /\/kids-maze\//.test(path) ? () => "maze" : /\/kids-rhythm\//.test(path) ? () => "rhythm" : /\/kids-coloring\//.test(path) ? () => "coloring" : /\/kids-english-tv\//.test(path) ? tvMode : null;
  if (/\/kids-hub\//.test(path)) return newYear("hub");
  if (!APP) return;

  // ── 엄마 아빠 화면의 백업 저장·가져오기 ──
  // 이 기기에 아직 안 올린 그 사람 진도(지금 칸 또는 보관함)를 먼저 올림. failed: 못 올림, old: 서버 것이 더 새로워 이 기기 것은 빠짐
  async function uploadUnsent(pid) {
    const failed = [], old = [];
    for (const app of Object.keys(OWNS)) {
      const live = S(localStorage, "getItem", "tt.owner." + app) === pid, sk = `tt.stash.${pid}.${app}`;
      const box = live ? { data: grab(localStorage, app), ...read("tt.synced." + app, {}) } : read(sk, null);
      if (!box || !Object.keys(box.data || {}).length || hash(box.data) === box.h) continue;
      const row = await cloudGet(pid, app);
      if (row === undefined) { failed.push(app); continue; }
      const step = plan({ meta: { at: box.at, h: box.h, sent: box.sent }, row, data: box.data });
      if (step === "pull") { old.push(app); continue; }
      const at = step === "push" ? await cloudPut(pid, app, box.data) : row.at;
      if (!at) { failed.push(app); continue; }
      const m = { at, h: hash(box.data) };
      live ? write("tt.synced." + app, { ...read("tt.synced." + app, {}), ...m }) : write(sk, { ...box, ...m });
    }
    return { failed, old };
  }
  async function backupAll(pid, name) {
    const up = await uploadUnsent(pid);
    if (up.failed.length) return up;
    return { ...(await packAll(name, app => cloudGet(pid, app), Date.now())), old: up.old };
  }
  function restoreApps(pid, name, apps) { return restoreWith(localStorage, { pid, name, apps }, app => cloudGet(pid, app), (app, d) => cloudPut(pid, app, d), Date.now()); }
  async function undoRestore() {
    const u = read("tt.undo", null);
    if (!u) return null;
    const ok = [], failed = [];
    for (const app in u.apps) (await cloudPut(u.pid, app, u.apps[app]) ? ok : failed).push(app);
    if (failed.length) write("tt.undo", { ...u, apps: Object.fromEntries(failed.map(a => [a, u.apps[a]])) }); else S(localStorage, "removeItem", "tt.undo");
    return { name: u.name, ok, failed };
  }
  if (MOCK && !profile()) {
    write("tt.profile", MOCK === "parent" ? { id: "m2", name: "엄마", kind: "parent", daily_minutes: null, picture: "rabbit" }
      : { id: "m1", name: "하늘", kind: "child", daily_minutes: 40, picture: "fox" });
    try { sessionStorage.setItem("tt.picked", "1"); } catch {}
  }

  // 진도 바꿔 끼우기는 앱보다 먼저여야 해서, <head>에서 defer 없이 읽었을 때만 함(예전 html이 defer로 읽으면 하지 않음)
  // 색칠공부: 그림은 IndexedDB에 사람마다 따로 둬서 바꿔 끼울 칸이 없음(OWNS·백업에도 없음)
  const SAPP = { chess: "chess", globe: "globe", maze: "maze", rhythm: "rhythm", coloring: "" }[APP()] ?? "english-tv";
  const early = document.readyState === "loading" && !document.currentScript?.defer;
  if (early && profile()) {
    let ss = null; try { ss = sessionStorage; } catch {}
    try { if (SAPP) claim(localStorage, SAPP, profile().id, Date.now(), ss); } catch {} // 저장공간이 꽉 차도 앱은 열림
    document.documentElement.dataset.ttProfile = ""; // 앱 안 사람 바꾸기는 숨김 (사람은 틈틈의 세계가 정함)
  }
  // 새해 인트로는 정말 놀 수 있을 때만(누가 노는지 고르러 가거나 쉬는 시간이면 안 보임)
  try { const p = profile(); if (p && sessionStorage.getItem("tt.picked") && (p.kind !== "child" || today(p).state === "play")) newYear(APP()); } catch {}
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", inApp); else inApp();
  function inApp() {

  // 틈틈의 세계로 보내기: 한 페이지에서 한 번만, 방금(5초 안) 보낸 적이 있으면 보내지 않음(왕복 방지)
  let sent = false;
  function toHub() {
    if (sent) return false;
    try {
      const last = +sessionStorage.getItem("tt.bounce") || 0;
      if (Date.now() - last < 5000) return false;
      sessionStorage.setItem("tt.bounce", Date.now());
    } catch { return false; } // 저장소를 못 쓰면 막지 않음
    sent = true;
    location.replace("/kids-hub/");
    return true;
  }

  const p = profile();
  let picked = true;
  try { picked = !!sessionStorage.getItem("tt.picked"); } catch {}
  if (!p || !picked) { toHub(); return; } // 앱 아이콘으로 바로 열었으면 누가 노는지 먼저 고르러
  const BLOCKED = { rest: 1, last: 1, done: 1 };
  // 디자인 도구(dHanso)로 열어 편집할 때는 놀이 시간이 아니므로 세지도 쉬라고 하지도 않음. ?ttfake로 시험할 때는 그대로
  const editing = LOCAL && !Q.has("ttfake") && !!document.querySelector("script[data-dt-ui]");
  if (!editing && p.kind === "child" && BLOCKED[today(p).state] && toHub()) return;

  // ── 틈틈의 세계로 가는 문 + 잠깐 멈춤 ──
  // 앱 머리줄에 data-tt-bar가 있으면 그 줄 맨 앞에 [문][멈춤]을 넣음(떠 있지 않음). 화면이 스크롤되면 내릴 때 줄을 숨기고 올릴 때 다시 보임.
  // 스크롤이 없는 놀이 화면은 앱이 놀이를 시작할 때 TT.bar(false), 끝나거나 고르는 화면에서 TT.bar(true). 숨은 동안엔 왼쪽 위 손잡이를 누르면 돌아옴
  // 화면마다 줄이 따로면 줄마다 data-tt-bar. 보이는 줄 중 문서에서 가장 뒤의 것(위에 덮인 화면)에 단추가 옮겨 가고, 새 줄은 늘 보이는 채로 시작
  // TT.bar(false, true) = 손잡이도 안 보이게(영상 재생). 대신 화면 맨 위 띠 아무 데나 누르면 돌아옴. data-tt-bar="stay" = 스크롤로는 숨기지 않음
  // data-tt-bar도 data-tt-door도 없는 옛 앱은 문만 왼쪽 위에 떠 있음(앱은 머리줄을 var(--tt-home-w)만큼 비킴, 자리는 --tt-home-x / --tt-home-y)
  const bars = [...document.querySelectorAll("[data-tt-bar]")];
  const front = () => bars.filter(b => b.getClientRects().length).pop();
  let bar = front() || bars[0];
  document.documentElement.style.setProperty("--tt-home-w", bar || document.querySelector("[data-tt-door]") ? "0px" : "76px"); // 문 64 + 틈 12
  document.head.insertAdjacentHTML("beforeend", `<style>
.tt-home{position:fixed;z-index:2147483000;top:calc(env(safe-area-inset-top,0px) + var(--tt-home-y,14px));left:calc(env(safe-area-inset-left,0px) + var(--tt-home-x,14px));
 width:64px;height:64px;border-radius:50%;display:grid;place-items:center;background:${C.ink};color:${C.bg};box-shadow:0 0 0 2px ${C.bg}1f,0 4px 12px rgba(20,26,42,.22);
 -webkit-tap-highlight-color:transparent;touch-action:manipulation;transition:transform .18s cubic-bezier(.2,.9,.3,1)}
.tt-home svg{width:42px;height:42px} /* 문은 앱 밖으로 나가는 단추라 다른 아이콘(26·30)보다 크게 */
.tt-home:active,.tt-stop:active{transform:scale(.92)}
.tt-home:focus-visible,.tt-stop:focus-visible{outline:3px solid currentColor;outline-offset:3px}
.tt-bar-btns{display:flex;gap:12px;flex:none}
.tt-bar-btns .tt-home{position:static;box-shadow:none;background:var(--tt-ink,${C.ink});color:var(--tt-bg,${C.bg})}
.tt-stop{width:64px;height:64px;border-radius:50%;border:0;padding:0;display:grid;place-items:center;cursor:pointer;background:none;color:var(--tt-ink,${C.ink});
 box-shadow:inset 0 0 0 2px currentColor;-webkit-tap-highlight-color:transparent;touch-action:manipulation;transition:transform .18s cubic-bezier(.2,.9,.3,1)}
.tt-stop svg{width:30px;height:30px}
[data-tt-bar]{transition:transform .25s cubic-bezier(.2,.9,.3,1)}
[data-tt-bar].tt-bar-off{transform:translateY(calc(-100% - var(--tt-sys,28px)));visibility:hidden;transition:transform .25s cubic-bezier(.2,.9,.3,1),visibility 0s .25s}
.tt-pull{position:fixed;z-index:2147483000;top:0;left:calc(env(safe-area-inset-left,0px) + 12px);width:76px;height:calc(var(--tt-sys,28px) + 48px);padding:var(--tt-sys,28px) 0 0;border:0;border-radius:0 0 22px 22px;
 display:flex;align-items:center;justify-content:center;gap:2px;cursor:pointer;background:var(--tt-ink,${C.ink});color:var(--tt-bg,${C.bg});-webkit-tap-highlight-color:transparent;touch-action:manipulation;
 transition:transform .25s cubic-bezier(.2,.9,.3,1)}
.tt-pull:not(.on){transform:translateY(-100%);visibility:hidden}
.tt-pull.ghost{left:0;width:100%;opacity:0}.tt-pull.ghost:focus-visible{opacity:1}
.tt-pull svg{width:30px;height:30px}.tt-pull svg+svg{width:20px;height:20px}
.tt-pull:focus-visible{outline:3px solid currentColor;outline-offset:-6px}
.tt-tour{position:fixed;inset:0;z-index:2147483600;touch-action:none}
.tt-tour i{position:absolute;border-radius:22px;box-shadow:0 0 0 4px var(--tt-go,${C.ink}),0 0 0 200vmax rgba(10,14,26,.62)}
.tt-tour.go i,.tt-tour.go div{transition:all .25s cubic-bezier(.2,.9,.3,1)}
.tt-tour div{position:absolute;left:0;top:0;width:min(400px,calc(100vw - 36px));box-sizing:border-box;padding:24px;border-radius:22px;background:var(--tt-ink,${C.ink});color:var(--tt-bg,${C.bg})}
.tt-tour p{margin:0 0 18px;font:500 22px/1.5 var(--tt-body,sans-serif);color:inherit;word-break:keep-all}
.tt-tour span{display:flex;align-items:center;justify-content:space-between;gap:12px}
.tt-tour button{height:64px;padding:.11em 24px 0;border:0;border-radius:999px;font:400 22px var(--tt-ko,sans-serif);cursor:pointer;background:none;color:inherit;touch-action:manipulation}
.tt-tour button:last-child{background:var(--tt-go,${C.bg});color:var(--tt-on-go,${C.ink})}
.tt-tour button:focus-visible{outline:3px solid currentColor;outline-offset:3px}
@media (prefers-reduced-motion:reduce){.tt-home,.tt-stop,.tt-pull,[data-tt-bar],[data-tt-bar].tt-bar-off,.tt-tour.go i,.tt-tour.go div{transition:none}}</style>`);
  const door = document.createElement("a");
  door.className = "tt-home"; door.href = "/kids-hub/"; door.setAttribute("aria-label", "틈틈의 세계로");
  door.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M6.5 20.5V9.5a5.5 5.5 0 0 1 11 0v11"/><path d="M4 20.5h16"/><circle cx="14.6" cy="14.2" r="1.1" fill="currentColor" stroke="none"/></svg>'; // icons.svg#i-door와 같음
  door.onclick = e => { e.preventDefault(); close(); flush(); location.href = "/kids-hub/"; };
  if (bar) {
    const box = document.createElement("div"); box.className = "tt-bar-btns";
    const stop = document.createElement("button");
    stop.type = "button"; stop.className = "tt-stop"; stop.setAttribute("aria-label", "잠깐 멈춤");
    stop.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M9 5.5v13M15 5.5v13"/></svg>'; // icons.svg#i-pause
    stop.onclick = () => pause();
    box.append(door, stop); bar.prepend(box);
    const pull = document.createElement("button");
    pull.type = "button"; pull.className = "tt-pull"; pull.setAttribute("aria-label", "메뉴 다시 보기");
    pull.innerHTML = door.innerHTML + '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M5 9l7 7 7-7"/></svg>';
    let held = false; // 앱이 놀이 중이라 숨긴 동안엔 스크롤로 되살리지 않음
    const setBar = (on, quiet) => {
      if (!on) pull.classList.toggle("ghost", !!quiet);
      if (on !== bar.classList.contains("tt-bar-off")) return;
      const had = bar.contains(document.activeElement);
      bar.classList.toggle("tt-bar-off", !on); pull.classList.toggle("on", !on);
      if (had) pull.focus({ preventScroll: true });
    };
    pull.onclick = () => { window.TT.bar(true); door.focus({ preventScroll: true }); };
    const follow = () => { // 화면이 바뀌어 보이는 줄이 달라졌으면 단추를 그 줄로
      const b = front();
      if (!b || b === bar) return;
      held = false; setBar(true); bar = b; bar.prepend(box);
    };
    const sizes = new ResizeObserver(follow); // display가 켜지고 꺼질 때도 불림
    bars.forEach(b => sizes.observe(b));
    document.body.append(pull); window.TT.bar = (on, quiet) => { follow(); held = !on; setBar(on, quiet); };
    // 스크롤하는 화면이면(어느 상자든) 내릴 때 숨기고 올릴 때 보임. 앱은 스크롤되는 화면의 머리줄을 position:sticky/fixed로 둠
    const lastY = new WeakMap();
    document.addEventListener("scroll", e => {
      const t = e.target === document ? document.scrollingElement : e.target;
      if (!t || bar.dataset.ttBar === "stay" || bar.contains(t)) return;
      const y = t.scrollTop, m = barMove(lastY.get(t) ?? y, y);
      lastY.set(t, y);
      if (m && !held) setBar(m === "show");
    }, true);
  } else if (!document.querySelector("[data-tt-door]")) document.body.appendChild(door); // data-tt-door: 앱이 제 문을 둠(기덕쿵(rhythm)). 떠 있는 문은 안 넣음

  // ── 튜토리얼: 화면의 실제 자리를 하나씩 비추며 사용법을 알려 주고 사라짐. 사람마다 처음 한 번, again=true면 언제든 다시
  // steps = [{ el: "#고를 것", say: "할 말" }]. 화면에 없는 것은 건너뜀. 본 기록은 이 기기에만(tt.seen)
  window.TT.tour = (name, steps, again) => {
    const seen = read("tt.seen", {}), mine = seen[p.id] || {};
    if ((mine[name] && !again) || document.querySelector(".tt-tour")) return false;
    if (window.TT.bar) window.TT.bar(true);
    steps = steps.filter(s => { const el = document.querySelector(s.el); return el && el.getClientRects().length; });
    if (!steps.length) return false;
    const root = document.createElement("section"), back = document.activeElement, top = scrollY;
    root.className = "tt-tour"; root.setAttribute("role", "dialog"); root.setAttribute("aria-modal", "true"); root.setAttribute("aria-label", "사용법");
    root.innerHTML = '<i></i><div><p aria-live="polite"></p><span><button type="button">그만 보기</button><button type="button"></button></span></div>';
    const [hole, box] = root.children, [skip, next] = root.querySelectorAll("button");
    let at = 0;
    const place = () => {
      const r = document.querySelector(steps[at].el).getBoundingClientRect(), pad = 8;
      hole.style.cssText = `left:${r.x - pad}px;top:${r.y - pad}px;width:${r.width + pad * 2}px;height:${r.height + pad * 2}px`;
      const s = tourSpot({ x: r.x - pad, y: r.y - pad, w: r.width + pad * 2, h: r.height + pad * 2 }, { w: box.offsetWidth, h: box.offsetHeight }, { w: innerWidth, h: innerHeight });
      box.style.transform = `translate(${s.x}px,${s.y}px)`;
    };
    const show = () => {
      box.querySelector("p").textContent = steps[at].say;
      skip.hidden = at === steps.length - 1; next.textContent = skip.hidden ? "알겠어요" : "다음";
      document.querySelector(steps[at].el).scrollIntoView({ block: "nearest" });
      if (window.TT.bar) window.TT.bar(true);
      place(); next.focus({ preventScroll: true });
    };
    const end = () => {
      root.remove(); scrollTo(0, top); removeEventListener("resize", place); document.removeEventListener("keydown", key, true);
      const all = read("tt.seen", {}); (all[p.id] = all[p.id] || {})[name] = 1; write("tt.seen", all);
      if (back && back.isConnected) back.focus({ preventScroll: true });
    };
    const key = e => {
      if (document.querySelector(".tt-veil")) return; // 쉬는 화면이 위에 떴으면 그쪽이 먼저
      e.stopImmediatePropagation();
      if (e.key === "Escape") end();
      else if (e.key === "Tab") { e.preventDefault(); (document.activeElement === next && !skip.hidden ? skip : next).focus(); }
    };
    skip.onclick = end; next.onclick = () => { root.classList.add("go"); if (++at < steps.length) show(); else end(); };
    document.body.append(root); addEventListener("resize", place); document.addEventListener("keydown", key, true);
    show();
    return true;
  };

  // ── 누름 세기: 아이가 무엇을 누르는지 날짜·사람·앱·화면·단추 이름별 횟수만 셈(위치·시각·입력한 글자는 안 모음). 앱은 data-tap="이름"으로 이름을 정할 수 있음
  const tapName = el => (el.dataset.tap || el.getAttribute("aria-label") || el.title || el.innerText || el.textContent || el.id || "").replace(/\s+/g, " ").trim().slice(0, 40);
  document.addEventListener("click", e => {
    const el = e.target.closest && e.target.closest('button,a,summary,label,[role="button"],[role="tab"],[role="menuitem"],[role="switch"],[data-tap]');
    const name = el && tapName(el);
    if (!name) return;
    const screen = (path.split("/").filter(Boolean).slice(1).join("/") || "index.html").slice(0, 40);
    const k = [p.id, dayKey(), APP(), screen, name].join("\t"), t = read("tt.taps", {});
    t[k] = (t[k] || 0) + 1; write("tt.taps", t);
  }, true);

  // ── 덮개 ──
  const CSS = `
.tt-veil{position:fixed;inset:0;z-index:2147483647;display:grid;place-items:center;background:${C.bg}f7;color:${C.ink};
 font-family:"Jua",ui-rounded,"Apple SD Gothic Neo",sans-serif;text-align:center;-webkit-tap-highlight-color:transparent;touch-action:manipulation;
 padding:calc(max(env(safe-area-inset-top,0px),28px) + 14px) max(24px,env(safe-area-inset-right)) calc(24px + env(safe-area-inset-bottom)) max(24px,env(safe-area-inset-left));
 animation:tt-in .25s ease-out}
.tt-veil *{box-sizing:border-box;margin:0;font-family:inherit;letter-spacing:0}
.tt-sheet{display:flex;flex-direction:column;align-items:center;gap:18px;max-width:640px}
.tt-sheet svg{width:120px;height:120px}
.tt-sheet .tt-rest{width:160px;height:160px;color:${C.ink}}
.tt-sheet h2{font-weight:400;font-size:44px;line-height:1.25;color:${C.ink}}
.tt-sheet p{font-family:"Pretendard Variable",Pretendard,-apple-system,"Apple SD Gothic Neo",sans-serif;font-size:22px;line-height:1.5;color:${C.dim}}
.tt-btns{display:flex;gap:18px;margin-top:10px;flex-wrap:wrap;justify-content:center}
.tt-btns button{font:inherit;font-size:26px;height:68px;padding:.11em 36px 0;border-radius:999px;border:0;cursor:pointer;color:${C.ink};background:none;box-shadow:inset 0 0 0 2px ${C.track};transition:transform .18s cubic-bezier(.2,.9,.3,1)}
.tt-btns .tt-go{background:${C.ink};color:${C.bg};box-shadow:none}
.tt-btns button:active{transform:scale(.96)}
.tt-btns button:focus-visible{outline:3px solid ${C.ink};outline-offset:4px}
.tt-veil.tt-paused{background:${C.bg}99;-webkit-backdrop-filter:blur(14px);backdrop-filter:blur(14px)}
@keyframes tt-in{from{opacity:0}}
@media (max-width:700px){.tt-sheet h2{font-size:32px}.tt-sheet p{font-size:19px}.tt-btns{flex-direction:column}}
@media (prefers-reduced-motion:reduce){.tt-veil{animation:none}.tt-btns button{transition:none}}`;
  const dial = f => { const a = Math.min(Math.max(f, 0), .9999) * 2 * Math.PI, x = 24 + 21 * Math.sin(a), y = 24 - 21 * Math.cos(a);
    return `<svg viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="24" r="21" fill="${C.well}" stroke="${C.track}" stroke-width="2"/>${f > 0 ? `<path d="M24 24L24 3A21 21 0 ${a > Math.PI ? 1 : 0} 1 ${x.toFixed(2)} ${y.toFixed(2)}Z" fill="${C.ink}"/>` : ""}</svg>`; };
  let veil = null, shown = "";
  function cover(key, html, btns) {
    if (shown === key) return;
    if (!veil) {
      if (!document.querySelector('link[href*="family=Jua"]')) document.head.insertAdjacentHTML("beforeend", '<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Jua&display=swap">');
      if (!document.querySelector('link[href*="pretendard"]')) document.head.insertAdjacentHTML("beforeend", '<link rel="stylesheet" href="https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/variable/pretendardvariable-dynamic-subset.min.css">');
      document.head.insertAdjacentHTML("beforeend", `<style>${CSS}</style>`);
      veil = document.createElement("div"); veil.className = "tt-veil";
      veil.setAttribute("role", "dialog"); veil.setAttribute("aria-modal", "true");
    }
    shown = key;
    // 덮개 뒤에서 영상·소리가 계속 나지 않게. 유튜브는 앱이 iframe 주소에 enablejsapi=1을 붙여야 들음. 앱은 tt:pause로 따로 멈출 수 있음
    document.querySelectorAll("video,audio").forEach(m => { try { m.pause(); } catch {} });
    document.querySelectorAll("iframe").forEach(f => { if (/youtube/.test(f.src)) try { f.contentWindow.postMessage('{"event":"command","func":"pauseVideo","args":""}', "*"); } catch {} });
    dispatchEvent(new Event("tt:pause"));
    veil.innerHTML = `<div class="tt-sheet">${html}<div class="tt-btns">${btns.map((b, i) => `<button type="button" class="${i ? "" : "tt-go"}" data-i="${i}">${b[0]}</button>`).join("")}</div></div>`;
    veil.onclick = e => { const b = e.target.closest("[data-i]"); if (b) btns[b.dataset.i][1](); };
    document.body.appendChild(veil);
    veil.querySelector("button").focus({ preventScroll: true });
  }
  const uncover = () => { if (veil) { veil.remove(); veil.classList.remove("tt-paused"); } shown = ""; };
  // 잠깐 멈춤: 앱 화면은 흐리게 멈추고, 누를 수 있는 건 '돌아왔어' 하나. 멈춘 동안 시간은 세지 않고 쉬는 시간 덮개도 돌아온 뒤에 뜸
  let paused = false;
  function pause() {
    if (shown) return;
    paused = true;
    cover("pause", `<svg class="tt-rest" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M9 5.5v13M15 5.5v13"/></svg><h2>잠깐 멈췄어요</h2><p>돌아오면 이어서 놀아요</p>`, [["돌아왔어", unpause]]);
    veil.classList.add("tt-paused"); close();
  }
  // 멈춘 동안 앱의 키보드 조작(미로 화살표 등)도 막음. 덮개 안 '돌아왔어'만 받음
  document.addEventListener("keydown", e => { if (paused && !(veil && veil.contains(e.target))) { e.stopImmediatePropagation(); e.preventDefault(); } }, true);
  function unpause() { paused = false; uncover(); dispatchEvent(new Event("tt:resume")); check(); }
  // 셈: 보이고, 덮개가 없고, 앱이 쉬는 화면(data-tt-idle, 예: TV 끝·멈춤 화면)이 아닐 때만 놀이 줄을 열어 둠
  const idle = () => document.documentElement.hasAttribute("data-tt-idle");
  const count = () => { if (!editing && !document.hidden && !shown && !idle()) { if (!cur) open(p, APP()); } else close(); };
  const resume = () => { uncover(); count(); };
  const hub = () => { close(); flush(); sent = false; try { sessionStorage.removeItem("tt.bounce"); } catch {} location.replace("/kids-hub/"); };
  const resumeLine = t => RESUMES[APP()] ? t : "";

  function check() { if (!editing && !document.hidden && !paused) { judge(); count(); } }
  function judge() {
    if (p.kind !== "child") {
      const n = nag({ rows: rowsFor(p.id, dayStart(1)), now: Date.now(), ack: read("tt.nag", null) });
      if (!n.due) return shown === "nag" || uncover();
      const ack = () => write("tt.nag", { start: n.start, at: n.cont });
      return cover("nag", `<h2>25분 지났어요<br>잠깐 쉬어 가요</h2><p>눈도 쉬고 물도 한 잔</p>`,
        [["쉬기", () => { ack(); hub(); }], ["계속하기", () => { ack(); resume(); }]]);
    }
    const s = today(p);
    if (s.state === "play") return shown && uncover(); // play가 아니면 count()가 줄을 닫음(덮개가 떠 있는 동안 세지 않음)
    if (s.state === "ask" && !s.last) return cover("ask", `${dial(s.daily ? s.left / s.daily : 0)}<h2>20분 놀았어요<br>잠깐 쉬어 갈까?</h2>
      <p>쉬고 나면 ${Math.round(s.more)}분 더 놀아요${resumeLine("<br>다음에 이어서 할 수 있어")}</p>`,
      [["바로 쉬기", () => { startRest(p); hub(); }], ["이 판 끝내고", () => { extend(p); resume(); }]]);
    if (s.state === "ask" && s.nostory) return cover("asklast", `${dial(0)}<h2>오늘 놀이 시간을 다 썼어요</h2>
      <p>${resumeLine("다음에 이어서 할 수 있어")}</p>`,
      [["첫 화면으로", hub], ["이 판 끝내고", () => { extend(p); resume(); }]]);
    if (s.state === "ask") return cover("asklast", `${dial(0)}<h2>오늘 놀이 시간을 다 썼어요<br>마지막 이야기 보러 갈까?</h2>
      <p>${resumeLine("다음에 이어서 할 수 있어")}</p>`,
      [["이야기 보러 가기", hub], ["이 판 끝내고", () => { extend(p); resume(); }]]);
    if (s.state === "rest") { const r = restIdea(); return cover("rest", `<svg class="tt-rest" aria-hidden="true"><use href="/kids-hub/shared/icons.svg#${r.icon}"/></svg><h2>${r.text}</h2><p>쉬는 시간이에요 · ${Math.ceil(s.restLeft)}분 쉬고 또 놀아요${resumeLine("<br>다음에 이어서 할 수 있어")}</p>`, [["쉬러 가기", hub]]); }
    if (s.state === "last") return cover("last", `${dial(0)}<h2>이제 이야기 시간이에요</h2><p>오늘의 마지막 이야기가 기다려요</p>`, [["이야기 보러 가기", hub]]);
    cover("done", `${dial(0)}<h2>오늘은 여기까지</h2><p>내일 또 만나요</p>`, [["첫 화면으로", hub]]);
  }

  check();
  setInterval(() => { if (!document.hidden && !paused) { if (!idle()) tickRow(APP()); check(); } }, 10000);
  setInterval(flush, 60000);
  refresh(p).then(check);
  new MutationObserver(check).observe(document.documentElement, { attributes: true, attributeFilter: ["data-tt-idle"] });
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) { close(); flush(); } else { check(); refresh(p).then(check); }
  });
  addEventListener("pagehide", () => { close(); flush(); });

  // 진도 올리기: 열 때 서버와 맞추고, 2분마다·화면을 떠날 때 바뀐 것만. 실패하면 다음에 다시
  if (!early || !SAPP) return; // 색칠공부: 올릴 진도 칸이 없음
  const up = () => syncApp(SAPP, p.id), bye = () => beacon(SAPP, p.id);
  up();
  setInterval(up, 2 * MIN);
  document.addEventListener("visibilitychange", () => { if (document.hidden) bye(); });
  addEventListener("pagehide", bye);
  }
})();
