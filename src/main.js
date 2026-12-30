// 흐름: 처음 화면(빈 식탁) → 방 1~12 → 끝. 방 고르기는 김치통까지의 길. 1/60초 걸음을 흐른 시간만큼 셈하고 그린다
(function (root) {
  "use strict";
  const { data, rules, record, text, view: views, input: inputs, dev } = root.KD;
  const { FEEL, INPUT, ROOMS, TOY, END, RULE, HELP } = data;
  const canvas = document.getElementById("table"), ui = document.getElementById("ui");
  const view = views.create(canvas);
  const el = (tag, props, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };
  const button = (label, what, props) => { const b = el("button", { type: "button", textContent: label, ...props }); b.addEventListener("click", what); return b; };
  const params = new URLSearchParams(location.search);
  let storage;
  try { storage = root.localStorage; storage.getItem("x"); } catch { storage = null; }
  const rec = record.create(storage || { getItem: () => null, setItem: () => { throw new Error("저장 막힘"); } });
  view.calm(rec.data.calm);

  // mode: toy(처음 화면, 빈 식탁) | map(방 고르기) | room | end(끝 화면). rule은 시험 메뉴에서만 바뀐다
  const devRun = params.has("dev"), plain = !devRun && !params.has("toy");
  let mode = "toy", room = 0, rule = RULE, s = rules.start(TOY, rule), cur = null, hintT = 0, homeT = 0;
  let offer = false, applied = "";                       // offer: 도움 셋을 아래에 보임. applied: 이 판에 쓴 목숨·벼름 도움
  let paused = false, lost = null, ended = 0, intro = 0, leaving = null;
  let buffered = null, acc = 0, last = null, idle = 0, touched = false, guess = null, guessKey = "";

  // ── 글 없는 그림 ──
  function jarArt() {
    return `<svg viewBox="0 0 92 100" aria-hidden="true"><path d="M24 24C-4 42 6 90 28 94H64C86 90 96 42 68 24Z" fill="#8a5236" stroke="#241509" stroke-width="4"/><rect x="14" y="10" width="64" height="16" rx="7" fill="#a9684a" stroke="#241509" stroke-width="4"/><circle cx="46" cy="6" r="5" fill="#a9684a" stroke="#241509" stroke-width="3"/><rect x="34" y="50" width="24" height="24" rx="6" fill="#e2502c" stroke="#241509" stroke-width="3"/></svg>`;
  }
  // 세 칸: 부딪힘 → 붙음 → 반대로 튕기면 개미가 날아감
  function picturing() {
    const cube = (x, y) => `<rect x="${x - 11}" y="${y - 11}" width="22" height="22" rx="5" fill="#e2502c" stroke="#241509" stroke-width="2.5"/>`;
    const ant = (x, y) => `<g fill="#2a1c16" stroke="#f8e6c8" stroke-width="1"><ellipse cx="${x - 6}" cy="${y}" rx="6" ry="4.5"/><circle cx="${x + 2}" cy="${y}" r="3"/><circle cx="${x + 8}" cy="${y}" r="4"/></g>`;
    const arrow = (x0, y0, x1, y1, color, dash) => { const a = Math.atan2(y1 - y0, x1 - x0), head = (d) => `${x1 - Math.cos(a + d) * 8},${y1 - Math.sin(a + d) * 8}`; return `<g stroke="${color}" stroke-width="3" fill="none" stroke-linecap="round"><path d="M${x0} ${y0}L${x1} ${y1}" ${dash ? 'stroke-dasharray="3 6"' : ""}/><path d="M${head(0.6)}L${x1} ${y1}L${head(-0.6)}"/></g>`; };
    const panel = (x) => `<rect x="${x}" y="2" width="92" height="76" rx="10" fill="#b07d4a"/>`;
    return `<svg viewBox="0 0 300 80" aria-hidden="true">${panel(2)}${panel(104)}${panel(206)}`
      + cube(48, 60) + arrow(48, 46, 48, 32, "#fff8ee") + ant(48, 18)
      + cube(150, 40) + ant(150, 24) + `<circle cx="150" cy="40" r="24" fill="none" stroke="#ffd24a" stroke-width="2"/>`
      + cube(252, 46) + arrow(252, 60, 252, 74, "#fff8ee") + arrow(252, 32, 252, 22, "#ffd24a", true) + ant(252, 13) + "</svg>";
  }

  // ── 화면의 말과 단추 ──
  const title = el("h1", { textContent: text.title }), pull = el("p", { className: "pull", textContent: text.pull }), ruleLine = el("p", { className: "rule", textContent: text.ruleLine });
  const goRow = el("div", { className: "go", hidden: true },
    button(text.go, () => { const n = rec.next(); if (n) enter(n); else showEnd(); }), button(text.rooms, () => showMap()));
  const footBox = el("div", { className: "foot" }, goRow, ruleLine);
  const startScreen = el("div", { className: "start" }, title, pull, footBox);
  const introText = el("div", { className: "intro", hidden: true }), lostText = el("div", { className: "lost", hidden: true });
  const pauseButton = button("", () => pause(true), { className: "pausebtn", hidden: true });
  pauseButton.setAttribute("aria-label", text.pauseButton);

  // 도움 셋. 멈춤 메뉴와, 같은 방에서 세 번 진 뒤의 아래쪽
  const HELPS = ["slow", "lives", "tell"], helpRows = [];
  const rulesHelp = () => `${!!rec.data.help.lives} ${!!rec.data.help.tell}`;
  function helpRow() {
    const buttons = HELPS.map((name) => button(text.help[name], () => toggleHelp(name)));
    const row = el("div", { className: "helps" }, ...buttons);
    row.paint = () => buttons.forEach((b, i) => b.setAttribute("aria-pressed", String(!!rec.data.help[HELPS[i]])));
    helpRows.push(row);
    return row;
  }
  const paintHelps = () => helpRows.forEach((row) => row.paint());
  function toggleHelp(name) {
    rec.data.help[name] = !rec.data.help[name]; rec.save(); paintHelps();
    if (!paused) applyHelp();
  }
  // 목숨과 벼름은 다음 시도부터. 아직 한 번도 안 튕긴 판은 시작 전으로 보고 새로 연다
  function applyHelp() { if (mode === "room" && cur && !s.end && !cur.flicks.length && applied !== rulesHelp()) enter(room, false); }

  // 멈춤 메뉴
  const menuHelps = helpRow();
  const calmButton = button(text.calm, () => { rec.data.calm = !rec.data.calm; rec.save(); view.calm(rec.data.calm); paintMenu(); });
  const copyButton = button(text.copy, copyRecord);
  const noSave = el("p", { textContent: text.nosave });
  const copyWhat = el("p", { textContent: text.copyWhat });
  const picture = el("div", { className: "picture" });
  picture.innerHTML = picturing();
  const menu = el("div", { className: "menu", hidden: true }, picture,
    button(text.resume, () => pause(false)), button(text.restart, () => { quit(); enter(room); }), button(text.rooms, () => { quit(); showMap(); }),
    calmButton, menuHelps, copyButton, copyWhat, noSave);
  function paintMenu() {
    calmButton.setAttribute("aria-pressed", String(rec.data.calm));
    noSave.hidden = rec.saves;
  }

  // 방 고르기: 김치통까지 열두 칸의 길. 아래에서 위로 뱀처럼 오른다
  const ORDER = [12, 11, 10, 7, 8, 9, 6, 5, 4, 1, 2, 3];
  const cells = [];
  for (const n of ORDER) {
    const b = button("", () => enter(n), { className: "cell" });
    b.append(el("b", { textContent: String(n) }), " ", el("span", { textContent: ROOMS[n - 1].name }));
    cells[n] = b;
  }
  const origin = el("div", { className: "origin" });                 // 출발 칸(상에 남은 자리)은 채워진 채
  const me = el("i", { className: "me" });
  const jarPicture = el("div", { className: "jar" });
  jarPicture.innerHTML = jarArt();
  const line = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  line.setAttribute("class", "road");
  const board = el("div", { className: "board" }, line, ...ORDER.map((n) => cells[n]), origin);
  const map = el("div", { className: "map", hidden: true }, jarPicture, board);
  function paintMap() {
    const next = rec.next(), at = next ? next - 1 : 12;
    for (let n = 1; n <= 12; n++) {
      const done = rec.data.cleared.includes(n);
      cells[n].disabled = !done && n !== next;
      cells[n].classList.toggle("done", done);
      cells[n].classList.toggle("clean", rec.data.clean.includes(n));       // 고춧가루 하나
      cells[n].classList.toggle("next", n === next);
    }
    (at ? cells[at] : origin).append(me);
    drawRoad();
  }
  function drawRoad() {
    const box = board.getBoundingClientRect(), mid = (n) => { const r = n.getBoundingClientRect(); return `${r.x - box.x + r.width / 2},${r.y - box.y + r.height / 2}`; };
    const top = jarPicture.getBoundingClientRect();
    const points = [mid(origin), ...[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map((n) => mid(cells[n])), `${top.x - box.x + top.width / 2},${top.y - box.y + top.height - 8}`];
    line.innerHTML = `<polyline points="${points.join(" ")}"/>`;
  }

  // 끝 화면
  const clearedText = el("h1", { textContent: text.cleared }), againButton = button(text.again, () => enter(1));
  const endScreen = el("div", { className: "end", hidden: true }, clearedText, againButton);

  const offerBox = el("div", { className: "offer", hidden: true }, helpRow());
  paintHelps();
  ui.append(startScreen, offerBox, introText, lostText, pauseButton, menu, map, endScreen);

  function placeText() {
    // 처음 화면에 단추가 있으면 그만큼 식탁을 줄여 겹치지 않게
    if (mode === "toy" && !goRow.hidden) view.reserve(footBox.offsetHeight + 32, 96);
    else if (!offerBox.hidden) view.reserve(offerBox.offsetHeight + 68);     // 진 까닭 글의 자리까지
    else view.reserve(0);
    const top = Math.max(8, view.layout.oy - 96);     // 식탁 위쪽. 멈출 자리를 가리지 않게
    title.style.top = `${top}px`;
    pull.style.top = `${top + 48}px`;
    introText.style.top = `${view.layout.oy + view.layout.cell * 6.2}px`;
    lostText.style.top = `${view.layout.oy + view.layout.cell * V_H + 16}px`;
  }
  const V_H = data.V.h;

  // ── 흐름 ──
  function fresh(next) {
    mode = next; paused = false; lost = null; ended = 0; leaving = null; buffered = null; guessKey = ""; acc = 0; intro = 0; hintT = 0;
    input.cancel(); view.reset(); offerBox.style.visibility = "";
    startScreen.hidden = next !== "toy"; map.hidden = next !== "map"; endScreen.hidden = next !== "end"; menu.hidden = true;
    pauseButton.hidden = next !== "room" || room === 1;    // 첫 방에는 멈춤 단추도 없음
    introText.hidden = true; lostText.hidden = true; offerBox.hidden = !(next === "room" && offer);
    placeText();
  }
  function showToy() { quit(); goRow.hidden = !plain || !rec.data.cleared.length; room = 0; s = rules.start(TOY, rule); fresh("toy"); touched = false; idle = 0; }
  function showMap() { cur = null; fresh("map"); paintMap(); }
  function showEnd() { cur = null; room = 0; s = rules.start(END, rule); homeT = 0; fresh("end"); againButton.hidden = true; }
  // entering: 방에 들어설 때만 이름을 보인다. 다시 할 때는 바로
  function enter(n, entering = true) {
    room = n; s = rules.start(ROOMS[n - 1], rule, rec.data.help); cur = rec.open(n, rule, dev.changed(), rec.data.help); applied = rulesHelp();
    offer = rec.losses(n) >= HELP.after; fresh("room");
    if (entering) { intro = FEEL.intro; introText.textContent = `${n} ${ROOMS[n - 1].name}`; introText.hidden = false; }
  }
  function quit() { if (mode === "room" && cur) rec.close(cur, s, "그만"); cur = null; }
  function pause(yes) {
    if (mode !== "room" || s.end) return;
    paused = yes; menu.hidden = !yes; offerBox.style.visibility = yes ? "hidden" : ""; pauseButton.hidden = yes || room === 1; input.cancel(); buffered = null;
    if (yes) { copyButton.textContent = text.copy; menu.querySelector(".copybox")?.remove(); paintMenu(); }
    else applyHelp();
  }

  function finish() {
    ended = s.end === "이김" ? FEEL.won : FEEL.lost;
    const unhurt = !!cur && cur.at === null;
    rec.close(cur, s, s.end); cur = null;
    if (s.end === "이김" && !devRun) { rec.clear(room); if (unhurt) rec.clean(room); }     // 방을 이길 때 저장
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
    buffered = null; hintT = 0;
    if (mode === "toy" && plain && !rec.data.cleared.length && leaving === null) leaving = FEEL.go;   // 처음이면 깍두기를 튕겨야 시작됨
  }
  const input = inputs.create(canvas, {
    press() {
      idle = 0; touched = true; hintT = 0;
      if (mode === "room" && s.end === "짐") enter(room, false);     // 누르면 바로 다시
    },
    release(aim, pulled) {
      idle = 0;
      if (mode === "map" || mode === "end" || paused || s.end) return;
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
    if (devRun) {                               // 시험 메뉴의 '안 다침'
      s.invincible = dev.flags.safe;
      if (s.invincible && cur) cur.dev = { ...cur.dev, invincible: 1 };
    }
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
    if (mode === "map" || paused) return;
    if (mode === "end") { homeT += dt; if (homeT >= FEEL.home) againButton.hidden = false; return; }
    if (view.frozen()) acc = 0;
    else {
      // 겨누는 동안 느리게: 당기는 동안만 시간이 천천히 간다
      const slow = mode === "room" && rec.data.help.slow && !s.end && input.aim();
      if (slow && cur) cur.help = { ...cur.help, slow: true };
      acc += slow ? dt * HELP.slow : dt; while (acc >= rules.DT && !s.end) { step(); acc -= rules.DT; if (view.frozen()) { acc = 0; break; } }
    }
    if (intro > 0 && (intro -= dt) <= 0) introText.hidden = true;
    if (mode === "room" && s.end) {
      if (!ended) finish();
      else if ((ended -= dt) <= 0) {
        if (s.end !== "이김") enter(room, false);
        else if (room < ROOMS.length) enter(room + 1);
        else showEnd();
      }
    }
    if (mode === "toy" && leaving !== null && rules.canFlick(s) && !input.drag() && (leaving -= dt) <= 0) enter(1);
    if (mode === "room" && room === 1 && s.stuck.length && !s.end && !input.drag()) hintT += dt;
  }

  function frame(now) {
    const dt = last === null ? 0 : Math.min(0.1, (now - last) / 1000);
    last = now;
    advance(dt);
    handle();
    const playing = mode === "toy" || mode === "room";
    view.tick(paused ? 0 : dt, playing ? s : null);
    idle += input.drag() ? 0 : dt;
    const raw = !playing || paused || s.end ? null : input.aim();
    const aim = raw ? { ...raw, ready: rules.canFlick(s) } : null;
    view.draw({
      s, aim, guess: aim ? predict(aim) : null, drag: aim || (input.drag() && playing && !paused) ? input.drag() : null,
      idle: mode === "toy" && idle > FEEL.idle && !touched ? idle - FEEL.idle : null,
      total: mode === "room" ? ROOMS[room - 1].ants.length : 0,
      guide: rec.data.guides < FEEL.guides,
      lost: mode === "room" && s.end === "짐" ? lost : null,
      jar: mode === "toy",
      road: mode === "room" && intro > 0 ? { n: room, t: FEEL.intro - intro } : null,
      burner: mode === "room" && room === 4,
      passer: mode === "room" && s.end === "이김" && (room === 6 || room === 8) ? { k: room === 6 ? "병정" : "불", t: 1 - Math.max(0, ended) / FEEL.won } : null,
      hint: mode === "room" && room === 1 && hintT >= FEEL.hint ? hintT - FEEL.hint : null,
      home: mode === "end" ? homeT : null,
      deaths: mode === "room" && devRun && dev.flags.deaths
        ? rec.data.attempts.filter((a) => a.room === room && a.result === "짐" && a.at).map((a) => ({ x: a.at[0], y: a.at[1], why: a.why, t: a.t })) : null,
    });
    requestAnimationFrame(frame);
  }

  root.addEventListener("resize", () => { view.resize(); placeText(); if (mode === "map") drawRoad(); });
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
    set: (name) => { rule = name; if (mode === "room") { quit(); enter(room); } },
  }));
  placeText();
  showToy();
  // 확인 도구(tools/shoot.js)가 읽는 곳
  root.KD.app = { state: () => s, mode: () => mode, room: () => room, view, rec, copied: null };
  requestAnimationFrame(frame);
})(this);
