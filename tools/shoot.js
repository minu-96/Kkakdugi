// index.html을 열어 확인하고 기준 화면을 찍는다: node tools/shoot.js (모두) 또는 node tools/shoot.js DEV-002(빈 식탁) | DEV-004(열두 방의 흐름) | DEV-005(도움과 지도)
// 390×844(휴대폰), 375×667(9:16), 1280×800(컴퓨터)에서 콘솔 오류와 넘침을 보고, 손가락으로 당겨 본다
"use strict";
const os = require("node:os");
const path = require("node:path");
const { launch } = require("./chrome.js");

const root = path.join(__dirname, "..");
const PAGE = `file://${path.join(root, "index.html")}`;
const only = process.argv[2];
let doc = only || "DEV-005";
const look = (name) => path.join(root, "docs/look", `${name}_${doc}_after.jpg`);
const tmp = (name) => path.join(process.env.SHOTS || os.tmpdir(), `${name}.jpg`);
const problems = [], notes = [];
const check = (ok, what) => { if (!ok) problems.push(what); };

(async () => {
  const c = await launch(problems);
  const me = () => c.run("({ x: KD.app.state().me.x, y: KD.app.state().me.y })");
  try {
    const tools = { c, PAGE, look, tmp, check, problems, notes };
    if (only !== "DEV-002" && only !== "DEV-005") await require("./shoot-flow.js")(tools);
    if (only !== "DEV-002" && only !== "DEV-004") await require("./shoot-help.js")(tools);
    if (only === "DEV-004" || only === "DEV-005") return;
    // 빈 식탁. 전부 돌릴 때는 기준 화면(S1)만 DEV-004 이름으로 다시 찍는다
    for (const [w, h, phone] of [[390, 844, true], [375, 667, true], [1280, 800, false]]) {
      await c.size(w, h, phone);
      await c.open(`${PAGE}?toy`);
      for (const bad of await c.layout()) problems.push(`${w}×${h}: ${bad}`);
      await c.shot(tmp(`start_${w}`));
    }
    await c.size(390, 844, true);
    await c.open(`${PAGE}?toy`);
    // 아래로 당기면 위로 감
    const before = await me();
    await c.press(195, 700); await c.move(195, 700, 215, 770);
    await c.sleep(150);
    await c.shot(look("S1"));
    await c.lift(); await c.sleep(1500);
    const after = await me();
    check(after.y < before.y - 1 && after.x < before.x, `당긴 반대쪽으로 안 감: ${JSON.stringify([before, after])}`);
    await c.shot(tmp("after_flick"));
    // 12픽셀 안에서 놓으면 안 감
    const still = await me();
    await c.drag(195, 700, 200, 706); await c.sleep(300);
    check(JSON.stringify(still) === JSON.stringify(await me()), "12픽셀 안인데 움직임");
    // 멈출 자리가 턱 밖: 붉은 X
    await c.open(`${PAGE}?toy`);
    await c.press(300, 720); await c.move(300, 720, 150, 720);        // 왼쪽으로 당기면 열린 오른쪽으로
    await c.sleep(150);
    await c.shot(tmp("danger"));
    await c.lift(); await c.sleep(450);
    await c.shot(tmp("fell"));
    await c.sleep(1500);
    // 4초 동안 안 만지면 손가락 그림
    await c.open(`${PAGE}?toy`);
    await c.sleep(4800);
    await c.shot(tmp("idle"));
    // 후추통: 터지는 순간
    await c.run("(() => { const s = KD.app.state(), o = s.things.find((t) => t.k === '후추'); s.me.x = o.x; s.me.y = o.y + 2.2; s.me.vx = 0; s.me.vy = -12; })()");
    await c.sleep(260);
    await c.shot(tmp("puff"));
    // 시험 메뉴
    await c.open(`${PAGE}?toy&dev`);
    await c.tap("?dev");
    await c.shot(tmp("dev"));
    for (const bad of await c.layout()) problems.push(`시험 메뉴: ${bad}`);
    await c.tap("두 배");
    check(await c.run("KD.data.V.vmax") === 32, "두 배가 안 됨");
    await c.tap("두 배");
    check(await c.run("KD.data.V.vmax") === 16, "다시 눌러도 안 돌아옴");
    await c.tap("흔들림");
    check(await c.run("KD.app.view.on.shake") === false, "흔들림이 안 꺼짐");
  } catch (e) {
    problems.push(`확인이 중간에 멈춤: ${e.message}${(e.stack.match(/shoot-flow\.js:\d+/) || [""])[0]}`);
  } finally {
    await c.close();
    if (notes.length) console.log(notes.join("\n"));
    console.log(problems.length ? `문제 ${problems.length}개\n- ${problems.join("\n- ")}` : "문제 0개");
    process.exitCode = problems.length ? 1 : 0;
  }
})();
