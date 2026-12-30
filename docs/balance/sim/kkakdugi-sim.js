// 튀어라, 깍두기: 규칙, 방, 사람 흉내, 재는 표. 화면은 없다. 길이의 단위는 '칸', 시간은 초, 한 걸음은 1/60초
//
//   node kkakdugi-sim.js 확인                      규칙이 멀쩡한지 (가만히 있으면 모든 방에서 지는지, 같은 씨앗이면 같은 판인지)
//   node kkakdugi-sim.js 표 docs/balance 400      후보.md, 반응.md, 난이도.md를 다시 적음 (10분쯤). 그다음 balance.py로 살핌
//   node kkakdugi-sim.js 표 docs/balance 200 난이도  하나만
//
// 게임의 규칙(src/rules.js)은 여기 step, flick, start와 한 걸음씩 같아야 한다.
"use strict";
const DT = 1 / 60;
const V = {                                  // 조정값
  w: 10, h: 14,                              // 식탁
  r: 0.45, vmin: 4, vmax: 16, rub: 14,       // 깍두기: 반지름, 튕기는 빠르기, 미끄러지다 줄어드는 정도(칸/초²)
  ready: 1.5,                                // 이보다 느려지면 다시 튕길 수 있음
  lives: 3, safe: 1.0,                       // 목숨, 다친 뒤 안 다치는 시간
  see: 1.7, tell: 0.8, lunge: 7, lungeT: 0.35, rest: 0.9, stun: 0.5,
  bounce: 0.8, antRub: 9,
  smash: 6, smashBig: 10,                    // '짓누르기'에서 필요한 빠르기
  heavy: 0.2,                                // '묻히기'에서 하나 붙을 때마다 느려지는 정도
  puffR: 2.8, puffV: 10, puffStun: 2, fireR: 0.8, back: 5,   // back: 쓴 물건이 제자리로 돌아오는 시간
};
const ANT = {
  일: { r: 0.36, m: 0.6, v: 1.5 },
  병정: { r: 0.5, m: 1.6, v: 1.0, rest: 1.8 },
  불: { r: 0.34, m: 0.5, v: 2.1, cool: true },  // 불에 안 탐
};
const THING = {
  국그릇: { r: 1.05, fixed: true }, 불: { r: V.fireR, zone: true }, 후추: { r: 0.45, fixed: true },
};

function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
function gauss(rand) { return Math.sqrt(-2 * Math.log(1 - rand())) * Math.cos(2 * Math.PI * rand()); }

function start(room, rule) {
  const s = { rule, t: 0, lives: V.lives, safe: 0, end: null, why: null, rim: room.rim || "", home: room.me,
    me: { x: room.me[0], y: room.me[1], vx: 0, vy: 0, r: V.r, m: 1 }, stuck: [], ants: [], things: [], log: {} };
  for (const [k, x, y] of room.ants) s.ants.push({ k, x, y, vx: 0, vy: 0, r: ANT[k].r, m: ANT[k].m, st: "걷기", c: 0, dx: 0, dy: 0, fresh: 0 });
  for (const [k, x, y] of room.things || []) s.things.push({ k, x, y, x0: x, y0: y, back: 0, vx: 0, vy: 0, r: THING[k].r, m: THING[k].m || 0, on: true });
  return s;
}
const copyBody = b => Object.assign({}, b);
function copy(s) { return { ...s, me: copyBody(s.me), stuck: s.stuck.map(copyBody), ants: s.ants.map(copyBody), things: s.things.map(copyBody), log: null }; }
const speed = b => Math.hypot(b.vx, b.vy);
const note = (s, k) => { if (s.log) s.log[k] = (s.log[k] || 0) + 1; };
const canFlick = s => !s.end && (speed(s.me) < V.ready || s.again);

