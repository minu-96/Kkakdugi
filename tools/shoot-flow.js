// 열두 방의 흐름(DEV-004) 확인과 기준 화면: tools/shoot.js가 부른다
"use strict";
module.exports = async function flow({ c, PAGE, look, tmp, check, problems, notes }) {
  const state = () => c.run("(() => { const s = KD.app.state(); return { x: s.me.x, y: s.me.y, rule: s.rule, end: s.end, why: s.why, lives: s.lives, stuck: s.stuck.length, mode: KD.app.mode(), room: KD.app.room(), n: s.n, cleared: KD.app.rec.data.cleared.slice() }; })()");
  const until = async (expression, ms = 30000) => { for (let i = 0; i < ms / 50; i++) { if (await c.run(expression)) return true; await c.sleep(50); } problems.push(`끝내 안 됨: ${expression}`); return false; };
  const layout = async (where) => { for (const bad of await c.layout()) problems.push(`${where}: ${bad}`); };
  const win = () => c.run("(() => { const s = KD.app.state(); s.ants.length = 0; s.stuck.length = 0; })()");
  const inRoom = (n) => until(`KD.app.mode() === 'room' && KD.app.room() === ${n} && !KD.app.state().end`, 5000);
  const fresh = async () => { await c.open(PAGE); await c.run("localStorage.clear()"); await c.open(PAGE); };
  const flick = (w, h) => c.drag(w / 2, h - 130, w / 2 + 16, h - 90);
  const enabled = () => c.run("[...document.querySelectorAll('.cell')].filter((b) => !b.disabled).map((b) => +b.querySelector('b').textContent).sort((a, b) => a - b)");

  // 처음부터 끝까지: 방은 강제로 이기게 해서 흐름만 본다
  for (const [w, h, phone] of [[375, 667, true], [1280, 800, false], [390, 844, true]]) {
    const at = `${w}×${h}`;
    await c.size(w, h, phone);
    await fresh();
    await layout(`${at} 처음`);
    check(await c.run("document.querySelector('.go').hidden"), `${at}: 처음인데 '이어서'가 있음`);
    await c.shot(tmp(`start_${w}`));
    if (phone) await flick(w, h);
    else {
      const mouse = (type, x, y) => c.send("Input.dispatchMouseEvent", { type, x, y, button: "left", buttons: type === "mouseReleased" ? 0 : 1, clickCount: 1 });
      await mouse("mousePressed", 640, 600); await mouse("mouseMoved", 640, 650); await mouse("mouseReleased", 640, 650);
    }
    await inRoom(1);
    check(await c.run("document.querySelector('.pausebtn').hidden"), `${at}: 1번 방에 멈춤 단추`);
    for (let n = 1; n <= 12; n++) {
      if (!(await inRoom(n))) break;
      await c.sleep(150);
      await layout(`${at} ${n}번 방`);
      if (w === 390 && (n === 2 || n === 4)) await c.shot(tmp(`intro_${n}`));
      if (w !== 1280 && (n === 6 || n === 8)) await c.sleep(1100);
      await win();
      if (w !== 1280 && (n === 6 || n === 8)) { await c.sleep(350); await c.shot(tmp(`passer_${n}_${w}`)); }
      await until(`KD.app.rec.data.cleared.includes(${n})`, 3000);
    }
    await until("KD.app.mode() === 'end'", 5000);
    await c.sleep(300); await c.shot(tmp(`homing_${w}`));
    await c.sleep(900);
    await layout(`${at} 끝`);
    await c.shot(tmp(`end_${w}`));
    await c.tap("다시");
    await inRoom(1);
    check((await state()).cleared.length === 12, `${at}: '다시' 뒤 지난 방이 사라짐`);
    // 다시 열면: 이어서 / 방 고르기
    await c.open(PAGE);
    await layout(`${at} 이어서`);
    await c.shot(tmp(`resume_${w}`));
    await c.tap("방 고르기");
    await c.sleep(100);
    await layout(`${at} 길`);
    check((await enabled()).length === 12, `${at}: 다 지났는데 잠긴 방`);
    await c.shot(tmp(`map_all_${w}`));
    await c.open(PAGE); await c.tap("이어서");
    check((await state()).mode === "end", `${at}: 다 지난 뒤 '이어서'가 끝 화면이 아님`);
  }

  // 390×844: 세 방까지 지난 상태의 길
  await fresh(); await flick(390, 844);
  for (const n of [1, 2, 3]) { await inRoom(n); await win(); await until(`KD.app.rec.data.cleared.includes(${n})`, 3000); }
  await inRoom(4);
  await c.sleep(1200); await c.shot(tmp("room4_burner"));
  await c.open(PAGE); await c.tap("방 고르기"); await c.sleep(150);
  check(JSON.stringify(await enabled()) === "[1,2,3,4]", `열린 방: ${await enabled()}`);
  await c.shot(look("S2"));
  await c.tap("2 둘이 온다");
  check((await state()).room === 2 && (await state()).rule === "묻히기", "지난 방으로 못 감");

  // S3: 2번 방, 개미가 벼르는 중 → 물려서 짐
  await until("KD.app.state().ants.some((a) => a.st === '벼름' && a.c < 0.5)");
  await c.shot(look("S3"));
  await until("KD.app.state().end === '짐'");
  await c.sleep(250); await c.shot(tmp("lost_bite"));
  await until("KD.app.state().end === null", 3000);
  check((await state()).mode === "room", "저절로 처음부터가 안 됨");
  await until("KD.app.state().end === '짐'");
  await c.press(195, 700); await c.sleep(60);
  check((await state()).end === null, "눌러도 바로 다시 안 함");
  await c.lift();

  // 1번 방의 늦은 힌트: 붙은 채 8초
  await c.tap("멈춤"); await c.tap("방 고르기"); await c.tap("1 털어 내기");
  await c.sleep(100);
  await c.run("(() => { const s = KD.app.state(), a = s.ants[0]; s.me.x = a.x; s.me.y = a.y + 1.1; s.me.vx = 0; s.me.vy = -6; })()");
  await c.sleep(9800);
  check((await state()).stuck === 1, "1번 방에서 안 묻음");
  await c.shot(tmp("hint"));

  // S4: 8번 방, 개미를 묻힌 채 당기는 중
  await c.run("KD.app.rec.data.cleared = [1,2,3,4,5,6,7]; KD.app.rec.save()");
  await c.open(PAGE); await c.tap("이어서");
  await inRoom(8);
  for (let i = 0; i < 2; i++) {
    await c.run("(() => { const s = KD.app.state(), a = s.ants[0]; s.me.x = a.x; s.me.y = a.y + 1.1; s.me.vx = 0; s.me.vy = -6; })()");
    await c.sleep(450);
  }
  check((await state()).stuck === 2, `두 마리가 안 묻음 ${JSON.stringify(await state())}`);
  await c.run("(() => { const s = KD.app.state(); s.me.x = 5; s.me.y = 9.5; s.me.vx = s.me.vy = 0; })()");
  await c.press(195, 700); await c.move(195, 700, 150, 745);
  await c.sleep(150); await c.shot(look("S4"));
  await c.lift(); await c.sleep(1400);            // 던져서 다 치우면 다음 방으로 넘어감
  await until("!KD.app.state().end", 4000);

  // 4번 방: 떨어져서 짐
  await c.tap("멈춤"); await c.tap("방 고르기"); await c.tap("4 턱이 없다");
  for (let i = 0; i < 6 && !(await state()).end; i++) { await c.run("(() => { const s = KD.app.state(); s.safe = 0; s.me.x = 0.6; s.me.vx = -9; s.me.vy = 0; })()"); await c.sleep(300); }
  await c.shot(tmp("lost_fall"));
  check((await state()).end === "짐", "떨어짐으로 지지 않음");
  await until("!KD.app.state().end", 4000);             // 저절로 처음부터

  // S5: 멈춤 메뉴(그림)와 기록 복사, 저장
  await c.tap("멈춤"); await c.tap("방 고르기"); await c.tap("2 둘이 온다");
  await c.drag(195, 700, 195, 790); await c.sleep(1200);
  await c.tap("멈춤");
  await c.shot(look("S5"));
  await layout("390×844 멈춤");
  const stopped = (await state()).n;
  await c.sleep(500);
  check((await state()).n === stopped, "멈춤인데 걸음이 감");
  await c.tap("기록 복사"); await c.sleep(300);
  const copied = await c.run("KD.app.copied");
  check(copied && copied.includes("| 판 | 시도 | 걸린 초 | 진 까닭 |"), "복사한 글에 표가 없음");
  check((await c.run("[...document.querySelectorAll('.menu button')].map((b) => b.textContent)")).includes("복사했어요"), "복사 단추 글");
  await c.tap("흔들림 줄이기");
  await c.tap("계속");
  check((await state()).n > stopped, "계속이 안 됨");
  await c.open(PAGE);
  check(await c.run("KD.app.rec.data.attempts.length > 0 && KD.app.rec.data.calm === true && KD.app.rec.data.cleared.length >= 7"), "다시 열면 기록·설정·지난 방이 안 남음");

  // http://로 연 휴대폰처럼 새 복사 방식이 막혔을 때
  await c.tap("이어서"); await c.tap("멈춤");
  await c.run("Object.defineProperty(window, 'isSecureContext', { configurable: true, get: () => false }); window.__old = []; const real = document.execCommand.bind(document); document.execCommand = (name) => { const ok = real(name); window.__old.push([name, ok, document.activeElement.value.slice(0, 20)]); return ok; };");
  await c.tap("기록 복사"); await c.sleep(300);
  const old = await c.run("window.__old");
  check(old.length === 1 && old[0][1] === true && old[0][2].startsWith('{"game"'), `예전 복사 방식: ${JSON.stringify(old)}`);

  // 화면이 가려지면 멈춤
  await c.tap("계속");
  await c.run("Object.defineProperty(document, 'hidden', { configurable: true, get: () => true }); document.dispatchEvent(new Event('visibilitychange'));");
  check(await c.run("!document.querySelector('.menu').hidden"), "가려져도 안 멈춤");

  // 시험 메뉴로 들어간 방은 지난 방에 넣지 않음
  await c.open(`${PAGE}?dev`);
  await c.run("localStorage.clear()"); await c.open(`${PAGE}?dev`);
  await c.tap("?dev"); await c.tap("12 잔칫상"); await c.tap("?dev");
  await c.sleep(300); await c.shot(tmp("room12"));
  const ms = await c.run(`(async () => { const { view } = KD.app, s = KD.app.state(); let total = 0, frames = 0;
    for (let i = 0; i < 240; i++) { if (i % 20 === 0) for (const [x, y] of [[3, 4], [7, 7], [5, 10]]) view.react({ type: "후추", x, y }, s);
      const t = performance.now(); view.draw({ s, total: 5 }); document.getElementById("table").getContext("2d").getImageData(0, 0, 1, 1); total += performance.now() - t; frames++; await new Promise(requestAnimationFrame); }
    return total / frames; })()`);
  notes.push(`개미 다섯 + 고리: 한 장 그리는 데 평균 ${ms.toFixed(2)}ms (화면 없는 Chrome, 390×844. 휴대폰 아님)`);
  await win(); await c.sleep(1300);
  check((await state()).cleared.length === 0, "시험 메뉴의 승리가 저장됨");

  // 저장이 막힌 기기: 켜 둔 동안은 이어짐
  await c.send("Page.addScriptToEvaluateOnNewDocument", { source: "if (location.search.includes('nosave')) Storage.prototype.setItem = () => { throw new Error('막힘'); };" });
  await c.open(`${PAGE}?nosave`);
  await flick(390, 844); await inRoom(1); await win(); await inRoom(2);
  await c.tap("멈춤");
  check(await c.run("document.querySelector('.menu').textContent.includes('이 기기에서는 저장이 안 돼요')"), "저장 안 됨 안내가 없음");
  await c.shot(tmp("nosave"));
  await c.tap("방 고르기");
  check(JSON.stringify(await enabled()) === "[1,2]", `저장 막힘의 열린 방: ${await enabled()}`);
};
