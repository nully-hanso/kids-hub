/* 틈틈의 세계: 가족 로그인·프로필 (Supabase). 화면은 index.html, 여기는 자료만.
   ?mock=1|login|nopin|empty|offline (localhost에서만): 서버에 닿지 않는 가짜 자료로 화면 확인. 가짜 비밀번호 6자리 = 123456 */
(function () {
  const LOCAL = /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname);
  const MOCK = LOCAL && new URLSearchParams(location.search).get("mock");
  const FIELDS = "id,name,kind,daily_minutes,story,picture,sort,created_at";
  const offline = () => Object.assign(new Error("offline"), { offline: true });
  // 인터넷이 끊겨도 아이가 고를 수 있게 마지막 목록을 기기에 둬요
  const cache = list => (localStorage.setItem("tt.profiles", JSON.stringify(list)), list);

  // 어른 확인 비밀번호는 해시만 저장: SHA-256(user.id + ":" + pin), 16진수
  async function pinHash(uid, pin) {
    const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(uid + ":" + pin));
    return [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, "0")).join("");
  }

  function real() {
    const sb = window.supabase && window.CLOUD ? supabase.createClient(CLOUD.url, CLOUD.key) : null; // CDN을 못 받으면 null
    const need = () => { if (!sb) throw offline(); return sb; };
    const ok = ({ data, error }) => { if (error) throw error; return data; };
    return {
      sb, // 시간 지키기(tt.js)가 같은 연결을 씀
      async session() { return ok(await need().auth.getSession()).session; },
      async signIn(email, password) { return ok(await need().auth.signInWithPassword({ email, password })).user; },
      async signOut() { ok(await need().auth.signOut({ scope: "local" })); }, // 이 기기만. 다른 기기는 그대로
      async setPinHash(pin_hash) { return ok(await need().auth.updateUser({ data: { pin_hash } })).user; },
      async profiles() { return cache(ok(await need().from("profiles").select(FIELDS).order("sort").order("created_at"))); },
      async save({ id, ...row }) {
        const q = need().from("profiles");
        return ok(await (id ? q.update(row).eq("id", id) : q.insert(row)).select(FIELDS).single());
      },
      async remove(id) { ok(await need().from("profiles").delete().eq("id", id)); },
    };
  }

  // 화면 확인용 가짜. 메모리에만 있고 네트워크를 쓰지 않아요
  function mock(kind) {
    const user = { id: "00000000-0000-4000-8000-000000000001", user_metadata: {} };
    let session = kind === "login" ? null : { user };
    let rows = kind === "empty" ? [] : [
      { id: "m1", name: "하늘", kind: "child", daily_minutes: 40, picture: "fox", sort: 0 },
      { id: "m2", name: "엄마", kind: "parent", daily_minutes: null, picture: "rabbit", sort: 1 },
      { id: "m3", name: "아빠", kind: "parent", daily_minutes: null, picture: "bear", sort: 2 },
    ];
    const ready = kind === "nopin" || kind === "login" ? Promise.resolve()
      : pinHash(user.id, "123456").then(h => { user.user_metadata.pin_hash = h; });
    if (kind === "offline") cache(rows);
    const net = () => { if (kind === "offline") throw offline(); };
    const copy = x => JSON.parse(JSON.stringify(x));
    return {
      async session() { await ready; return session; },
      async signIn() { net(); session = { user }; return user; },
      async signOut() { net(); session = null; },
      async setPinHash(h) { net(); user.user_metadata.pin_hash = h; return user; },
      async profiles() { net(); return cache(copy(rows.sort((a, b) => a.sort - b.sort))); },
      async save({ id, ...row }) {
        net();
        let r = rows.find(x => x.id === id);
        if (r) Object.assign(r, row); else rows.push(r = { id: "m" + Date.now(), ...row });
        return copy(r);
      },
      async remove(id) { net(); rows = rows.filter(x => x.id !== id); },
    };
  }

  window.FAMILY = { mock: !!MOCK, pinHash, ...(MOCK ? mock(MOCK) : real()) };
})();