function flick(s, ang, pow) {                 // pow 0~1
  const heavy = 1 / (1 + V.heavy * s.stuck.length), v = (V.vmin + (V.vmax - V.vmin) * pow) * heavy;
  if (s.stuck.length) {                       // 묻은 것은 튕기는 반대쪽으로 날아감
    s.stuck.forEach((a, i) => { const o = ang + Math.PI + (i - (s.stuck.length - 1) / 2) * 0.35, u = v * 0.9;
      Object.assign(a, { x: s.me.x + Math.cos(o) * 0.9, y: s.me.y + Math.sin(o) * 0.9, vx: Math.cos(o) * u, vy: Math.sin(o) * u, st: "밀림", c: V.stun, fresh: 0.3 }); s.ants.push(a); });
    note(s, "던짐"); s.stuck = [];
  }
  s.me.vx = Math.cos(ang) * v; s.me.vy = Math.sin(ang) * v; s.again = false; note(s, "튕김");
}
function hurt(s, why) {
  if (s.safe > 0 || s.end) return;
  s.lives--; s.safe = V.safe; note(s, "다침:" + why);
  if (s.lives <= 0) { s.end = "짐"; s.why = why; }
}
function home(s) { Object.assign(s.me, { x: s.home[0], y: s.home[1], vx: 0, vy: 0 }); }
function gone(s, a, how) { a.dead = true; note(s, "치움:" + how); }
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
  p.on = false; p.back = V.back; note(s, "물건:후추");
  for (const b of [s.me, ...s.ants]) {
    const dx = b.x - p.x, dy = b.y - p.y, d = Math.hypot(dx, dy) || 1e-6;
    if (d < V.puffR + b.r) { const u = V.puffV * (1 - 0.5 * d / (V.puffR + b.r)) / Math.sqrt(b.m); b.vx = dx / d * u; b.vy = dy / d * u; if (b.st) { b.st = "밀림"; b.c = V.puffStun; } }
  }
  for (const q of s.things) if (q.on && q.k === "후추" && Math.hypot(q.x - p.x, q.y - p.y) < V.puffR) puff(s, q);
}
function edge(s, b) {                         // 턱이 있는 쪽은 튕기고, 없는 쪽은 떨어짐
  if (s.rim.includes("왼") && b.x < b.r) { b.x = b.r; if (b.vx < 0) b.vx *= -V.bounce; }
  if (s.rim.includes("오") && b.x > V.w - b.r) { b.x = V.w - b.r; if (b.vx > 0) b.vx *= -V.bounce; }
  if (s.rim.includes("위") && b.y < b.r) { b.y = b.r; if (b.vy < 0) b.vy *= -V.bounce; }
  if (s.rim.includes("아") && b.y > V.h - b.r) { b.y = V.h - b.r; if (b.vy > 0) b.vy *= -V.bounce; }
  return b.x < 0 || b.x > V.w || b.y < 0 || b.y > V.h;
}
function step(s) {
  if (s.end) return s;
  const me = s.me; s.t += DT; s.safe = Math.max(0, s.safe - DT);
  for (const o of s.things) if (!o.on && (o.back -= DT) <= 0 && ![me, ...s.ants].some(b => Math.hypot(b.x - o.x0, b.y - o.y0) < b.r + o.r)) Object.assign(o, { on: true, x: o.x0, y: o.y0, vx: 0, vy: 0 });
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
      if (d < V.see + (a.r - 0.36)) { a.st = "벼름"; a.c = V.tell; a.dx = dx / d; a.dy = dy / d; a.vx = a.vy = 0; }
    } else if (a.st === "벼름") { a.vx = a.vy = 0; a.c -= DT; if (a.c > V.tell * 0.35) { a.dx = dx / d; a.dy = dy / d; } if (a.c <= 0) { a.st = "덮침"; a.c = V.lungeT; } }
    else if (a.st === "덮침") { a.vx = a.dx * V.lunge; a.vy = a.dy * V.lunge; a.c -= DT; if (a.c <= 0) { a.st = "쉼"; a.c = A.rest || V.rest; a.vx = a.vy = 0; } }
    else { a.vx = a.vy = 0; a.c -= DT; if (a.c <= 0) a.st = "걷기"; }
  }
  // 깍두기와 개미
  for (const a of s.ants) {
    if (a.dead || a.fresh > 0) continue;
    const d = Math.hypot(a.x - me.x, a.y - me.y); if (d > a.r + me.r) continue;
    const v = speed(me), big = a.k === "병정";
    if (big && s.rule !== "누르기" && a.st !== "쉼" && a.st !== "밀림" && !(a.st === "덮침" && v < 3)) { const m = a.m; a.m = 0; if (hit(me, a, V.bounce) > 2) note(s, "병정에 튕김"); a.m = m; continue; }
    if (a.st === "덮침" && v < 3) { hurt(s, "물림"); a.st = "쉼"; a.c = V.rest; hit(me, a, 0.4); a.vx = a.vy = 0; continue; }
    if (v < V.ready) { hit(me, a, 0); me.vx = me.vy = 0; continue; }
    if (s.rule === "밀기") { hit(me, a, V.bounce); a.st = "밀림"; a.c = V.stun; note(s, "맞힘"); }
    else if (s.rule === "누르기") {
      if (v >= (big ? V.smashBig : V.smash)) { gone(s, a, "눌림"); s.again = true; }
      else { hit(me, a, V.bounce); a.st = "밀림"; a.c = V.stun; note(s, "맞힘"); }
    } else { a.dead = true; const c = copyBody(a); c.dead = false; s.stuck.push(c); note(s, "묻힘"); }
  }
  // 개미끼리
  for (let i = 0; i < s.ants.length; i++) for (let j = i + 1; j < s.ants.length; j++) {
    const a = s.ants[i], b = s.ants[j]; if (a.dead || b.dead) continue;
    if (a.st === "밀림" || b.st === "밀림") { const k = hit(a, b, V.bounce); if (k > 2) { for (const c of [a, b]) { c.st = "밀림"; c.c = V.stun; } note(s, "개미끼리"); } }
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
      if (o.k === "후추" && k > 2.5) { puff(s, o); break; }
          }
  }
  // 떨어짐
  for (const a of s.ants) if (!a.dead && edge(s, a)) { if (a.st === "밀림" || a.st === "덮침") gone(s, a, a.st === "밀림" ? "떨어짐" : "헛디딤"); else { a.x = Math.min(V.w, Math.max(0, a.x)); a.y = Math.min(V.h, Math.max(0, a.y)); } }
  if (edge(s, me)) { hurt(s, "떨어짐"); s.safe = V.safe; home(s); }
  s.ants = s.ants.filter(a => !a.dead);
  if (!s.end && !s.ants.length && !s.stuck.length) s.end = "이김";
  return s;
}

