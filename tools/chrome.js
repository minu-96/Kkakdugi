// 화면 없는 Chrome을 띄워 다루는 도구 (설치할 꾸러미 없음. Node의 WebSocket과 Chrome의 DevTools)
"use strict";
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { spawn } = require("node:child_process");

const CHROME = process.env.CHROME || "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const sleep = (ms) => new Promise((done) => setTimeout(done, ms));

async function launch(problems) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "kkakdugi-"));
  const proc = spawn(CHROME, ["--headless=new", "--remote-debugging-port=0", `--user-data-dir=${dir}`, "--no-first-run", "--hide-scrollbars", "about:blank"], { stdio: "ignore" });
  const file = path.join(dir, "DevToolsActivePort");
  for (let i = 0; i < 100 && !fs.existsSync(file); i++) await sleep(100);
  await sleep(300);
  const port = fs.readFileSync(file, "utf8").split("\n")[0];
  const pages = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
  const ws = new WebSocket(pages.find((p) => p.type === "page").webSocketDebuggerUrl);
  await new Promise((done) => (ws.onopen = done));
  let id = 0;
  const waiting = new Map();
  ws.onmessage = (m) => {
    const msg = JSON.parse(m.data);
    if (msg.id) { waiting.get(msg.id)(msg); waiting.delete(msg.id); return; }
    if (msg.method === "Runtime.exceptionThrown") problems.push(`오류: ${msg.params.exceptionDetails.exception?.description || msg.params.exceptionDetails.text}`);
    if (msg.method === "Runtime.consoleAPICalled" && msg.params.type === "error") problems.push(`콘솔 오류: ${msg.params.args.map((a) => a.value || a.description).join(" ")}`);
    if (msg.method === "Log.entryAdded" && msg.params.entry.level === "error") problems.push(`콘솔 오류: ${msg.params.entry.text}`);
  };
  const send = (method, params = {}) => new Promise((done, fail) => {
    const n = ++id;
    waiting.set(n, (msg) => (msg.error ? fail(new Error(`${method}: ${msg.error.message}`)) : done(msg.result)));
    ws.send(JSON.stringify({ id: n, method, params }));
  });
  await send("Page.enable");
  await send("Runtime.enable");
  await send("Log.enable");

  const run = async (expression) => {
    const r = await send("Runtime.evaluate", { expression, returnByValue: true, awaitPromise: true });
    if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text);
    return r.result.value;
  };
  // 화면 크기. 휴대폰이면 손가락 입력
  const size = async (width, height, phone) => {
    await send("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor: phone ? 2 : 1, mobile: phone });
    await send("Emulation.setTouchEmulationEnabled", { enabled: phone });
  };
  const open = async (url) => { await send("Page.navigate", { url }); await sleep(700); };
  const touch = (type, x, y) => send("Input.dispatchTouchEvent", { type, touchPoints: type === "touchEnd" ? [] : [{ x, y }] });
  const press = (x, y) => touch("touchStart", x, y);
  const move = async (x0, y0, x1, y1, n = 6) => { for (let i = 1; i <= n; i++) await touch("touchMove", x0 + (x1 - x0) * i / n, y0 + (y1 - y0) * i / n); };
  const lift = () => touch("touchEnd");
  const drag = async (x0, y0, x1, y1) => { await press(x0, y0); await move(x0, y0, x1, y1); await sleep(50); await lift(); };
  // 글자가 같은 보이는 단추를 눌렀다 뗌
  const tap = async (label) => {
    // 같은 글의 단추가 여럿이면 다른 것에 가리지 않고 맨 위에 있는 것
    const at = await run(`(() => { for (const b of document.querySelectorAll("button")) { if (!b.offsetParent || (b.textContent.trim() !== ${JSON.stringify(label)} && b.getAttribute("aria-label") !== ${JSON.stringify(label)})) continue; b.scrollIntoView({ block: "nearest" }); const r = b.getBoundingClientRect(), x = r.x + r.width / 2, y = r.y + r.height / 2; if (b.contains(document.elementFromPoint(x, y))) return [x, y]; } return null; })()`);
    if (!at) throw new Error(`단추가 없음: ${label}`);
    await press(at[0], at[1]); await lift(); await sleep(120);
  };
  const shot = async (file) => {
    const r = await send("Page.captureScreenshot", { format: "jpeg", quality: 82 });
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, Buffer.from(r.data, "base64"));
  };
  // 넘치는 화면, 작은 단추, 화면 밖으로 나간 글
  const layout = () => run(`(() => {
    const bad = [];
    if (document.documentElement.scrollWidth > innerWidth || document.documentElement.scrollHeight > innerHeight) bad.push("화면 넘침");
    for (const n of document.querySelectorAll("button, h1, p")) {
      if (!n.offsetParent) continue;
      const r = n.getBoundingClientRect(), name = n.textContent.trim() || n.getAttribute("aria-label");
      if (n.tagName === "BUTTON" && (r.width < 47.5 || r.height < 47.5)) bad.push("48보다 작은 단추: " + name);
      if (!n.closest(".devpanel") && (r.left < -0.5 || r.right > innerWidth + 0.5 || r.top < -0.5 || r.bottom > innerHeight + 0.5)) bad.push("화면 밖: " + name);
    }
    return bad;
  })()`);
  const close = async () => { ws.close(); proc.kill(); await sleep(300); fs.rmSync(dir, { recursive: true, force: true }); };
  return { send, run, size, open, press, move, lift, drag, tap, shot, layout, close, sleep };
}
module.exports = { launch };
