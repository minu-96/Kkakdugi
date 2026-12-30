// 규칙. 화면을 모른다. docs/balance/sim/kkakdugi-sim.js의 start, flick, step과 한 걸음씩 같아야 한다
// 더한 것: ev(화면이 반응할 자리), n(걸음 번호), toy(빈 식탁), invincible(시험 메뉴).
// 도움은 목숨 수와 벼름 시간만 바꾼다. 도움을 끄면 받은 코드와 같다
(function (root) {
  "use strict";
  const node = typeof module !== "undefined" && module.exports;
  const D = node ? require("./data.js") : root.KD.data;
  const { V, ANT, THING } = D;
  const DT = 1 / 60;

  // help: {lives, tell} 가운데 켠 것
  function start(room, rule, help) {
    const s = { rule, t: 0, n: 0, lives: help && help.lives ? D.HELP.lives : V.lives, tell: help && help.tell ? D.HELP.tell : null, safe: 0, end: null, why: null, rim: room.rim || "", home: room.me, toy: !!room.toy, invincible: false,
      me: { x: room.me[0], y: room.me[1], vx: 0, vy: 0, r: V.r, m: 1 }, stuck: [], ants: [], things: [], log: {}, ev: [] };
    for (const [k, x, y] of room.ants) s.ants.push({ k, x, y, vx: 0, vy: 0, r: ANT[k].r, m: ANT[k].m, st: "걷기", c: 0, dx: 0, dy: 0, fresh: 0 });
    for (const [k, x, y] of room.things || []) s.things.push({ k, x, y, x0: x, y0: y, back: 0, vx: 0, vy: 0, r: THING[k].r, m: THING[k].m || 0, on: true });
    return s;
  }
  const copyBody = (b) => Object.assign({}, b);
  function copy(s) { return { ...s, me: copyBody(s.me), stuck: s.stuck.map(copyBody), ants: s.ants.map(copyBody), things: s.things.map(copyBody), log: null, ev: null }; }
  const speed = (b) => Math.hypot(b.vx, b.vy);
  const note = (s, k) => { if (s.log) s.log[k] = (s.log[k] || 0) + 1; };
  const emit = (s, type, data) => { if (s.ev) s.ev.push({ type, ...data }); };
  const canFlick = (s) => !s.end && (speed(s.me) < V.ready || s.again);

  function flick(s, ang, pow) {                 // pow 0~1
    const heavy = 1 / (1 + V.heavy * s.stuck.length), v = (V.vmin + (V.vmax - V.vmin) * pow) * heavy;
    if (s.stuck.length) {                       // 묻은 것은 튕기는 반대쪽으로 날아감
      s.stuck.forEach((a, i) => { const o = ang + Math.PI + (i - (s.stuck.length - 1) / 2) * 0.35, u = v * 0.9;
        Object.assign(a, { x: s.me.x + Math.cos(o) * 0.9, y: s.me.y + Math.sin(o) * 0.9, vx: Math.cos(o) * u, vy: Math.sin(o) * u, st: "밀림", c: V.stun, fresh: 0.3 }); s.ants.push(a); });
      note(s, "던짐"); emit(s, "던짐", { count: s.stuck.length, x: s.me.x, y: s.me.y }); s.stuck = [];
    }
    s.me.vx = Math.cos(ang) * v; s.me.vy = Math.sin(ang) * v; s.again = false; note(s, "튕김"); emit(s, "튕김", { ang, pow });
  }
  function hurt(s, why, ant) {
    if (s.safe > 0 || s.end || s.invincible) return;
    if (!s.toy) s.lives--;
    s.safe = V.safe; note(s, "다침:" + why); emit(s, "다침", { why, x: s.me.x, y: s.me.y, ant: ant || null });
    if (s.lives <= 0) { s.end = "짐"; s.why = why; }
  }
  function home(s) { Object.assign(s.me, { x: s.home[0], y: s.home[1], vx: 0, vy: 0 }); emit(s, "처음자리", {}); }
  function gone(s, a, how) { a.dead = true; note(s, "치움:" + how); emit(s, "치움", { how, k: a.k, x: a.x, y: a.y, vx: a.vx, vy: a.vy }); }
  function slow(b, rub) { const v = speed(b); if (v < 1e-6) return; const k = Math.max(0, v - rub * DT) / v; b.vx *= k; b.vy *= k; }
  function hit(a, b, e) {                       // 둘이 부딪힘. b.m이 0이면 안 움직이는 것. 부딪힌 세기를 돌려줌
    const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1e-6, lap = a.r + b.r - d;
    if (lap <= 0) return 0;
    const nx = dx / d, ny = dy / d, fixed = !b.m, ia = 1 / a.m, ib = fixed ? 0 : 1 / b.m;
    a.x -= nx * lap * ia / (ia + ib); a.y -= ny * lap * ia / (ia + ib); b.x += nx * lap * ib / (ia + ib); b.y += ny * lap * ib / (ia + ib);
    const into = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
    if (into <= 0) return 0.001;
    const j = (1 + e) * into / (ia + ib);
    a.vx -= j * ia * nx; a.vy -= j * ia * ny; b.vx += j * ib * nx; b.vy += j * ib * ny;
    return into;
  }
  function puff(s, p) {
    p.on = false; p.back = V.back; note(s, "물건:후추"); emit(s, "후추", { x: p.x, y: p.y });
    for (const b of [s.me, ...s.ants]) {
      const dx = b.x - p.x, dy = b.y - p.y, d = Math.hypot(dx, dy) || 1e-6;
      if (d < V.puffR + b.r) { const u = V.puffV * (1 - 0.5 * d / (V.puffR + b.r)) / Math.sqrt(b.m); b.vx = dx / d * u; b.vy = dy / d * u; if (b.st) { b.st = "밀림"; b.c = V.puffStun; } }
    }
    for (const q of s.things) if (q.on && q.k === "후추" && Math.hypot(q.x - p.x, q.y - p.y) < V.puffR) puff(s, q);
  }
  function edge(s, b) {                         // 턱이 있는 쪽은 튕기고, 없는 쪽은 떨어짐
    let knock = 0;
    if (s.rim.includes("왼") && b.x < b.r) { b.x = b.r; if (b.vx < 0) { knock = Math.max(knock, -b.vx); b.vx *= -V.bounce; } }
    if (s.rim.includes("오") && b.x > V.w - b.r) { b.x = V.w - b.r; if (b.vx > 0) { knock = Math.max(knock, b.vx); b.vx *= -V.bounce; } }
    if (s.rim.includes("위") && b.y < b.r) { b.y = b.r; if (b.vy < 0) { knock = Math.max(knock, -b.vy); b.vy *= -V.bounce; } }
    if (s.rim.includes("아") && b.y > V.h - b.r) { b.y = V.h - b.r; if (b.vy > 0) { knock = Math.max(knock, b.vy); b.vy *= -V.bounce; } }
    if (knock > 2 && b === s.me) emit(s, "턱", { x: b.x, y: b.y });
    return b.x < 0 || b.x > V.w || b.y < 0 || b.y > V.h;
  }
  function step(s) {
    if (s.end) return s;
    const me = s.me; s.t += DT; s.n++; s.safe = Math.max(0, s.safe - DT);
    for (const o of s.things) if (!o.on && (o.back -= DT) <= 0 && ![me, ...s.ants].some((b) => Math.hypot(b.x - o.x0, b.y - o.y0) < b.r + o.r)) Object.assign(o, { on: true, x: o.x0, y: o.y0, vx: 0, vy: 0 });
    // 움직임
    for (const b of [me, ...s.ants]) {
      b.x += b.vx * DT; b.y += b.vy * DT;
      if (b === me || b.st === "밀림") slow(b, b === me ? V.rub : V.antRub);
    }
    // 개미
    for (const a of s.ants) {
      const dx = me.x - a.x, dy = me.y - a.y, d = Math.hypot(dx, dy) || 1e-6, A = ANT[a.k]; a.fresh = Math.max(0, a.fresh - DT);
      if (a.st === "밀림") { a.c -= DT; if (a.c <= 0 && speed(a) < 1) { a.st = "걷기"; } continue; }
      if (a.st === "걷기") {
        const ux0 = dx / d, uy0 = dy / d; let ux = ux0, uy = uy0;
        for (const z of s.things) if (z.on && (z.k === "불" && !A.cool || z.k === "국그릇")) {   // 불과 그릇은 돌아서 감
          const zx = a.x - z.x, zy = a.y - z.y, zd = Math.hypot(zx, zy) || 1e-6, near = z.r + a.r + 0.5 - zd;
          if (near > 0 && zx * dx + zy * dy < 0) {                    // 앞을 막고 있을 때만. 가까운 쪽으로 비켜 돎
            const side = ux0 * zy - uy0 * zx >= 0 ? 1 : -1; ux += zx / zd * near * 3 - side * uy0 * 1.5; uy += zy / zd * near * 3 + side * ux0 * 1.5;
          }
        }
        const u = Math.hypot(ux, uy) || 1; a.vx = ux / u * A.v; a.vy = uy / u * A.v;
        if (d < V.see + (a.r - 0.36)) { a.st = "벼름"; a.c = s.tell || V.tell; a.dx = dx / d; a.dy = dy / d; a.vx = a.vy = 0; }
      } else if (a.st === "벼름") { a.vx = a.vy = 0; a.c -= DT; if (a.c > (s.tell || V.tell) * 0.35) { a.dx = dx / d; a.dy = dy / d; } if (a.c <= 0) { a.st = "덮침"; a.c = V.lungeT; } }
      else if (a.st === "덮침") { a.vx = a.dx * V.lunge; a.vy = a.dy * V.lunge; a.c -= DT; if (a.c <= 0) { a.st = "쉼"; a.c = A.rest || V.rest; a.vx = a.vy = 0; } }
      else { a.vx = a.vy = 0; a.c -= DT; if (a.c <= 0) a.st = "걷기"; }
    }
    // 깍두기와 개미
    for (const a of s.ants) {
      if (a.dead || a.fresh > 0) continue;
      const d = Math.hypot(a.x - me.x, a.y - me.y); if (d > a.r + me.r) continue;
      const v = speed(me), big = a.k === "병정";
      if (big && s.rule !== "누르기" && a.st !== "쉼" && a.st !== "밀림" && !(a.st === "덮침" && v < 3)) { const m = a.m; a.m = 0; if (hit(me, a, V.bounce) > 2) { note(s, "병정에 튕김"); emit(s, "병정에 튕김", { x: a.x, y: a.y }); } a.m = m; continue; }
      if (a.st === "덮침" && v < 3) { hurt(s, "물림", a); a.st = "쉼"; a.c = V.rest; hit(me, a, 0.4); a.vx = a.vy = 0; continue; }
      if (v < V.ready) { hit(me, a, 0); me.vx = me.vy = 0; continue; }
      if (s.rule === "밀기") { hit(me, a, V.bounce); a.st = "밀림"; a.c = V.stun; note(s, "맞힘"); emit(s, "맞힘", { x: a.x, y: a.y }); }
      else if (s.rule === "누르기") {
        if (v >= (big ? V.smashBig : V.smash)) { gone(s, a, "눌림"); s.again = true; }
        else { hit(me, a, V.bounce); a.st = "밀림"; a.c = V.stun; note(s, "맞힘"); emit(s, "맞힘", { x: a.x, y: a.y }); }
      } else { a.dead = true; const c = copyBody(a); c.dead = false; s.stuck.push(c); note(s, "묻힘"); emit(s, "묻힘", { x: a.x, y: a.y }); }
    }
    // 개미끼리
    for (let i = 0; i < s.ants.length; i++) for (let j = i + 1; j < s.ants.length; j++) {
      const a = s.ants[i], b = s.ants[j]; if (a.dead || b.dead) continue;
      if (a.st === "밀림" || b.st === "밀림") { const k = hit(a, b, V.bounce); if (k > 2) { for (const c of [a, b]) { c.st = "밀림"; c.c = V.stun; } note(s, "개미끼리"); emit(s, "개미끼리", { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }); } }
      else hit(a, b, 0);
    }
    // 물건
    for (const o of s.things) {
      if (!o.on) continue;
      if (o.k === "불") { for (const a of s.ants) if (!a.dead && !ANT[a.k].cool && Math.hypot(a.x - o.x, a.y - o.y) < o.r) gone(s, a, "불"); if (Math.hypot(me.x - o.x, me.y - o.y) < o.r && s.safe <= 0) { hurt(s, "불"); home(s); } continue; }
      for (const b of [me, ...s.ants]) {
        if (b.dead) continue;
        if (o.k === "국그릇" && b.st === "밀림") { if (Math.hypot(b.x - o.x, b.y - o.y) < o.r) gone(s, b, "국그릇"); continue; }   // 던져진 것만 빠짐
        const k = hit(b, o, V.bounce); if (k < 1) continue;
        if (b === me) emit(s, "부딪힘", { x: o.x, y: o.y });
        if (o.k === "후추" && k > 2.5) { puff(s, o); break; }
      }
    }
    // 떨어짐
    for (const a of s.ants) if (!a.dead && edge(s, a)) { if (a.st === "밀림" || a.st === "덮침") gone(s, a, a.st === "밀림" ? "떨어짐" : "헛디딤"); else { a.x = Math.min(V.w, Math.max(0, a.x)); a.y = Math.min(V.h, Math.max(0, a.y)); } }
    if (edge(s, me)) { emit(s, "떨어짐", { x: me.x, y: me.y }); hurt(s, "떨어짐"); s.safe = V.safe; home(s); }
    s.ants = s.ants.filter((a) => !a.dead);
    if (!s.end && !s.toy && !s.ants.length && !s.stuck.length) s.end = "이김";
    return s;
  }

  // 지금 이 방향과 세기로 튕기면 어디에 멈추는지. 개미는 빼고 본다. 셈은 step을 그대로 쓴다
  // { path: [[x, y], ...], end: [x, y], danger: null | "떨어짐" | "불" }
  function predict(s, ang, pow) {
    const c = copy(s);
    c.toy = true; c.safe = 0; c.invincible = false; c.end = null; c.ev = [];
    flick(c, ang, pow);
    c.ants = [];
    const path = [];
    let danger = null, end = null;
    for (let i = 0; i < 600 && !end; i++) {
      const bx = c.me.x, by = c.me.y;
      step(c);
      const bad = c.ev.find((e) => e.type === "다침" || e.type === "떨어짐");
      if (bad) { danger = bad.type === "떨어짐" ? "떨어짐" : bad.why; end = [bad.x, bad.y]; break; }
      c.ev.length = 0;
      path.push([c.me.x, c.me.y]);
      if (speed(c.me) < 1e-6) end = [c.me.x, c.me.y];
      else if (i > 0 && c.me.x === bx && c.me.y === by) end = [bx, by];
    }
    return { path, end: end || [c.me.x, c.me.y], danger };
  }

  const rules = { DT, start, step, flick, canFlick, copy, speed, predict };
  if (node) module.exports = rules;
  else root.KD.rules = rules;
})(this);
