/* 틈틈의 세계: 시간 지키기. 모든 앱이 이 파일 하나를 씀: <script src="/kids-hub/shared/tt.js" defer></script>
   아이: 20분 놀고 10분 쉬기, 하루 시간을 다 쓰면 마지막 이야기 하나, 그다음은 오늘은 여기까지.
   어른: 제한 없음, 25분 이어서 놀면 쉬어 가자고 한 번 알려 줌.
   기록: 이 기기에서 생긴 기록은 localStorage tt.queue에 먼저 쓰고(인터넷이 없어도 셈) play_log로 보냄.
   잘 안 될 때는 열어 둠(fail open): 서버·인터넷이 안 돼도 기기 기록으로만 세고, 오류로 아이를 막지 않음.
   localhost에서만: ?mock=1|parent (가짜 프로필, 서버 안 씀), ?ttfake=분 ?ttrest=분전 ?ttrests=횟수 ?ttstory=1 ?ttgrace=on|used */
(function () {
  // 틈틈의 세계 색: 입구(index.html :root)와 같은 값. 앱 안 껍데기(문·덮개)는 이것만 씀
  const C = { bg: "#141A2A", ink: "#F3E9D6", dim: "#B3AC9F", track: "#2A3350", well: "#1C2438" };
  const MIN = 60000, BLOCK = 20, REST = 10, GRACE = 5, NAG = 25, GAP = 5;

  // ── 규칙: 순수 함수. node kids-hub/shared/tt.test.mjs 로 확인 ──
  // rows: 오늘 기록 [{kind:'play'|'rest'|'story', s, e}] (ms, e 없으면 지금까지). grace: {at, until} "이 판 끝내고"
  // state: play | ask(경계에서 물어봄) | due(더 놀기 5분 끝, 바로 쉬기 시작) | rest | last(이야기 볼 차례) | done
  function decide({ kind, daily, rows, now, grace }) {
    const of = k => rows.filter(r => r.kind === k);
    const used = of("play").reduce((t, r) => t + Math.max(0, Math.min(r.e ?? now, now) - r.s), 0) / MIN;
    if (kind !== "child") return { state: "play", used };
    const D = daily ?? 40, base = { used, daily: D, left: Math.max(0, D - used) };
    const rests = of("rest").map(r => r.s).sort((a, b) => a - b), lastRest = rests[rests.length - 1];
    if (lastRest != null && now < lastRest + REST * MIN) return { ...base, state: "rest", restLeft: (lastRest + REST * MIN - now) / MIN };
    const need = Math.min(Math.floor(used / BLOCK), Math.max(1, Math.ceil(D / BLOCK)) - 1); // 지나온 쉬는 경계 수
    let at; // 지금 걸린 경계: "last" 또는 몇 번째 쉬기
    if (used >= D) { if (of("story").length) return { ...base, state: "done" }; at = "last"; }
    else if (rests.length < need) at = need;
    else return { ...base, state: "play" };
    const until = grace && grace.at === at ? grace.until : 0;
    if (until > now) return { ...base, state: "play", at, graceLeft: (until - now) / MIN };
    if (until) return { ...base, state: at === "last" ? "last" : "due", at };
    return { ...base, state: "ask", at, last: at === "last", more: at === "last" ? 0 : Math.min(BLOCK, D - at * BLOCK) };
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
  if (typeof document === "undefined") { globalThis.TT_RULES = { decide, nag }; return; }

  // ── 기기 기록 ──
  const LOCAL = /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname);
  const Q = new URLSearchParams(location.search);
  const MOCK = LOCAL && Q.get("mock");
  const SUPA = ["https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.120.1/dist/umd/supabase.js", "sha384-FwcSWLQVADltHPNUvAcFYVAWQOxfo21+ooyn1d4/w2k41CctUzs4Fn9o3nO11RE7"];
  const RESUMES = { chess: true, globe: true }; // 정말 이어지는 앱. 틈틈의 세계 APPS도 이걸 씀
  const read = (k, d, s = localStorage) => { try { return JSON.parse(s.getItem(k)) ?? d; } catch { return d; } };
  const write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };
  const iso = ms => new Date(ms).toISOString();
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

  let flushing = false;
  async function flush() {
    if (flushing || !navigator.onLine) return;
    flushing = true;
    try {
      const c = await sb(); if (!c) return;
      for (const r of journal().filter(r => r.dirty)) {
        const e = r.e ?? Date.now();
        const { data, error } = r.id
          ? await c.from("play_log").update({ ended_at: iso(e) }).eq("id", r.id).select("id")
          : await c.from("play_log").insert({ profile_id: r.p, app: r.app, kind: r.kind, started_at: iso(r.s), ended_at: iso(e), device: DEV }).select("id").single();
        // 지워진 프로필·잘못된 값: 다시 보내도 안 되니 버림. 나머지(인터넷·로그인)는 다음에 다시
        if (error) { if (/^(23503|22P02|23514)$/.test(error.code)) patch(r.k, x => { x.dirty = false; }); else break; continue; }
        patch(r.k, x => { if (!x.id) x.id = data.id; if ((x.e ?? 0) <= e) x.dirty = false; });
      }
    } catch {} finally { flushing = false; }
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
    startRest(p); // 5분 더 놀기가 끝남: 쉬는 시간 시작
    return today(p);
  }
  const args = p => ({ kind: p.kind, daily: p.daily_minutes });
  function startRest(p) { const now = Date.now(); add({ p: p.id, app: "hub", kind: "rest", s: now, e: now + REST * MIN }); flush(); }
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

  window.TT = { decide, nag, today, stats, refresh, familyToday, startRest, extend, story, flush, RESUMES };

  // ── 각 앱 안에서 (틈틈의 세계는 여기서 끝: 돌려보내기·재기 없음) ──
  const path = location.pathname;
  const tvMode = () => { const m = read("mode", null); return m === "morning" || m === "theater" ? m : "tv"; };
  const APP = /\/chess-trainer\//.test(path) ? () => "chess" : /\/history-globe\//.test(path) ? () => "globe"
    : /\/kids-maze\//.test(path) ? () => "maze" : /\/kids-english-tv\//.test(path) ? tvMode : null;
  if (!APP || /\/kids-hub\//.test(path)) return;

  if (MOCK && !profile()) {
    write("tt.profile", MOCK === "parent" ? { id: "m2", name: "엄마", kind: "parent", daily_minutes: null, picture: "rabbit" }
      : { id: "m1", name: "하늘", kind: "child", daily_minutes: 40, picture: "fox" });
    try { sessionStorage.setItem("tt.picked", "1"); } catch {}
  }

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
  if (p.kind === "child" && BLOCKED[today(p).state] && toHub()) return;

  // ── 틈틈의 세계로 가는 문: 왼쪽 위. 앱은 머리줄을 var(--tt-home-w)만큼 오른쪽으로 비킴.
  // 앱이 문 자리를 맞추려면 :root에 --tt-home-x / --tt-home-y (안전 영역 안쪽 기준)
  // 아이: 문 둘레 고리 = 오늘 남은 시간(입구의 둥근 시계와 같은 뜻, 12시부터 시계 방향으로 줄어듦). 어른: 흰 고리
  document.documentElement.style.setProperty("--tt-home-w", "64px"); // 문 52 + 틈 12
  document.head.insertAdjacentHTML("beforeend", `<style>
.tt-home{position:fixed;z-index:2147483000;top:calc(env(safe-area-inset-top,0px) + var(--tt-home-y,14px));left:calc(env(safe-area-inset-left,0px) + var(--tt-home-x,14px));
 width:52px;height:52px;border-radius:50%;box-shadow:0 4px 12px rgba(20,26,42,.28);
 -webkit-tap-highlight-color:transparent;touch-action:manipulation;transition:transform .18s cubic-bezier(.2,.9,.3,1)}
.tt-home::before{content:"";position:absolute;inset:-4px;border-radius:50%;z-index:-1;background:rgba(255,255,255,.85)}
.tt-home.tt-timed::before{background:conic-gradient(${C.ink} calc(var(--tt-left,1) * 360deg),${C.track} 0)}
.tt-home img{position:relative;display:block;width:100%;height:100%;border-radius:50%;background:#1d2b45}
.tt-home:active{transform:scale(.92)}
.tt-home:focus-visible{outline:3px solid #F3B34A;outline-offset:5px}
@media (prefers-reduced-motion:reduce){.tt-home{transition:none}}</style>`);
  const door = document.createElement("a");
  door.className = "tt-home"; door.href = "/kids-hub/"; door.setAttribute("aria-label", "틈틈의 세계로");
  door.innerHTML = '<img src="/kids-hub/img/icons/door-128.webp" alt="" width="52" height="52">';
  door.onclick = e => { e.preventDefault(); close(); flush(); location.href = "/kids-hub/"; };
  document.body.appendChild(door);
  function ring(s) {
    if (p.kind !== "child" || !s.daily) return;
    const f = Math.min(Math.max(s.left / s.daily, 0), 1);
    door.classList.add("tt-timed"); door.style.setProperty("--tt-left", f.toFixed(3));
    door.setAttribute("aria-label", `틈틈의 세계로, ${Math.ceil(s.left)}분 남았어요`);
  }

  // ── 덮개 ──
  const CSS = `
.tt-veil{position:fixed;inset:0;z-index:2147483647;display:grid;place-items:center;background:${C.bg}f7;color:${C.ink};
 font-family:"Jua",ui-rounded,"Apple SD Gothic Neo",sans-serif;text-align:center;-webkit-tap-highlight-color:transparent;touch-action:manipulation;
 padding:calc(max(env(safe-area-inset-top,0px),28px) + 14px) max(24px,env(safe-area-inset-right)) calc(24px + env(safe-area-inset-bottom)) max(24px,env(safe-area-inset-left));
 animation:tt-in .25s ease-out}
.tt-veil *{box-sizing:border-box;margin:0;font-family:inherit;letter-spacing:0}
.tt-sheet{display:flex;flex-direction:column;align-items:center;gap:18px;max-width:640px}
.tt-sheet svg{width:120px;height:120px}
.tt-sheet h2{font-weight:400;font-size:44px;line-height:1.25;color:${C.ink}}
.tt-sheet p{font-size:22px;line-height:1.5;color:${C.dim}}
.tt-btns{display:flex;gap:18px;margin-top:10px;flex-wrap:wrap;justify-content:center}
.tt-btns button{font:inherit;font-size:26px;height:68px;padding:0 36px 2px;border-radius:999px;border:0;cursor:pointer;color:${C.ink};background:none;box-shadow:inset 0 0 0 2px ${C.track};transition:transform .18s cubic-bezier(.2,.9,.3,1)}
.tt-btns .tt-go{background:${C.ink};color:${C.bg};box-shadow:none}
.tt-btns button:active{transform:scale(.96)}
.tt-btns button:focus-visible{outline:3px solid ${C.ink};outline-offset:4px}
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
      document.head.insertAdjacentHTML("beforeend", `<style>${CSS}</style>`);
      veil = document.createElement("div"); veil.className = "tt-veil";
      veil.setAttribute("role", "dialog"); veil.setAttribute("aria-modal", "true");
    }
    shown = key;
    veil.innerHTML = `<div class="tt-sheet">${html}<div class="tt-btns">${btns.map((b, i) => `<button type="button" class="${i ? "" : "tt-go"}" data-i="${i}">${b[0]}</button>`).join("")}</div></div>`;
    veil.onclick = e => { const b = e.target.closest("[data-i]"); if (b) btns[b.dataset.i][1](); };
    document.body.appendChild(veil);
    veil.querySelector("button").focus({ preventScroll: true });
  }
  const uncover = () => { if (veil) veil.remove(); shown = ""; };
  const hub = () => { close(); flush(); sent = false; try { sessionStorage.removeItem("tt.bounce"); } catch {} location.replace("/kids-hub/"); };
  const resumeLine = t => RESUMES[APP()] ? t : "";

  function check() {
    if (document.hidden) return;
    if (p.kind !== "child") {
      const n = nag({ rows: rowsFor(p.id, dayStart(1)), now: Date.now(), ack: read("tt.nag", null) });
      if (!n.due) return shown === "nag" || uncover();
      const ack = () => write("tt.nag", { start: n.start, at: n.cont });
      return cover("nag", `<h2>25분 지났어요<br>잠깐 쉬어 가요</h2><p>눈도 쉬고 물도 한 잔</p>`,
        [["쉬기", () => { ack(); hub(); }], ["계속하기", () => { ack(); uncover(); }]]);
    }
    const s = today(p);
    ring(s);
    if (s.state === "play") { if (shown) uncover(); if (!cur) open(p, APP()); return; }
    if (BLOCKED[s.state]) close(); // 더는 세지 않음
    if (s.state === "ask" && !s.last) return cover("ask", `${dial(s.daily ? s.left / s.daily : 0)}<h2>20분 놀았어요<br>잠깐 쉬어 갈까?</h2>
      <p>쉬고 나면 ${Math.round(s.more)}분 더 놀아요${resumeLine("<br>다음에 이어서 할 수 있어")}</p>`,
      [["바로 쉬기", () => { startRest(p); hub(); }], ["이 판 끝내고", () => { extend(p); uncover(); }]]);
    if (s.state === "ask") return cover("ask", `${dial(0)}<h2>오늘 놀이 시간을 다 썼어요<br>마지막 이야기 보러 갈까?</h2>
      <p>${resumeLine("다음에 이어서 할 수 있어")}</p>`,
      [["이야기 보러 가기", hub], ["이 판 끝내고", () => { extend(p); uncover(); }]]);
    if (s.state === "rest") return cover("rest", `${dial(s.restLeft / REST)}<h2>이제 쉬는 시간이에요</h2><p>${Math.ceil(s.restLeft)}분 쉬고 와서 또 놀아요${resumeLine("<br>다음에 이어서 할 수 있어")}</p>`, [["쉬러 가기", hub]]);
    if (s.state === "last") return cover("last", `${dial(0)}<h2>이제 이야기 시간이에요</h2><p>오늘의 마지막 이야기가 기다려요</p>`, [["이야기 보러 가기", hub]]);
    cover("done", `${dial(0)}<h2>오늘은 여기까지</h2><p>내일 또 만나요</p>`, [["첫 화면으로", hub]]);
  }

  const start = () => { if (!cur && !BLOCKED[shown]) open(p, APP()); check(); };
  start();
  setInterval(() => { if (!document.hidden) { tickRow(APP()); check(); } }, 10000);
  setInterval(flush, 60000);
  refresh(p).then(check);
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) { close(); flush(); } else { start(); refresh(p).then(check); }
  });
  addEventListener("pagehide", () => { close(); flush(); });
})();
