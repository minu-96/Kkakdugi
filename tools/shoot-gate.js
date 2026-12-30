// 재미 관문(DEV-003) 확인과 기준 화면: tools/shoot.js DEV-003이 부른다
"use strict";
module.exports = async function gate({ c, PAGE, look, tmp, check, problems, notes }) {
  const state = () => c.run("(() => { const s = KD.app.state(); return { x: s.me.x, y: s.me.y, rule: s.rule, end: s.end, why: s.why, lives: s.lives, ants: s.ants.map((a) => [a.k, a.st]), stuck: s.stuck.length, mode: KD.app.mode(), n: s.n }; })()");
  const until = async (expression, ms = 30000) => { for (let i = 0; i < ms / 50; i++) { if (await c.run(expression)) return true; await c.sleep(50); } problems.push(`끝내 안 됨: ${expression}`); return false; };
  const layout = async (where) => { for (const bad of await c.layout()) problems.push(`${where}: ${bad}`); };
  const toPick = async (h = 844) => {
    await c.open(PAGE);
    await c.drag(195, h - 120, 195, h - 80);
    await until("KD.app.mode() === 'pick'", 6000);
  };
  const ROOM = { 2: "2 둘이 온다", 4: "4 턱이 없다", 8: "8 늦은 저녁" };

  for (const [w, h, phone] of [[375, 667, true], [1280, 800, false], [390, 844, true]]) {
    await c.size(w, h, phone);
    await c.open(PAGE);
    await c.run("localStorage.clear()");
    if (!phone) {                                   // 컴퓨터: 마우스로 당김
      await c.open(PAGE);
      const mouse = (type, x, y) => c.send("Input.dispatchMouseEvent", { type, x, y, button: "left", buttons: type === "mouseReleased" ? 0 : 1, clickCount: 1 });
      await mouse("mousePressed", 640, 600); await mouse("mouseMoved", 640, 650); await mouse("mouseReleased", 640, 650);
      await until("KD.app.mode() === 'pick'", 6000);
      await layout(`${w}×${h} 고르기`);
      await c.shot(tmp(`pick_${w}`));
      continue;
    }
    await toPick(h);
    await layout(`${w}×${h} 고르기`);
    await c.shot(tmp(`pick_${w}`));
    for (const label of ["가", "나", "다"]) {
      await c.tap(label);
      for (const n of [2, 4, 8]) {
        await c.tap(ROOM[n]);
        await c.sleep(100);
        const before = await state();
        check(before.mode === "room" && before.rule === { 가: "밀기", 나: "누르기", 다: "묻히기" }[label], `${w} ${label} ${n}: 방이 안 열림 ${JSON.stringify(before)}`);
        await c.drag(w / 2, h - 90, w / 2 + 20, h - 40);
        await c.sleep(350);
        const after = await state();
        check(Math.hypot(after.x - before.x, after.y - before.y) > 0.5, `${w} ${label} ${n}: 튕겨도 안 움직임`);
        await layout(`${w}×${h} ${n}번 방`);
        await c.tap("멈춤"); await layout(`${w}×${h} 멈춤`);
        await c.tap("방 고르기");
      }
    }
  }

  // S2: 고르는 화면
  await c.run("localStorage.clear()");
  await toPick();
  await c.tap("다");
  await c.shot(look("S2"));
  await c.tap("이걸로 할래");
  check(await c.run("KD.app.rec.data.chosen") === "묻히기", "'이걸로 할래'가 안 적힘");
  await c.shot(tmp("chosen"));
  await c.tap("이걸로 할래");

  // S3: 2번 방, 개미가 벼르는 중
  await c.tap(ROOM[2]);
  await c.sleep(300);
  await c.shot(tmp("intro"));
  await until("KD.app.state().ants.some((a) => a.st === '벼름' && a.c < 0.5)");
  await c.shot(look("S3"));
  // 가만히 있으면 물려서 짐. 0.8초 동안 문 개미만 크게
  await until("KD.app.state().end === '짐'");
  await c.sleep(250);
  await c.shot(tmp("lost_bite"));
  check((await state()).why === "물림", "진 까닭이 물림이 아님");
  await until("KD.app.state().end === null", 3000);
  check((await state()).mode === "room", "저절로 처음부터가 안 됨");

  // 누르면 바로 다시
  await until("KD.app.state().end === '짐'");
  await c.press(195, 700); await c.sleep(60);
  check((await state()).end === null, "눌러도 바로 다시 안 함");
  await c.lift();
  await c.tap("멈춤"); await c.tap("방 고르기");

  // 4번 방: 떨어져서 짐
  await c.tap(ROOM[4]);
  for (let i = 0; i < 6 && !(await state()).end; i++) { await c.run("(() => { const s = KD.app.state(); s.safe = 0; s.me.x = 0.6; s.me.vx = -9; s.me.vy = 0; })()"); await c.sleep(300); }
  await c.shot(tmp("lost_fall"));
  check((await state()).end === "짐" || (await state()).lives === 3, "떨어짐으로 지지 않음");

  // S4: 8번 방, 개미를 묻힌 채 당기는 중
  await c.open(PAGE); await c.run("localStorage.clear()"); await toPick();
  await c.tap("다"); await c.tap(ROOM[8]);
  for (let i = 0; i < 2; i++) {
    await c.run("(() => { const s = KD.app.state(), a = s.ants[0]; s.me.x = a.x; s.me.y = a.y + 1.1; s.me.vx = 0; s.me.vy = -6; })()");
    await c.sleep(450);
  }
  check((await state()).stuck === 2, `두 마리가 안 묻음 ${JSON.stringify(await state())}`);
  await c.run("(() => { const s = KD.app.state(); s.me.x = 5; s.me.y = 9.5; s.me.vx = s.me.vy = 0; })()");
  await c.press(195, 700); await c.move(195, 700, 150, 745);
  await c.sleep(150);
  await c.shot(look("S4"));
  await c.lift(); await c.sleep(120);
  await c.shot(tmp("thrown"));

  // 이기면 0.8초 조용한 뒤 고르는 화면
  await c.run("(() => { const s = KD.app.state(); s.ants.length = 0; s.stuck.length = 0; })()");
  await c.sleep(300);
  await c.shot(tmp("won"));
  await until("KD.app.mode() === 'pick'", 4000);

  // S5: 멈춤 메뉴와 기록 복사
  await c.tap("가"); await c.tap(ROOM[2]); await c.drag(195, 700, 195, 790); await c.sleep(1500);
  await c.tap("멈춤"); await c.tap("처음부터"); await c.drag(195, 700, 195, 790); await c.sleep(400);
  await c.tap("멈춤");
  await c.shot(look("S5"));
  const stopped = (await state()).n;
  await c.sleep(500);
  check((await state()).n === stopped, "멈춤인데 걸음이 감");
  await c.tap("기록 복사");
  await c.sleep(300);
  const copied = await c.run("KD.app.copied");
  check(copied && copied.includes("| 판 | 시도 | 걸린 초 | 진 까닭 |"), "복사한 글에 표가 없음");
  notes.push("복사한 글:\n" + String(copied).split("\n").slice(1).join("\n"));
  const label = await c.run("[...document.querySelectorAll('.menu button')].map((b) => b.textContent)");
  check(label.includes("복사했어요"), `복사 단추 글: ${label}`);
  await c.tap("흔들림 줄이기");
  await c.shot(tmp("menu_copied"));
  await c.tap("계속");
  check((await state()).n > stopped, "계속이 안 됨");
  await c.open(PAGE);
  check(await c.run("KD.app.rec.data.attempts.length > 0 && KD.app.rec.data.calm === true"), "다시 열면 기록과 설정이 안 남음");

  // 휴대폰에서 http://로 열면 새 복사 방식이 막혀 있다: 예전 방식으로 넘어가는지
  await toPick(); await c.tap(ROOM[2]); await c.tap("멈춤");
  await c.run("Object.defineProperty(window, 'isSecureContext', { configurable: true, get: () => false }); window.__old = []; const real = document.execCommand.bind(document); document.execCommand = (name) => { const ok = real(name); window.__old.push([name, ok, document.activeElement.value.slice(0, 20)]); return ok; };");
  await c.tap("기록 복사"); await c.sleep(300);
  const old = await c.run("window.__old");
  check(old.length === 1 && old[0][1] === true && old[0][2].startsWith('{"game"'), `예전 복사 방식: ${JSON.stringify(old)}`);

  // 화면이 가려지면 멈춤
  await toPick(); await c.tap(ROOM[2]);
  await c.run("Object.defineProperty(document, 'hidden', { configurable: true, get: () => true }); document.dispatchEvent(new Event('visibilitychange'));");
  check(await c.run("!document.querySelector('.menu').hidden"), "가려져도 안 멈춤");

  // 저장이 막힌 기기
  await c.send("Page.addScriptToEvaluateOnNewDocument", { source: "if (location.search.includes('nosave')) Storage.prototype.setItem = () => { throw new Error('막힘'); };" });
  await c.open(`${PAGE}?nosave`);
  await c.drag(195, 700, 195, 740); await until("KD.app.mode() === 'pick'", 6000);
  await c.tap(ROOM[2]); await c.tap("멈춤");
  check(await c.run("document.querySelector('.menu').textContent.includes('이 기기에서는 저장이 안 돼요')"), "저장 안 됨 안내가 없음");
  await c.shot(tmp("nosave"));

  // 시험 메뉴: 열두 방. 개미 다섯과 고리 셋을 그리는 시간 (이 컴퓨터의 화면 없는 Chrome)
  await c.open(`${PAGE}?dev`);
  await c.tap("?dev"); await c.tap("묻히기"); await c.shot(tmp("dev3")); await c.tap("12 잔칫상"); await c.tap("?dev");
  await c.sleep(300);
  await c.shot(tmp("room12"));
  const ms = await c.run(`(async () => { const { view } = KD.app, s = KD.app.state(); let total = 0, frames = 0;
    for (let i = 0; i < 240; i++) { if (i % 20 === 0) for (const [x, y] of [[3, 4], [7, 7], [5, 10]]) view.react({ type: "후추", x, y }, s);
      const t = performance.now(); view.draw({ s, total: 5 }); view.layout; document.getElementById("table").getContext("2d").getImageData(0, 0, 1, 1); total += performance.now() - t; frames++; await new Promise(requestAnimationFrame); }
    return total / frames; })()`);
  notes.push(`개미 다섯 + 고리: 한 장 그리는 데 평균 ${ms.toFixed(2)}ms (화면 없는 Chrome, 390×844. 휴대폰 아님)`);
  for (const [n, name] of [[7, "7 병정개미"], [9, "9 불개미"]]) {
    await c.tap("?dev"); await c.tap(name); await c.tap("?dev"); await c.sleep(1800);
    await c.shot(tmp(`room${n}`));
  }
};
