// 받은 코드(docs/balance/sim/kkakdugi-sim.js)와 걸음마다 견준다. 자리, 빠르기, 상태가 하나도 안 달라야 한다
"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const Sim = require("../docs/balance/sim/kkakdugi-sim.js");
const Data = require("../src/data.js");
const Rules = require("../src/rules.js");

const bodies = (list) => list.map((b) => ({ ...b }));
const state = (s) => ({ t: s.t, lives: s.lives, safe: s.safe, end: s.end, why: s.why, again: !!s.again, me: { ...s.me }, stuck: bodies(s.stuck), ants: bodies(s.ants), things: bodies(s.things), log: { ...s.log } });

test("값과 방이 받은 코드와 같음", () => {
  assert.deepStrictEqual(Data.V, Sim.V);
  assert.deepStrictEqual(Data.ANT, Sim.ANT);
  assert.deepStrictEqual(Data.THING, Sim.THING);
  assert.deepStrictEqual(Data.ROOMS, Sim.ROOMS);
  assert.equal(Rules.DT, Sim.DT);
});

// 한 판을 두 쪽에서 함께 두고 걸음마다 견준다. who가 고른 튕기기를 손처럼 조금 흔들어 양쪽에 똑같이 넣는다
function together(i, rule, who, seed, seen) {
  const a = Sim.start(Sim.ROOMS[i], rule), b = Rules.start(Data.ROOMS[i], rule), rand = Sim.rng(seed);
  let wait = 0.5, steps = 0;
  while (!a.end && a.t < 90) {
    assert.equal(Rules.canFlick(b), Sim.canFlick(a));
    if (Sim.canFlick(a) && (wait -= Sim.DT) <= 0) {
      const p = Sim.PLAYERS[who](a, Sim.HAND["서툰"], rand), ang = p.ang + (rand() - 0.5) * 0.4, pow = Math.min(1, Math.max(0, p.pow + (rand() - 0.5) * 0.2));
      Sim.flick(a, ang, pow); Rules.flick(b, ang, pow); wait = 0.2 + rand() * 0.8;
    }
    Sim.step(a); Rules.step(b); steps++;
    b.ev.length = 0;
    assert.deepStrictEqual(state(b), state(a), `방 ${i + 1} ${rule} ${who} 씨앗 ${seed}: ${steps}번째 걸음부터 다름`);
  }
  for (const [k, n] of Object.entries(a.log)) seen[k] = (seen[k] || 0) + n;
  return steps;
}

test("열두 방 × 규칙 셋: 걸음마다 같음", () => {
  const seen = {};
  let games = 0, steps = 0;
  for (let i = 0; i < Data.ROOMS.length; i++) for (const rule of Data.RULES) {
    for (const [who, count] of [["보고 튕김", 3], ["세게만", 4], ["아무렇게나", 6]]) for (let k = 0; k < count; k++) { steps += together(i, rule, who, 1000 + i * 97 + k * 7, seen); games++; }
  }
  console.log(`견준 판 ${games}, 걸음 ${steps}, 일어난 일`, JSON.stringify(seen));
  // 견줄 때 드문 일까지 실제로 일어났는지
  for (const k of ["묻힘", "던짐", "맞힘", "개미끼리", "병정에 튕김", "물건:후추", "치움:국그릇", "치움:불", "치움:떨어짐", "치움:헛디딤", "치움:눌림", "다침:물림", "다침:불", "다침:떨어짐"]) assert.ok(seen[k] > 0, `한 번도 안 일어남: ${k}`);
});