// ── 사람 흉내. 손이 느리고 빗나간다 ──
const HAND = {
  서툰: { think: 0.75, aim: 13, pow: 0.18, tries: 5 },
  보통: { think: 0.55, aim: 8, pow: 0.12, tries: 12 },
  능숙: { think: 0.4, aim: 4, pow: 0.07, tries: 30 },
};
function worth(s) {                           // 이 상태가 얼마나 좋은가
  if (s.end === "이김") return 200 + s.lives * 20;
  let v = s.lives * 45 - s.ants.length * 14 - s.stuck.length * 6; if (s.end) return v - 100;
  const m = s.me, side = (b) => Math.min(s.rim.includes("왼") ? 9 : b.x, s.rim.includes("오") ? 9 : V.w - b.x, s.rim.includes("위") ? 9 : b.y, s.rim.includes("아") ? 9 : V.h - b.y);
  v += Math.min(1.5, side(m)) * 2;
  for (const a of s.ants) { v -= Math.min(3, side(a)) * 1.2; const d = Math.hypot(a.x - m.x, a.y - m.y); if (d < 2) v -= (2 - d) * (a.st === "벼름" || a.st === "덮침" ? 5 : 2); }
  return v;
}
function look(s, ang, pow, wait) { const c = copy(s); for (let i = 0; i < wait * 60 && !c.end; i++) step(c); if (!c.end) flick(c, ang, pow); for (let i = 0; i < 75 && !c.end; i++) step(c); return worth(c); }
const PLAYERS = {
  "보고 튕김": (s, hand, rand) => {
    let best = null; const near = s.ants.slice().sort((a, b) => Math.hypot(a.x - s.me.x, a.y - s.me.y) - Math.hypot(b.x - s.me.x, b.y - s.me.y));
    for (let i = 0; i < hand.tries; i++) {
      const goods = s.things.filter(t => t.on && t.k === "후추"), aims = near.slice(0, 3).concat(goods), a = aims[i % Math.max(1, aims.length)], ang = a && rand() < 0.65 ? Math.atan2(a.y - s.me.y, a.x - s.me.x) + gauss(rand) * 0.3 : rand() * 2 * Math.PI, pow = rand();
      const w = look(s, ang, pow, 0); if (!best || w > best.w) best = { ang, pow, w };
    }
    return best;
  },
  "세게만": (s) => { const a = s.ants.slice().sort((a, b) => Math.hypot(a.x - s.me.x, a.y - s.me.y) - Math.hypot(b.x - s.me.x, b.y - s.me.y))[0]; return { ang: a ? Math.atan2(a.y - s.me.y, a.x - s.me.x) : 0, pow: 1 }; },
  "약하게만": (s) => ({ ...PLAYERS["세게만"](s), pow: 0.35 }),
  "아무렇게나": (s, h, rand) => ({ ang: rand() * 2 * Math.PI, pow: rand() }),
};
function play(room, rule, who, handName, seed, help = 1, limit = 90) {   // help: 겨누는 동안 시간이 흐르는 빠르기
  const s = start(room, rule), rand = rng(seed), hand = HAND[handName]; let wait = 0.4 + hand.think, n = 0;
  while (!s.end && s.t < limit) {
    if (canFlick(s)) { wait -= DT / help; if (wait <= 0) { const p = PLAYERS[who](s, hand, rand);
      flick(s, p.ang + gauss(rand) * hand.aim * Math.PI / 180, Math.min(1, Math.max(0, p.pow * (1 + gauss(rand) * hand.pow)))); n++; wait = hand.think * (0.8 + 0.4 * rand()); } }
    step(s);
  }
  return { win: s.end === "이김", t: s.t, lives: s.lives, why: s.end ? s.why : "시간", n, log: s.log };
}

