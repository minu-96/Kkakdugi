// 도움 셋, 안 다침 표시, 진 자리 지도(DEV-005) 확인: tools/shoot.js가 부른다
"use strict";
module.exports = async function help({ c, PAGE, look, tmp, check, problems }) {
  const state = () => c.run("(() => { const s = KD.app.state(), d = KD.app.rec.data; return { n: s.n, end: s.end, lives: s.lives, tell: s.tell, mode: KD.app.mode(), room: KD.app.room(), clean: d.clean.slice(), help: { ...d.help }, offer: !document.querySelector('.offer').hidden }; })()");
  const until = async (expression, ms = 30000) => { for (let i = 0; i < ms / 50; i++) { if (await c.run(expression)) return true; await c.sleep(50); } problems.push(`끝내 안 됨: ${expression}`); return false; };
  const layout = async (where) => { for (const bad of await c.layout()) problems.push(`${where}: ${bad}`); };
  const pressed = (scope, label) => c.run(`[...document.querySelectorAll(${JSON.stringify(scope + " button")})].find((b) => b.textContent === ${JSON.stringify(label)}).getAttribute("aria-pressed")`);
  const lose = async () => { await c.run("KD.app.state().lives = 1"); await until("KD.app.state().end === '짐'"); };
  const retry = () => until("!KD.app.state().end", 4000);
  const [SLOW, LIVES, TELL] = ["겨누는 동안 느리게", "목숨 다섯", "개미가 천천히 덮침"];

  for (const [w, h] of [[375, 667], [1280, 800], [390, 844]]) {
    const at = `${w}×${h}`;
    await c.size(w, h, w < 800);
    await c.open(PAGE); await c.run("localStorage.clear(); KD.app.rec.data.cleared = [1]; KD.app.rec.save()");
    await c.run("localStorage.setItem('kkakdugi', JSON.stringify({ v: 1, attempts: [], cleared: [1] }))");
    await c.open(PAGE); await c.tap("이어서");
    check((await state()).room === 2, `${at}: 2번 방이 아님`);

    // 세 번 지면 아래에 도움 셋
    for (let i = 1; i <= 3; i++) {
      check(!(await state()).offer, `${at}: ${i - 1}번 졌는데 도움이 보임`);
      await lose(); await c.sleep(150);
      if (i === 3) { await layout(`${at} 진 까닭`); await c.shot(tmp(`lost3_${w}`)); }
      await retry();
    }
    check((await state()).offer, `${at}: 세 번 졌는데 도움이 안 보임`);
    await c.sleep(1200);
    await layout(`${at} 도움`);
    check((await state()).lives === 3, `${at}: 안 골랐는데 바뀜`);
    await c.shot(tmp(`offer_${w}`));
    await lose(); await c.sleep(150);
    await layout(`${at} 도움과 진 까닭`);
    await c.shot(tmp(`lost4_${w}`));
    await retry();

    // 안 튕긴 판에서는 바로
    await c.tap(LIVES);
    check((await state()).lives === 5 && (await pressed(".offer", LIVES)) === "true", `${at}: 목숨 다섯이 안 켜짐`);
    await c.tap(TELL);
    check((await state()).tell === 1.2, `${at}: 천천히 덮침이 안 켜짐`);
    await c.sleep(1300); await c.shot(tmp(`five_${w}`));

    // 튕긴 뒤에 끄면 다음 시도부터
    await c.drag(w / 2, h * 0.7, w / 2, h * 0.7 + 30); await c.sleep(200);
    await c.tap("멈춤");
    await c.tap(LIVES);
    await layout(`${at} 멈춤`);
    if (w !== 390) await c.shot(tmp(`menu_${w}`));
    await c.tap("계속");
    check((await state()).lives >= 4, `${at}: 튕긴 판의 목숨이 바로 바뀜`);
    await c.tap("멈춤"); await c.tap("처음부터");
    check((await state()).lives === 3 && (await state()).tell === 1.2, `${at}: 다음 시도에 안 바뀜`);
  }

  // 겨누는 동안 느리게: 당기는 동안만 걸음이 절반
  const rate = async () => { const a = (await state()).n; await c.sleep(1000); return (await state()).n - a; };
  await c.tap("멈춤"); await c.tap(TELL); await c.tap(SLOW); await c.tap("계속");
  const free = await rate();
  await c.press(195, 700); await c.move(195, 700, 195, 760); await c.sleep(100);
  const aiming = await rate();
  await c.move(195, 760, 195, 700); await c.lift();
  check(free > 45 && aiming < free * 0.65 && aiming > free * 0.35, `느리게 겨누기: 그냥 ${free}걸음, 당기는 동안 ${aiming}걸음`);

  // 다시 열어도 남음
  await c.open(PAGE); await c.tap("이어서");
  const kept = await state();
  check(kept.help.slow === true && !kept.help.lives && !kept.help.tell, `도움이 안 남음 ${JSON.stringify(kept.help)}`);

  // 한 번도 안 다치고 이기면 고춧가루. 다치고 이기면 없음
  await c.run("(() => { const s = KD.app.state(); s.ants.length = 0; s.stuck.length = 0; })()");
  await until("KD.app.room() === 3", 4000);
  await c.run("(() => { const s = KD.app.state(), me = s.me; s.safe = 0; me.x = 5; me.y = 13.9; me.vx = 0; me.vy = 9; s.rim = '왼오위'; })()");
  await c.sleep(300);
  check((await state()).lives === 2, "3번 방에서 안 다침");
  await c.run("(() => { const s = KD.app.state(); s.ants.length = 0; s.stuck.length = 0; })()");
  await until("KD.app.room() === 4", 4000);
  check(JSON.stringify((await state()).clean) === "[2]", `안 다친 방: ${(await state()).clean}`);
  await c.sleep(1200); await c.tap("멈춤"); await c.tap("방 고르기"); await c.sleep(150);
  await layout("390×844 길");
  check(await c.run("[...document.querySelectorAll('.cell.clean b')].map((b) => b.textContent).join() === '2'"), "고춧가루 칸이 다름");
  await c.shot(tmp("map_pepper"));

  // 복사한 글에 시도마다 남은 개미
  await c.tap("2 둘이 온다"); await c.sleep(200);
  await c.tap("멈춤"); await c.tap(SLOW); await c.tap("기록 복사"); await c.sleep(300);
  const copied = await c.run("KD.app.copied");
  check(copied && copied.includes("| 판 | 시도마다 남은 개미 |"), "복사한 글에 남은 개미 표가 없음");

  // 시험 메뉴: 안 다침, 진 자리 지도
  await c.open(PAGE);
  await c.run("(() => { const at = (x, y, why, t) => ({ room: 4, rule: '묻히기', result: '짐', why, at: [x, y], t, left: 1, flicks: [] }); KD.app.rec.data.attempts.push(at(0.2, 5, '떨어짐', 6), at(3, 4.2, '물림', 12), at(6.8, 8, '물림', 21)); KD.app.rec.save(); })()");
  await c.open(`${PAGE}?dev`);
  await c.tap("?dev"); await c.tap("안 다침"); await c.tap("진 자리 지도"); await c.tap("4 턱이 없다"); await c.tap("?dev");
  await c.sleep(300);
  for (let i = 0; i < 3; i++) { await c.run("(() => { const s = KD.app.state(); s.safe = 0; s.me.x = 0.6; s.me.vx = -9; s.me.vy = 0; })()"); await c.sleep(300); }
  check((await state()).lives === 3 && !(await state()).end, "안 다침인데 다침");
  await c.shot(tmp("deaths"));
};
