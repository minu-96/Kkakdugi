// 도움 셋과 안 다침, 진 수
"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const Sim = require("../docs/balance/sim/kkakdugi-sim.js");
const Data = require("../src/data.js");
const Rules = require("../src/rules.js");
const Record = require("../src/record.js");

const memory = () => { const m = new Map(); return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)) }; };
const view = (s) => ({ end: s.end, why: s.why, lives: s.lives, me: s.me, ants: s.ants, stuck: s.stuck });

// 같은 튕기기를 게임의 규칙(도움 켬)과 받은 코드(값을 바꿈)에 넣고 걸음마다 견줌
function both(n, help, seed) {
  const before = { tell: Sim.V.tell, lives: Sim.V.lives };
  if (help.tell) Sim.V.tell = Data.HELP.tell;
  if (help.lives) Sim.V.lives = Data.HELP.lives;
  try {
    const rand = Sim.rng(seed), a = Sim.start(Sim.ROOMS[n - 1], Data.RULE), b = Rules.start(Data.ROOMS[n - 1], Data.RULE, help);
    let wait = 0.4, steps = 0;
    while (!a.end && a.t < 60) {
      if (Sim.canFlick(a) && (wait -= Sim.DT) <= 0) { const ang = rand() * 6.28, pow = rand(); Sim.flick(a, ang, pow); Rules.flick(b, ang, pow); wait = 0.1 + rand() * 0.6; }
      Sim.step(a); Rules.step(b); b.ev.length = 0; steps++;
      assert.deepStrictEqual(view(b), view(a), `${n}번 방 ${steps}걸음`);
    }
    return steps;
  } finally { Object.assign(Sim.V, before); }
}

test("'목숨 다섯'과 '천천히 덮침'은 받은 코드의 값을 바꾼 것과 걸음마다 같음", () => {
  let steps = 0;
  for (let n = 1; n <= 12; n++) for (const [i, help] of [{ lives: true }, { tell: true }, { lives: true, tell: true }].entries()) steps += both(n, help, 500 + n * 10 + i);
  assert.ok(steps > 5000, `${steps}걸음`);
});

test("도움을 켠 판도 기록만으로 같은 판이 나오고, 사람의 표에서는 빠짐", () => {
  const rec = Record.create(memory());
  const run = (help) => {
    const rand = Sim.rng(9), s = Rules.start(Data.ROOMS[1], Data.RULE, help), cur = rec.open(2, Data.RULE, null, help);
    let wait = 0.4;
    while (!s.end && s.t < 90) {
      if (Rules.canFlick(s) && (wait -= Rules.DT) <= 0) { const ang = rand() * 6.28, pow = rand() * 0.2; cur.flicks.push([s.n, ang, pow]); Rules.flick(s, ang, pow); wait = 1; }
      Rules.step(s);
      for (const e of s.ev) rec.event(cur, e);
      s.ev.length = 0;
    }
    rec.close(cur, s, s.end || "그만");
    return s;
  };
  const was = run({ lives: true, tell: true, slow: false }), again = Record.replay(rec.data.attempts[0]);
  assert.deepStrictEqual(rec.data.attempts[0].help, { lives: true, tell: true });
  assert.deepStrictEqual(view(again), view(was));

  const a = (result, more) => ({ room: 2, rule: Data.RULE, result, why: result === "짐" ? "물림" : null, t: 9, left: result === "짐" ? 2 : 0, flicks: [], ...more });
  const rows = (list) => Record.table(list).split("\n").slice(2);
  assert.deepStrictEqual(rows([a("짐"), a("짐", { help: { slow: true } }), a("이김")]), ["| 2 둘이 온다 | 2 | 9 | 물림 1 |"]);
  assert.deepStrictEqual(rows([a("짐"), a("이김", { help: { lives: true } }), a("이김")]), ["| 2 둘이 온다 | - | - | 물림 1 |"]);
});

test("같은 방에서 진 수는 마지막으로 이긴 뒤부터. 안 다치고 이긴 방은 다시 열어도 남음", () => {
  const store = memory(), rec = Record.create(store);
  const add = (room, result, dev) => rec.data.attempts.push({ room, result, dev });
  add(3, "짐"); add(3, "이김"); add(3, "짐"); add(3, "그만"); add(3, "짐"); add(4, "짐"); add(3, "짐", { invincible: 1 });
  assert.equal(rec.losses(3), 2);
  add(3, "짐");
  assert.equal(rec.losses(3), 3);
  rec.clean(5); rec.clean(5); rec.data.help.slow = true; rec.save();
  const again = Record.create(store);
  assert.deepStrictEqual([again.data.clean, again.data.help], [[5], { slow: true }]);
});