// ── 방 열둘. rim은 턱이 있는 쪽(왼 오 위 아). 턱이 없는 쪽으로만 떨어진다 ──
const ROOMS = [
  { name: "털어 내기", fresh: "묻히고 털기", me: [5, 9], rim: "왼오아", ants: [["일", 5, 4.5]] },
  { name: "둘이 온다", fresh: "", me: [5, 9], rim: "왼오아", ants: [["일", 3, 4], ["일", 7, 4]] },
  { name: "국그릇", fresh: "국그릇", me: [5, 10], rim: "왼오위아", ants: [["일", 5, 3]], things: [["국그릇", 5, 6.5]] },
  { name: "턱이 없다", fresh: "나도 떨어짐", me: [5, 8], rim: "", ants: [["일", 3, 3], ["일", 7, 3], ["일", 5, 13]] },
  { name: "불판", fresh: "불", me: [5, 11], rim: "왼오위아", ants: [["일", 5, 3]], things: [["불", 5, 6.5]] },
  { name: "후추통", fresh: "후추통", me: [5, 11.5], rim: "위아", ants: [["일", 4, 3], ["일", 6, 3], ["일", 5, 2]], things: [["후추", 5, 7]] },
  { name: "병정개미", fresh: "병정개미", me: [5, 11], rim: "왼아", ants: [["병정", 5, 3]] },
  { name: "늦은 저녁", fresh: "", me: [5, 10], rim: "왼오위아", ants: [["일", 2, 4], ["일", 8, 4]], things: [["국그릇", 3.2, 6.5], ["불", 7, 6.5]] },
  { name: "불개미", fresh: "불개미", me: [5, 11.5], rim: "왼오위아", ants: [["불", 5, 3]], things: [["불", 7, 6.5], ["국그릇", 3, 6.5]] },
  { name: "몰려온다", fresh: "", me: [5, 11.5], rim: "위아", ants: [["일", 3.5, 3], ["일", 6.5, 3], ["일", 5, 2], ["불", 5, 4]], things: [["후추", 5, 7]] },
  { name: "병정 둘", fresh: "", me: [5, 11], rim: "왼위아", ants: [["병정", 3, 3], ["병정", 7, 3]], things: [["국그릇", 3, 6.5]] },
  { name: "잔칫상", fresh: "", me: [5, 11.5], rim: "위아", ants: [["일", 2, 4], ["일", 8, 4], ["불", 5, 2], ["병정", 5, 4], ["일", 5, 1]], things: [["후추", 5, 7], ["국그릇", 8, 9], ["불", 2, 9]] },
];

