// 기록: 판마다의 시도(튕긴 걸음, 방향, 세기)와 결과. 복사한 글로 같은 판을 다시 돌릴 수 있다
(function (root) {
  "use strict";
  const node = typeof module !== "undefined" && module.exports;
  const D = node ? require("./data.js") : root.KD.data;
  const R = node ? require("./rules.js") : root.KD.rules;
  const KEY = "kkakdugi", VERSION = 1;

  function create(storage) {
    let saved = { v: VERSION, attempts: [], chosen: null, first: null, guides: 0, calm: false, cleared: [], clean: [], help: {} };
    let ok = true;
    try {
      const old = JSON.parse(storage.getItem(KEY) || "null");
      if (old && old.v === VERSION) saved = { ...saved, ...old };
    } catch { /* 깨졌거나 막힘: 새로 시작 */ }
    const save = () => { try { storage.setItem(KEY, JSON.stringify(saved)); ok = true; } catch { ok = false; } };
    save();
    return {
      get data() { return saved; },
      get saves() { return ok; },
      save,
      // 지난 방. 방을 이길 때 저장한다
      clear(n) { if (!saved.cleared.includes(n)) { saved.cleared.push(n); save(); } },
      // 안 지난 첫 방. 모두 지났으면 null
      next() { const i = D.ROOMS.findIndex((_, k) => !saved.cleared.includes(k + 1)); return i < 0 ? null : i + 1; },
      // 한 번도 안 다치고 이긴 방
      clean(n) { if (!saved.clean.includes(n)) { saved.clean.push(n); save(); } },
      // 그 방을 마지막으로 이긴 뒤에 진 수
      losses(n) {
        let k = 0;
        for (const a of saved.attempts) if (a.room === n && !a.dev) { if (a.result === "이김") k = 0; else if (a.result === "짐") k++; }
        return k;
      },
      // 한 번의 시도를 연다. dev는 시험 메뉴로 바꾼 값, help는 켠 도움
      open(room, rule, dev, help) {
        const on = Object.fromEntries(Object.entries(help || {}).filter(([, v]) => v));
        return { room, rule, dev: dev || undefined, help: Object.keys(on).length ? on : undefined, flicks: [], result: null, why: null, at: null, t: 0, n: 0, left: 0, gone: {}, puffs: 0, hidden: 0 };
      },
      event(cur, e) {
        if (!cur) return;
        if (e.type === "치움") { const by = e.how === "떨어짐" || e.how === "헛디딤" ? "끝" : e.how; cur.gone[by] = (cur.gone[by] || 0) + 1; }
        if (e.type === "후추") cur.puffs++;
        if (e.type === "다침") cur.at = [Math.round(e.x * 100) / 100, Math.round(e.y * 100) / 100];
      },
      // 튕긴 적 없이 그만둔 시도는 남기지 않는다
      close(cur, s, result) {
        if (!cur || cur.result || (result === "그만" && !cur.flicks.length)) return;
        Object.assign(cur, { result, why: s.why, t: Math.round(s.t * 10) / 10, n: s.n, left: s.ants.length + s.stuck.length });
        saved.attempts.push(cur);
        save();
      },
    };
  }

  // 튕긴 걸음과 방향, 세기만으로 그 판을 다시 돌린다
  function replay(a) {
    const before = { ...D.V };
    const { invincible, ...values } = a.dev || {};
    Object.assign(D.V, values);
    try {
      const s = R.start(D.ROOMS[a.room - 1], a.rule, a.help);
      s.invincible = !!invincible;
      let i = 0;
      while (!s.end && s.n < a.n) {
        while (i < a.flicks.length && a.flicks[i][0] === s.n) { R.flick(s, a.flicks[i][1], a.flicks[i][2]); i++; }
        R.step(s);
        s.ev.length = 0;
      }
      return s;
    } finally { Object.assign(D.V, before); }
  }

  // 방마다, 처음 이길 때까지의 시도. 시험 메뉴의 판과 멈춘 채 복사한 판은 세지 않음.
  // 도움을 켠 판은 흉내 낸 사람(도움 없이 잼)과 견줄 수 없어 뺌
  function tries(attempts, n) {
    const mine = attempts.filter((a) => a.room === n && !a.dev && a.result !== "멈춤");
    const won = mine.findIndex((a) => a.result === "이김");
    const plain = (won < 0 ? mine : mine.slice(0, won)).filter((a) => !a.help);
    return { any: mine.length > 0, plain, won: won < 0 || mine[won].help ? null : mine[won] };
  }

  // 방마다 몇 번 만에 이겼는지. balance.py '난이도'의 '해 본 사람' 표와 같은 꼴
  function table(attempts) {
    const rows = [];
    D.ROOMS.forEach((room, i) => {
      const { any, plain, won } = tries(attempts, i + 1);
      if (!any) return;
      const why = {};
      for (const a of plain) { const k = a.result === "그만" ? "그만" : a.why; why[k] = (why[k] || 0) + 1; }
      rows.push(`| ${i + 1} ${room.name} | ${won ? plain.length + 1 : "-"} | ${won ? Math.round(won.t) : "-"} | ${Object.entries(why).map(([k, n]) => `${k} ${n}`).join(", ") || "-"} |`);
    });
    return rows.length ? ["| 판 | 시도 | 걸린 초 | 진 까닭 |", "|---|---|---|---|", ...rows].join("\n") : "";
  }

  // 시도마다 남은 개미 수. 줄어들면 배우는 중 (RISK-04)
  function progress(attempts) {
    const rows = [];
    D.ROOMS.forEach((room, i) => {
      const { plain, won } = tries(attempts, i + 1), all = won ? [...plain, won] : plain;
      if (all.length > 1) rows.push(`| ${i + 1} ${room.name} | ${all.map((a) => a.left).join(", ")} |`);
    });
    return rows.length ? ["| 판 | 시도마다 남은 개미 |", "|---|---|", ...rows].join("\n") : "";
  }

  // 복사할 글: 되짚기 한 줄(JSON) 뒤에 규칙 후보마다의 표. 이름과 위치는 담지 않는다
  function report(saved) {
    const line = JSON.stringify({ game: KEY, v: saved.v, chosen: saved.chosen, first: saved.first, attempts: saved.attempts });
    const parts = [line];
    for (const rule of D.RULES) {
      const mine = saved.attempts.filter((a) => a.rule === rule), rows = table(mine);
      if (mine.length) parts.push([`${rule} (${mine.length}번)`, rows, progress(mine)].filter(Boolean).join("\n"));
    }
    parts.push(`고른 것: ${saved.chosen || "-"}`);
    return parts.join("\n\n") + "\n";
  }

  const record = { create, replay, table, report };
  if (node) module.exports = record;
  else root.KD.record = record;
})(this);
