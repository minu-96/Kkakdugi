// 기록: 튕긴 것만으로 같은 판이 나오는지, 표가 맞는지
"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const Sim = require("../docs/balance/sim/kkakdugi-sim.js");
const Data = require("../src/data.js");
const Rules = require("../src/rules.js");
const Record = require("../src/record.js");

const memory = () => { const m = new Map(); return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)) }; };

// 아무렇게나 한 판을 두며 기록한다
function playOne(rec, room, rule, seed) {
  const rand = Sim.rng(seed), s = Rules.start(Data.ROOMS[room - 1], rule), cur = rec.open(room, rule);
  let wait = 0.4;
  while (!s.end && s.t < 90) {
    if (Rules.canFlick(s) && (wait -= Rules.DT) <= 0) { const ang = rand() * 6.28, pow = rand(); cur.flicks.push([s.n, ang, pow]); Rules.flick(s, ang, pow); wait = 0.1 + rand() * 0.6; }
    Rules.step(s);
    for (const e of s.ev) rec.event(cur, e);
    s.ev.length = 0;
  }
  rec.close(cur, s, s.end || "그만");
  return s;
}

test("복사한 글의 JSON만으로 같은 판이 나옴", () => {
  const rec = Record.create(memory()), ends = [];
  let k = 0;
  for (const room of [2, 4, 8, 6, 12]) for (const rule of Data.RULES) for (let i = 0; i < 4; i++) ends.push(playOne(rec, room, rule, 77 + k++));
  const pasted = JSON.parse(Record.report(rec.data).split("\n")[0]);
  assert.equal(pasted.attempts.length, ends.length);
  pasted.attempts.forEach((a, i) => {
    const s = Record.replay(a), was = ends[i];
    assert.deepStrictEqual({ n: s.n, end: s.end, why: s.why, lives: s.lives, me: s.me, ants: s.ants, stuck: s.stuck }, { n: was.n, end: was.end, why: was.why, lives: was.lives, me: was.me, ants: was.ants, stuck: was.stuck }, `${i}번째 판`);
  });
});

test("표: 몇 번 만에 이겼는지와 진 까닭. 시험 메뉴로 값을 바꾼 판은 뺌", () => {
  const a = (result, why, more) => ({ room: 2, rule: "묻히기", result, why, t: 11.4, flicks: [], ...more });
  const rows = Record.table([a("짐", "물림"), a("짐", "떨어짐"), a("이김", null, { dev: { vmax: 32 } }), a("이김", null), a("짐", "물림")]).split("\n");
  assert.equal(rows[0], "| 판 | 시도 | 걸린 초 | 진 까닭 |");
  assert.equal(rows[2], "| 2 둘이 온다 | 3 | 11 | 물림 1, 떨어짐 1 |");
  assert.equal(Record.table([a("짐", "물림")]).split("\n")[2], "| 2 둘이 온다 | - | - | 물림 1 |");
});

test("저장이 막혀 있어도 기록은 이어짐", () => {
  const rec = Record.create({ getItem() { throw new Error("막힘"); }, setItem() { throw new Error("막힘"); } });
  assert.equal(rec.saves, false);
  playOne(rec, 2, "밀기", 5);
  assert.equal(rec.data.attempts.length, 1);
});

test("다시 열면 저장한 것이 남아 있음", () => {
  const store = memory(), rec = Record.create(store);
  playOne(rec, 4, "누르기", 3);
  rec.data.chosen = "누르기"; rec.save();
  const again = Record.create(store);
  assert.equal(again.data.attempts.length, 1);
  assert.equal(again.data.chosen, "누르기");
});

test("지난 방: 다시 열어도 남고, 안 지난 첫 방이 다음. 지난 방 칸이 없는 옛 저장도 읽음", () => {
  const store = memory();
  store.setItem("kkakdugi", JSON.stringify({ v: 1, attempts: [], chosen: "묻히기", calm: true }));
  const rec = Record.create(store);
  assert.deepStrictEqual([rec.data.cleared, rec.next(), rec.data.calm], [[], 1, true]);
  rec.clear(1); rec.clear(2); rec.clear(2);
  const again = Record.create(store);
  assert.deepStrictEqual([again.data.cleared, again.next()], [[1, 2], 3]);
  for (let n = 3; n <= 12; n++) again.clear(n);
  assert.equal(again.next(), null);
});