module.exports = { DT, V, ANT, THING, ROOMS, start, step, flick, canFlick, copy, rng, play, PLAYERS, HAND };

function idle(room, rule = "묻히기") { const s = start(room, rule); while (!s.end && s.t < 90) step(s); return s; }
function tables(out, N, only) {
  const fs = require("fs"), path = require("path"), RULE = "묻히기", SAME = "세게만";
  const memo = new Map();
  function run(room, rule, who, hand, help = 1) {
    const id = JSON.stringify([room, rule, who, hand, help]); if (memo.has(id)) return memo.get(id);
    let win = 0, t = 0; const why = {};
    for (let i = 0; i < N; i++) { const o = play(room, rule, who, hand, 5000 + i * 7, help); if (o.win) { win++; t += o.t; } else why[o.why] = (why[o.why] || 0) + 1; }
    const r = { p: win / N, t: win ? t / win : 0, why }; memo.set(id, r); return r;
  }
  const pc = x => Math.round(x * 100) + "%", SMART = "보고 튕김", mean = a => a.reduce((x, y) => x + y, 0) / a.length;
  const row = a => "| " + a.join(" | ") + " |\n", table = (head, rows) => row(head) + "|" + "---|".repeat(head.length) + "\n" + rows.map(row).join("");
  const file = (name, kind, extra, body) => fs.writeFileSync(path.join(out, name), `# ${kind}: 튀어라, 깍두기\n\n\`docs/balance/sim/kkakdugi-sim.js\`가 적은 값이다. 규칙이나 방을 고치면 다시 돌린다.\n\n종류: ${kind}\n판 수: ${N}\n${extra}\n${body}`);
  fs.mkdirSync(out, { recursive: true });
  if (!only || only === "후보") {
    // 1. 규칙 후보. 같은 방 넷에서
    const pick = [1, 3, 4, 7], SAY = { 밀기: "부딪히면 밀려난다. 떨어뜨리면 이긴다", 누르기: "빠르게 부딪히면 납작해지고 바로 다시 튕길 수 있다", 묻히기: "부딪히면 붙고, 다시 튕기면 반대쪽으로 날아간다" };
    file("후보.md", "후보", `바라는 차이: 15%p\n아무렇게나: 20%까지\n\n잰 방: ${pick.map(i => ROOMS[i].name).join(", ")}\n`, "## 규칙 후보\n\n" + table(["후보", "늘 같은 방법", "아무렇게나", "서툰", "보통", "능숙", "한 문장"],
      Object.keys(SAY).map(rule => { const m = (who, hand) => mean(pick.map(i => run(ROOMS[i], rule, who, hand).p)); return [rule, pc(Math.max(m("세게만", "보통"), m("약하게만", "보통"))), pc(m("아무렇게나", "보통")), pc(m(SMART, "서툰")), pc(m(SMART, "보통")), pc(m(SMART, "능숙")), SAY[rule]]; })));

  }
  if (!only || only === "반응") {
    // 2. 물건 빼 보기. 서툰 사람으로
    const REACT = [["국그릇", "튕겨 나옴", "빠져서 사라짐", "돌아서 감", "안 없어짐"], ["불", "다치고 처음 자리로", "사라짐. 불개미는 그대로", "돌아서 감. 불개미는 지나감", "안 없어짐"], ["후추", "터져서 둘레의 모두를 밀고 2초 기절. 나도 밀림", "터짐", "막혀서 돌아감", "5초 뒤 제자리로"], ["식탁 끝", "다치고 처음 자리로", "떨어져 사라짐", "덮치다 헛디디면 떨어짐", "안 없어짐"]];
    const drops = []; ROOMS.forEach((r, i) => { for (const k of [...new Set((r.things || []).map(t => t[0]))]) { const a = run(r, RULE, SMART, "서툰"), b = run({ ...r, things: r.things.filter(t => t[0] !== k) }, RULE, SMART, "서툰"); drops.push([`${i + 1} ${r.name}`, k, pc(a.p), pc(b.p), a.t.toFixed(0), b.t.toFixed(0)]); } });
    ROOMS.forEach((r, i) => { if (r.rim.length < 4 && i !== 0) { const a = run(r, RULE, SMART, "서툰"), b = run({ ...r, rim: "왼오위아" }, RULE, SMART, "서툰"); drops.push([`${i + 1} ${r.name}`, "식탁 끝", pc(a.p), pc(b.p), a.t.toFixed(0), b.t.toFixed(0)]); } });
    file("반응.md", "반응", "", "## 반응\n\n" + table(["물건", "나", "던진 것", "걸어오는 개미", "다 쓰면"], REACT) + "\n## 빼 보기\n\n서툰 사람의 값.\n\n" + table(["판", "물건", "그대로", "빼면", "그대로 초", "빼면 초"], drops));

  }
  if (!only || only === "난이도") {
    // 3. 판마다의 어려움과 도움
    const lost = why => Object.entries(why).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([k, n]) => `${k} ${pc(n / N)}`).join(", ") || "-";
    const rows = ROOMS.map((r, i) => { const a = run(r, RULE, SMART, "서툰"), b = run(r, RULE, SMART, "보통"); return [`${i + 1} ${r.name}`, r.fresh || "없음", pc(a.p), pc(b.p), pc(run(r, RULE, SMART, "능숙").p), pc(run(r, RULE, SAME, "보통").p), lost(a.why), b.t.toFixed(0)]; });
    const all = f => mean(ROOMS.map(f)), base = all(r => run(r, RULE, SMART, "서툰").p), lives = V.lives, tell = V.tell, heavy = V.heavy;

    const helped = [["겨누는 동안 느리게 (0.5배)", pc(base), pc(all(r => run(r, RULE, SMART, "서툰", 0.5).p))]];
    for (const [name, on, off] of [["목숨 다섯", () => { V.lives = 5; }, () => { V.lives = lives; }], ["묻어도 안 무거움", () => { V.heavy = 0; }, () => { V.heavy = heavy; }], ["개미가 오래 벼름 (1.2초)", () => { V.tell = 1.2; }, () => { V.tell = tell; }]]) { on(); memo.clear(); helped.push([name, pc(base), pc(all(r => run(r, RULE, SMART, "서툰").p))]); off(); memo.clear(); }
    file("난이도.md", "난이도", "튀는 정도: 1.6배\n새것이 나올 때: 1.4배\n시도 한도: 5번\n", "## 판\n\n" + table(["판", "새것", "서툰", "보통", "능숙", "늘 같은 방법", "진 까닭", "보통이 이긴 초"], rows) + "\n## 도움\n\n서툰 사람이 모든 방에서 이긴 비율의 평균.\n\n" + table(["도움", "끄고", "켜고"], helped));
  }
}

if (require.main === module) {
  const [cmd, out = ".", n = "400", only] = process.argv.slice(2);
  if (cmd === "표") tables(out, +n, only);
  else if (cmd === "확인") {
    const bad = ROOMS.filter(r => idle(r).end !== "짐").map(r => r.name), a = JSON.stringify(play(ROOMS[7], "묻히기", "보고 튕김", "보통", 7)), b = JSON.stringify(play(ROOMS[7], "묻히기", "보고 튕김", "보통", 7));
    console.log(bad.length ? "가만히 있어도 안 지는 방: " + bad.join(", ") : "가만히 있으면 열두 방 모두 짐"); console.log(a === b ? "같은 씨앗이면 같은 판" : "같은 씨앗인데 다른 판이 나옴"); process.exit(bad.length || a !== b ? 1 : 0);
  } else console.log("쓰는 법: node kkakdugi-sim.js 확인 | 표 <폴더> [판 수] [후보|반응|난이도]");
}
