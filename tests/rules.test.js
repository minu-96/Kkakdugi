// 규칙 하나씩 (MAKE-06 '규칙을 따로')
"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const Data = require("../src/data.js");
const Rules = require("../src/rules.js");
const { V } = Data;

const room = (o) => ({ name: "시험", me: [5, 10], rim: "왼오위아", ants: [["일", 2, 1]], things: [], ...o });
const run = (s, sec) => { for (let i = 0; i < Math.round(sec * 60); i++) Rules.step(s); return s; };
const until = (s, f, sec = 5) => { for (let i = 0; i < sec * 60; i++) { Rules.step(s); if (f(s)) return true; } return false; };
const UP = -Math.PI / 2, DOWN = Math.PI / 2;
const ant = (k, x, y, more) => ({ k, x, y, vx: 0, vy: 0, r: Data.ANT[k].r, m: Data.ANT[k].m, st: "걷기", c: 0, dx: 0, dy: 0, fresh: 0, ...more });

test("가장 센 튕기기는 9.1칸쯤, 약한 것은 0.6칸쯤", () => {
  for (const [pow, far] of [[1, 9.1], [0, 0.6]]) {
    const s = Rules.start(room({ me: [5, 12] }), "묻히기");
    s.ants = [ant("일", 1, 1, { st: "쉼", c: 99 })];
    Rules.flick(s, UP, pow);
    run(s, 1.5);
    assert.ok(Math.abs(12 - s.me.y - far) < 0.2, `${12 - s.me.y}`);
  }
});

test("빠르게 닿으면 몸에 붙고, 붙은 개미는 물지 않음", () => {
  const s = Rules.start(room({ ants: [["일", 5, 7]] }), "묻히기");
  Rules.flick(s, UP, 0.5);
  assert.ok(until(s, (x) => x.stuck.length === 1));
  assert.equal(s.ants.length, 0);
  run(s, 3);
  assert.equal(s.lives, 3);
  assert.equal(s.end, null);
});

test("다음에 튕기면 반대쪽으로 0.9배 빠르기로 날아감. 여럿이면 0.35라디안씩 벌어짐", () => {
  const s = Rules.start(room({}), "묻히기");
  s.stuck = [ant("일", 0, 0), ant("일", 0, 0)];
  Rules.flick(s, UP, 1);
  const v = V.vmax / (1 + V.heavy * 2);
  assert.ok(Math.abs(Rules.speed(s.me) - v) < 1e-9);
  const flown = s.ants.slice(-2);
  for (const a of flown) { assert.ok(a.vy > 0, "아래로 날아감"); assert.ok(Math.abs(Rules.speed(a) - v * 0.9) < 1e-9); assert.equal(a.st, "밀림"); }
  const angle = flown.map((a) => Math.atan2(a.vy, a.vx));
  assert.ok(Math.abs(angle[1] - angle[0] - 0.35) < 1e-9);
});

test("붙은 수만큼 무거움: 1 ÷ (1 + 0.2 × 수)", () => {
  for (const n of [0, 1, 3]) {
    const s = Rules.start(room({}), "묻히기");
    s.stuck = Array.from({ length: n }, () => ant("일", 0, 0));
    Rules.flick(s, UP, 1);
    assert.ok(Math.abs(Rules.speed(s.me) - 16 / (1 + 0.2 * n)) < 1e-9);
  }
});

