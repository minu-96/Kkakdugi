// 흐름. 1/60초 걸음을 흐른 시간만큼 셈하고, 그린다
(function (root) {
  "use strict";
  const { data, rules, text, view: views, input: inputs, dev } = root.KD;
  const { FEEL, INPUT } = data;
  const canvas = document.getElementById("table"), ui = document.getElementById("ui");
  const view = views.create(canvas);
  const el = (tag, props, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };

  let s = rules.start(data.TOY, "묻히기");
  let buffered = null, acc = 0, last = null, idle = 0, touched = false, guess = null, guessKey = "";

  // 처음 화면의 말
  const title = el("h1", { textContent: text.title }), pull = el("p", { className: "pull", textContent: text.pull }), ruleLine = el("p", { className: "rule", textContent: text.ruleLine });
  const startScreen = el("div", { className: "start" }, title, pull, ruleLine);
  ui.append(startScreen);
  function placeText() {
    const top = Math.max(8, view.layout.oy - 96);     // 식탁 위쪽. 멈출 자리를 가리지 않게
    title.style.top = `${top}px`;
    pull.style.top = `${top + 48}px`;
  }

  function doFlick(ang, pow) { rules.flick(s, ang, pow); buffered = null; }

  const input = inputs.create(canvas, {
    press() { idle = 0; touched = true; },
    release(aim) {
      idle = 0;
      if (!aim) return;
      if (rules.canFlick(s)) doFlick(aim.ang, aim.pow);
      else buffered = { ang: aim.ang, pow: aim.pow, until: s.t + INPUT.buffer };   // 곧 멈추면 그때 나감
    },
  });

  function step() {
    rules.step(s);
    for (const e of s.ev) view.react(e, s);
    s.ev.length = 0;
    if (buffered) {
      if (rules.canFlick(s)) doFlick(buffered.ang, buffered.pow);
      else if (s.t > buffered.until) buffered = null;
    }
  }

  // 멈출 자리는 겨눔이나 판이 바뀔 때만 다시 셈한다
  function predict(aim) {
    const key = [aim.ang.toFixed(3), aim.pow.toFixed(3), s.me.x.toFixed(2), s.me.y.toFixed(2), s.stuck.length, s.things.map((o) => +o.on).join(""), rules.DT, data.V.vmax, data.V.rub].join();
    if (key !== guessKey) { guess = rules.predict(s, aim.ang, aim.pow); guessKey = key; }
    return guess;
  }

  function frame(now) {
    const dt = last === null ? 0 : Math.min(0.1, (now - last) / 1000);
    last = now;
    if (view.frozen()) acc = 0;
    else { acc += dt; while (acc >= rules.DT) { step(); acc -= rules.DT; if (view.frozen()) { acc = 0; break; } } }
    if (s.ev.length) { for (const e of s.ev) view.react(e, s); s.ev.length = 0; }
    view.tick(dt, s);
    idle += input.drag() ? 0 : dt;
    const raw = input.aim();
    const aim = raw ? { ...raw, ready: rules.canFlick(s) } : null;
    view.draw({ s, aim, guess: aim ? predict(aim) : null, drag: input.drag(), idle: idle > FEEL.idle && !touched ? idle - FEEL.idle : null });
    requestAnimationFrame(frame);
  }

  root.addEventListener("resize", () => { view.resize(); placeText(); });
  document.addEventListener("visibilitychange", () => { last = null; input.cancel(); });
  document.title = text.title;
  dev.mount(ui, view);
  placeText();
  root.KD.app = { state: () => s, view };          // 확인 도구(tools/shoot.js)가 읽는 곳
  requestAnimationFrame(frame);
})(this);
