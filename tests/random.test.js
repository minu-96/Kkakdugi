// 아무렇게나 2,000판을 5분까지 둔다 (MAKE-06 '자동 플레이 테스트')
"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const Sim = require("../docs/balance/sim/kkakdugi-sim.js");
const Data = require("../src/data.js");
const Rules = require("../src/rules.js");

test("아무렇게나 2,000판: 끝나지 않는 판 0, 식탁 밖에서 걷는 개미 0", () => {
  let endless = 0, outside = 0, won = 0;
  for (let g = 0; g < 2000; g++) {
    const rand = Sim.rng(9000 + g), s = Rules.start(Data.ROOMS[g % 12], Data.RULES[g % 3]);
    let wait = rand();
    while (!s.end && s.t < 300) {
      if (Rules.canFlick(s) && (wait -= Rules.DT) <= 0) { Rules.flick(s, rand() * 2 * Math.PI, rand()); wait = rand(); }
      Rules.step(s);
      s.ev.length = 0;
      for (const a of s.ants) if (a.st === "걷기" && (a.x < 0 || a.x > Data.V.w || a.y < 0 || a.y > Data.V.h)) outside++;
    }
    if (!s.end) endless++;
    if (s.end === "이김") won++;
  }
  console.log(`2000판: 이김 ${won}, 안 끝남 ${endless}, 밖에서 걷는 걸음 ${outside}`);
  assert.equal(endless, 0);
  assert.equal(outside, 0);
});