test("개미: 0.8초 벼름, 마지막 0.28초는 방향이 굳음, 0.35초 덮침, 0.9초 쉼", () => {
  const s = Rules.start(room({ ants: [["일", 5, 8.5]] }), "묻히기");
  const a = s.ants[0];
  Rules.step(s);
  assert.equal(a.st, "벼름");
  let tell = 0;
  while (a.st === "벼름") {
    Rules.step(s); tell++;
    if (a.st === "벼름" && a.c < V.tell * 0.35 - 0.02) { const was = a.dx; s.me.x += 1; Rules.step(s); tell++; assert.equal(a.dx, was, "굳은 뒤에는 방향이 안 바뀜"); s.me.x -= 1; break; }
  }
  while (a.st === "벼름") { Rules.step(s); tell++; }
  assert.ok(Math.abs(tell / 60 - 0.8) < 0.05, `벼름 ${tell / 60}`);
  s.me.x = 9; let lunge = 0;
  while (a.st === "덮침") { Rules.step(s); lunge++; }
  assert.ok(Math.abs(lunge / 60 - 0.35) < 0.03);
  let rest = 0;
  while (a.st === "쉼") { Rules.step(s); rest++; }
  assert.ok(Math.abs(rest / 60 - 0.9) < 0.03);
});

test("덮치는 개미가 느린 나에게 닿으면 목숨 하나, 1초는 다시 안 다침", () => {
  const s = Rules.start(room({ ants: [["일", 5, 8.5]] }), "묻히기");
  assert.ok(until(s, (x) => x.lives === 2));
  assert.ok(s.safe > 0.9);
  assert.equal(s.ants.length, 1);
});

test("병정개미: 평소에는 내가 튕겨 나오고, 쉴 때와 기절했을 때만 붙음", () => {
  for (const [st, sticks] of [["걷기", false], ["벼름", false], ["쉼", true], ["밀림", true]]) {
    const s = Rules.start(room({ ants: [["병정", 5, 7]] }), "묻히기");
    s.me.y = 7.99; s.me.vy = -8;
    Object.assign(s.ants[0], { st, c: 5, dx: 0, dy: -1 });
    Rules.step(s);
    assert.equal(s.stuck.length, sticks ? 1 : 0, st);
    if (!sticks) assert.ok(s.me.vy > 0, "튕겨 나옴");
  }
});

test("불: 개미는 사라지고 불개미는 그대로. 나는 다치고 처음 자리로", () => {
  for (const [k, left] of [["일", 0], ["병정", 0], ["불", 1]]) {
    const s = Rules.start(room({ ants: [[k, 5, 5]], things: [["불", 5, 5]] }), "묻히기");
    Rules.step(s);
    assert.equal(s.ants.length, left, k);
  }
  const s = Rules.start(room({ things: [["불", 5, 6.5]] }), "묻히기");
  Rules.flick(s, UP, 1);
  assert.ok(until(s, (x) => x.lives === 2));
  assert.deepEqual([s.me.x, s.me.y], [5, 10]);
});

test("국그릇에는 던져진 것만 빠짐. 걸어오는 개미는 돌아서 옴", () => {
  const s = Rules.start(room({ ants: [["일", 5, 3]], things: [["국그릇", 5, 6.5]] }), "묻히기");
  for (let i = 0; i < 60 * 4 && s.ants[0].st === "걷기"; i++) {
    Rules.step(s);
    assert.ok(Math.hypot(s.ants[0].x - 5, s.ants[0].y - 6.5) >= 1.05 + 0.36 - 1e-6, "그릇 안에 들어감");
  }
  assert.equal(s.ants.length, 1);
  const t = Rules.start(room({ ants: [["일", 5, 5.6]], things: [["국그릇", 5, 6.5]] }), "묻히기");
  Object.assign(t.ants[0], { st: "밀림", c: 1, vy: 4 });
  run(t, 0.2);
  assert.equal(t.ants.length, 0);
  assert.equal(t.end, "이김");
});

