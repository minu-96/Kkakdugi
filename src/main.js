// 흐름: 처음 화면(빈 식탁) → 고르는 화면 → 방. 1/60초 걸음을 흐른 시간만큼 셈하고 그린다
(function (root) {
  "use strict";
  const { data, rules, record, text, view: views, input: inputs, dev } = root.KD;
  const { FEEL, INPUT, ROOMS, TOY, RULES, GATE_ROOMS } = data;
  const canvas = document.getElementById("table"), ui = document.getElementById("ui");
  const view = views.create(canvas);
  const el = (tag, props, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };
  const button = (label, what, props) => { const b = el("button", { type: "button", textContent: label, ...props }); b.addEventListener("click", what); return b; };
  const params = new URLSearchParams(location.search);
  let storage;
  try { storage = root.localStorage; storage.getItem("x"); } catch { storage = null; }
  const rec = record.create(storage || { getItem: () => null, setItem: () => { throw new Error("저장 막힘"); } });
  view.calm(rec.data.calm);

  // mode: toy(빈 식탁) | pick(고르는 화면) | room
  let mode = "toy", room = 0, rule = rec.data.pick, s = rules.start(TOY, rule), cur = null;
  let paused = false, lost = null, ended = 0, intro = 0, leaving = null;
  let buffered = null, acc = 0, last = null, idle = 0, touched = false, guess = null, guessKey = "";

  // ── 화면의 말과 단추 ──
  const title = el("h1", { textContent: text.title }), pull = el("p", { className: "pull", textContent: text.pull }), ruleLine = el("p", { className: "rule", textContent: text.ruleLine });
  const startScreen = el("div", { className: "start" }, title, pull, ruleLine);
  const introText = el("div", { className: "intro", hidden: true }), lostText = el("div", { className: "lost", hidden: true });
  const pauseButton = button("", () => pause(true), { className: "pausebtn", hidden: true });
  pauseButton.setAttribute("aria-label", text.pauseButton);

  // 멈춤 메뉴
  const calmButton = button(text.calm, () => { rec.data.calm = !rec.data.calm; rec.save(); view.calm(rec.data.calm); paintMenu(); });
  const copyButton = button(text.copy, copyRecord);
  const noSave = el("p", { textContent: text.nosave });
  const copyWhat = el("p", { textContent: text.copyWhat });
  const menu = el("div", { className: "menu", hidden: true },
    button(text.resume, () => pause(false)), button(text.restart, () => { quit(); enter(room); }), button(text.rooms, () => { quit(); showPick(); }),
    calmButton, copyButton, copyWhat, noSave);
  function paintMenu() {
    calmButton.setAttribute("aria-pressed", String(rec.data.calm));
    noSave.hidden = rec.saves;
  }

  // 고르는 화면 (관문). 관문이 끝나면 없앤다
  const sentence = el("p");
  const candidateButtons = RULES.map((name) => button(text.candidates[name][0], () => { setRule(name); }));
  const chooseButton = button(text.choose, () => { rec.data.chosen = rec.data.chosen === rule ? null : rule; rec.save(); paintPick(); }, { className: "choose" });
  const pick = el("div", { className: "pick", hidden: true },
    el("div", { className: "row" }, ...candidateButtons), sentence,
    ...GATE_ROOMS.map((n) => button(`${n} ${ROOMS[n - 1].name}`, () => enter(n))), chooseButton);
  function paintPick() {
    candidateButtons.forEach((b, i) => b.setAttribute("aria-pressed", String(RULES[i] === rule)));
    sentence.textContent = text.candidates[rule][1];
    chooseButton.setAttribute("aria-pressed", String(rec.data.chosen === rule));
  }
  function setRule(name) { rule = name; rec.data.pick = name; rec.save(); paintPick(); }

  ui.append(startScreen, introText, lostText, pauseButton, menu, pick);

  function placeText() {
    const top = Math.max(8, view.layout.oy - 96);     // 식탁 위쪽. 멈출 자리를 가리지 않게
    title.style.top = `${top}px`;
    pull.style.top = `${top + 48}px`;
    introText.style.top = `${view.layout.oy + view.layout.cell * 6.2}px`;
    lostText.style.top = `${view.layout.oy + view.layout.cell * V_H + 16}px`;
  }
  const V_H = data.V.h;

  // ── 흐름 ──
  function fresh(next) {
    mode = next; paused = false; lost = null; ended = 0; leaving = null; buffered = null; guessKey = ""; acc = 0; intro = 0;
    input.cancel(); view.reset();
    startScreen.hidden = next !== "toy"; pick.hidden = next !== "pick"; menu.hidden = true;
    pauseButton.hidden = next !== "room" || room === 1;    // 첫 방에는 멈춤 단추도 없음
    introText.hidden = true; lostText.hidden = true;
  }
  function showToy() { quit(); room = 0; s = rules.start(TOY, rule); fresh("toy"); touched = false; idle = 0; }
  function showPick() { cur = null; fresh("pick"); paintPick(); }
  // entering: 방에 들어설 때만 이름을 보인다. 다시 할 때는 바로
  function enter(n, entering = true) {
    room = n; s = rules.start(ROOMS[n - 1], rule); cur = rec.open(n, rule, dev.changed()); fresh("room");
    if (entering) { intro = FEEL.intro; introText.textContent = `${n} ${ROOMS[n - 1].name}`; introText.hidden = false; }
  }
  function quit() { if (mode === "room" && cur) rec.close(cur, s, "그만"); cur = null; }
  function pause(yes) {
    if (mode !== "room" || s.end) return;
    paused = yes; menu.hidden = !yes; pauseButton.hidden = yes || room === 1; input.cancel(); buffered = null;
    if (yes) { copyButton.textContent = text.copy; menu.querySelector(".copybox")?.remove(); paintMenu(); }
  }

  function finish() {
    ended = s.end === "이김" ? FEEL.won : FEEL.lost;
    rec.close(cur, s, s.end); cur = null;
    pauseButton.hidden = true; input.cancel();
    if (s.end === "짐") { lostText.textContent = text.lost[s.why]; lostText.hidden = false; }
  }

  // ── 기록 복사 ──
  function copyOld(value) {                       // http로 연 휴대폰에서는 새 방식이 막혀 있다
    const box = el("textarea", { value, readOnly: true });
    box.style.cssText = "position:fixed;left:0;top:0;opacity:0;font-size:16px";
    document.body.append(box); box.select(); box.setSelectionRange(0, value.length);
    let ok = false;
    try { ok = document.execCommand("copy"); } catch { /* 안 됨 */ }
    box.remove();
    return ok;
  }
  async function copyRecord() {
    // 멈춘 판까지 담는다
    const open = cur && cur.flicks.length ? [{ ...cur, result: "멈춤", t: Math.round(s.t * 10) / 10, n: s.n, left: s.ants.length + s.stuck.length }] : [];
    const value = record.report({ ...rec.data, attempts: [...rec.data.attempts, ...open] });
    let ok = false;
    try { if (root.isSecureContext && navigator.clipboard) { await navigator.clipboard.writeText(value); ok = true; } } catch { /* 아래 방식으로 */ }
    if (!ok) ok = copyOld(value);
    if (ok) copyButton.textContent = text.copied;
    else {                                        // 둘 다 안 되면 글을 골라 놓은 칸을 보여 줌
      menu.querySelector(".copybox")?.remove();
      const box = el("textarea", { value, readOnly: true, className: "copybox" });
      copyWhat.after(box); box.focus(); box.select();
    }
    root.KD.app.copied = value;
  }

  // ── 당기기 ──
  function doFlick(ang, pow) {
    if (cur) cur.flicks.push([s.n, ang, pow]);
    if (s.stuck.length) { rec.data.guides++; rec.save(); }
    rules.flick(s, ang, pow);
    buffered = null;
    if (mode === "toy" && !params.has("toy") && !params.has("dev") && leaving === null) leaving = FEEL.go;   // 깍두기를 튕겨야 시작됨
  }
  const input = inputs.create(canvas, {
    press() {
      idle = 0; touched = true;
      if (mode === "room" && s.end === "짐") enter(room, false);     // 누르면 바로 다시
    },
    release(aim, pulled) {
      idle = 0;
      if (mode === "pick" || paused || s.end) return;
      if (rec.data.first === null) { rec.data.first = pulled ? "당기기" : "두드리기"; rec.save(); }
      if (!aim) return;
      if (rules.canFlick(s)) doFlick(aim.ang, aim.pow);
      else buffered = { ang: aim.ang, pow: aim.pow, until: s.t + INPUT.buffer };   // 곧 멈추면 그때 나감
    },
  });

  function handle() {
    for (const e of s.ev) { view.react(e, s); rec.event(cur, e); if (e.type === "다침" && s.end === "짐") lost = e; }
    s.ev.length = 0;
  }
  function step() {
    rules.step(s);
    handle();
    if (buffered) {
      if (rules.canFlick(s)) doFlick(buffered.ang, buffered.pow);
      else if (s.t > buffered.until) buffered = null;
    }
  }

  // 멈출 자리는 겨눔이나 판이 바뀔 때만 다시 셈한다
  function predict(aim) {
    const key = [aim.ang.toFixed(3), aim.pow.toFixed(3), s.me.x.toFixed(2), s.me.y.toFixed(2), s.stuck.length, s.things.map((o) => +o.on).join(""), data.V.vmax, data.V.rub].join();
    if (key !== guessKey) { guess = rules.predict(s, aim.ang, aim.pow); guessKey = key; }
    return guess;
  }

  function advance(dt) {
    if (mode === "pick" || paused) return;
    if (view.frozen()) acc = 0;
    else { acc += dt; while (acc >= rules.DT && !s.end) { step(); acc -= rules.DT; if (view.frozen()) { acc = 0; break; } } }
    if (intro > 0 && (intro -= dt) <= 0) introText.hidden = true;
    if (mode === "room" && s.end) {
      if (!ended) finish();
      else if ((ended -= dt) <= 0) { if (s.end === "이김") showPick(); else enter(room, false); }
    }
    if (mode === "toy" && leaving !== null && rules.canFlick(s) && !input.drag() && (leaving -= dt) <= 0) showPick();
  }

  function frame(now) {
    const dt = last === null ? 0 : Math.min(0.1, (now - last) / 1000);
    last = now;
    advance(dt);
    handle();
    view.tick(paused ? 0 : dt, mode === "pick" ? null : s);
    idle += input.drag() ? 0 : dt;
    const raw = mode === "pick" || paused || s.end ? null : input.aim();
    const aim = raw ? { ...raw, ready: rules.canFlick(s) } : null;
    view.draw({
      s, aim, guess: aim ? predict(aim) : null, drag: aim || (input.drag() && mode !== "pick" && !paused) ? input.drag() : null,
      idle: mode === "toy" && idle > FEEL.idle && !touched ? idle - FEEL.idle : null,
      total: mode === "room" ? ROOMS[room - 1].ants.length : 0,
      guide: rec.data.guides < FEEL.guides,
      lost: mode === "room" && s.end === "짐" ? lost : null,
    });
    requestAnimationFrame(frame);
  }

  root.addEventListener("resize", () => { view.resize(); placeText(); });
  // 화면이 가려지면 바로 멈추고, 돌아오면 멈춘 채로
  let hiddenAt = null;
  document.addEventListener("visibilitychange", () => {
    last = null;
    if (document.hidden) { hiddenAt = performance.now(); pause(true); input.cancel(); }
    else if (hiddenAt !== null) { if (cur) cur.hidden += Math.round((performance.now() - hiddenAt) / 100) / 10; hiddenAt = null; }
  });
  document.title = text.title;
  dev.mount(ui, view, dev.rooms((n) => { quit(); if (n) enter(n); else showToy(); }, {
    get: () => rule,
    set: (name) => { setRule(name); if (mode === "room") { quit(); enter(room); } },
  }));
  placeText();
  // 확인 도구(tools/shoot.js)가 읽는 곳
  root.KD.app = { state: () => s, mode: () => mode, view, rec, copied: null };
  requestAnimationFrame(frame);
})(this);