test("후추통: 세게 닿으면 터지고, 5초 뒤 제자리. 그 자리에 누가 있으면 기다림", () => {
  const s = Rules.start(room({ things: [["후추", 5, 8]] }), "묻히기");
  s.ants = [ant("일", 1, 1, { st: "쉼", c: 99 })];
  Rules.flick(s, UP, 1);
  assert.ok(until(s, (x) => !x.things[0].on));
  s.me.x = 8; s.me.y = 12; s.me.vx = s.me.vy = 0;
  run(s, 4.9);
  assert.equal(s.things[0].on, false);
  s.me.x = 5; s.me.y = 8;
  run(s, 0.5);
  assert.equal(s.things[0].on, false, "누가 있으면 기다림");
  s.me.x = 8; s.me.y = 12;
  run(s, 0.1);
  assert.equal(s.things[0].on, true);
});

test("턱 없는 쪽: 덮치다 나가면 헛디뎌 떨어지고, 걷는 개미는 안 떨어짐", () => {
  const s = Rules.start(room({ rim: "", ants: [["일", 0.1, 5]] }), "묻히기");
  Object.assign(s.ants[0], { st: "덮침", c: 0.35, dx: -1, dy: 0 });
  run(s, 0.2);
  assert.equal(s.ants.length, 0);
  assert.equal(s.log["치움:헛디딤"], 1);
  const t = Rules.start(room({ rim: "", me: [0.5, 12], ants: [["일", 0.05, 3]] }), "묻히기");
  Object.assign(t.ants[0], { x: -0.2 });
  Rules.step(t);
  assert.equal(t.ants.length, 1);
  assert.ok(t.ants[0].x >= 0);
});

test("턱 없는 쪽으로 나가면 목숨 하나를 잃고 처음 자리. 붙은 개미는 그대로", () => {
  const s = Rules.start(room({ rim: "", me: [5, 3] }), "묻히기");
  s.stuck = [ant("일", 0, 0)];
  s.ants = [ant("일", 1, 12, { st: "쉼", c: 99 })];
  s.me.vy = -16;                                  // 튕기면 붙은 것이 날아가므로, 붙은 채로 미끄러지는 상태를 바로 만듦
  assert.ok(until(s, (x) => x.lives === 2));
  assert.deepEqual([s.me.x, s.me.y], [5, 3]);
  assert.equal(s.stuck.length, 1);
});

test("미끄러지는 동안(초당 1.5칸 이상)은 다시 못 튕김", () => {
  const s = Rules.start(room({}), "묻히기");
  Rules.flick(s, UP, 1);
  assert.equal(Rules.canFlick(s), false);
  run(s, 1.2);
  assert.equal(Rules.canFlick(s), true);
});

test("빈 식탁: 이기거나 지지 않고, 떨어지면 처음 자리", () => {
  const s = Rules.start(Data.TOY, "묻히기");
  for (let i = 0; i < 6; i++) { Rules.flick(s, UP, 1); run(s, 2); }
  Rules.flick(s, 0, 1); run(s, 2);
  assert.equal(s.end, null);
  assert.equal(s.lives, V.lives);
});

test("멈출 자리: 개미가 없으면 실제로 멈추는 자리와 같음. 떨어질 자리는 알려 줌", () => {
  for (const [ang, pow] of [[UP, 0.3], [-1, 0.8], [0.4, 1], [DOWN, 0.6]]) {
    const s = Rules.start(Data.TOY, "묻히기"), p = Rules.predict(s, ang, pow);
    Rules.flick(s, ang, pow); run(s, 3);
    if (p.danger) assert.deepEqual([s.me.x, s.me.y], Data.TOY.me, "떨어지거나 데면 처음 자리");
    else assert.ok(Math.hypot(s.me.x - p.end[0], s.me.y - p.end[1]) < 1e-9, `${ang} ${pow}`);
  }
  assert.equal(Rules.predict(Rules.start(room({ rim: "" }), "묻히기"), 0, 1).danger, "떨어짐");
});

test("가만히 있으면 열두 방 모두 짐", () => {
  for (const r of Data.ROOMS) {
    const s = Rules.start(r, "묻히기");
    while (!s.end && s.t < 90) Rules.step(s);
    assert.equal(s.end, "짐", r.name);
  }
});
