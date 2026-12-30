// 그리기와 반응. 캔버스 하나. 지금은 임시 도형 (색과 크기는 AI가 넣은 값)
(function (root) {
  "use strict";
  const { V, FEEL } = root.KD.data;
  const COLOR = {
    floor: "#17131c", wood: "#b07d4a", grain: "#a87342", rim: "#f2d39b", rimDark: "#7a5330", cloth: "#dfe8ef", clothLine: "#8fa9c4",
    ink: "#241509", cube: "#e2502c", cubeTop: "#f4764c", radish: "#ffe9d0", white: "#fff8ee", gray: "#8b8591", danger: "#ff2b2b",
  };
  const TAU = Math.PI * 2;

  function create(canvas) {
    const g = canvas.getContext("2d");
    const safe = document.createElement("div");
    safe.style.cssText = "position:fixed;visibility:hidden;padding:env(safe-area-inset-top) 0 env(safe-area-inset-bottom)";
    document.body.appendChild(safe);
    const L = { w: 0, h: 0, cell: 36, ox: 0, oy: 0 };
    // 반응은 하나씩 켜고 끌 수 있다 (시험 메뉴)
    const on = { stop: true, squash: true, stretch: true, ring: true, shake: true, dots: true, blink: true, dark: true };
    let fx;

    function reset() { fx = { time: 0, freeze: 0, shake: 0, blink: 0, dark: 0, squash: null, stretch: null, rings: [], ghosts: [], haze: [], trail: [] }; }
    reset();

    function resize() {
      const dpr = Math.min(3, root.devicePixelRatio || 1);
      L.w = root.innerWidth; L.h = root.innerHeight;
      canvas.width = Math.round(L.w * dpr); canvas.height = Math.round(L.h * dpr);
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      const style = root.getComputedStyle(safe), top = parseFloat(style.paddingTop) || 0, bottom = parseFloat(style.paddingBottom) || 0;
      const hud = top + 64;
      L.cell = Math.min((L.w - 30) / V.w, (L.h - hud - bottom - 16) / V.h, 40);
      const spare = L.h - hud - bottom - L.cell * V.h;
      L.ox = (L.w - L.cell * V.w) / 2;
      L.oy = hud + Math.max(0, Math.min(spare * 0.25, 40));
    }
    const X = (x) => L.ox + x * L.cell, Y = (y) => L.oy + y * L.cell, S = (n) => n * L.cell;

    function disc(x, y, r, fill) { g.beginPath(); g.arc(x, y, r, 0, TAU); g.fillStyle = fill; g.fill(); }
    function ring(x, y, r, color, width) { g.beginPath(); g.arc(x, y, r, 0, TAU); g.strokeStyle = color; g.lineWidth = width; g.stroke(); }
    function shadow(x, y, r) { g.beginPath(); g.ellipse(x + S(0.1), y + S(0.16), r, r * 0.92, 0, 0, TAU); g.fillStyle = "#0006"; g.fill(); }

    // 식탁: 턱이 있는 쪽은 밝은 나무 테두리, 없는 쪽은 식탁보가 늘어지고 어둠이 보임
    function table(rim) {
      g.fillStyle = COLOR.wood; g.fillRect(X(0), Y(0), S(V.w), S(V.h));
      g.fillStyle = COLOR.grain;
      for (let i = 1; i < V.h; i += 2) g.fillRect(X(0), Y(i), S(V.w), S(0.12));
      const sides = [["위", 0, 0, 1, 0, 0, -1, V.w], ["아", 0, V.h, 1, 0, 0, 1, V.w], ["왼", 0, 0, 0, 1, -1, 0, V.h], ["오", V.w, 0, 0, 1, 1, 0, V.h]];
      for (const [name, x, y, ux, uy, nx, ny, len] of sides) {
        const at = (along, out) => [X(x + ux * along) + nx * out, Y(y + uy * along) + ny * out];
        const band = (a, b) => { g.beginPath(); g.moveTo(...at(0, a)); g.lineTo(...at(len, a)); g.lineTo(...at(len, b)); g.lineTo(...at(0, b)); g.closePath(); };
        if (rim.includes(name)) {
          band(0, 9); g.fillStyle = COLOR.rim; g.fill();
          band(9, 12); g.fillStyle = COLOR.rimDark; g.fill();
        } else {
          const n = Math.round(len / 0.8), w = len / n;
          g.beginPath(); g.moveTo(...at(0, 0));
          for (let i = 0; i < n; i++) g.quadraticCurveTo(...at((i + 0.5) * w, 24), ...at((i + 1) * w, 7));
          g.lineTo(...at(len, 0)); g.closePath(); g.fillStyle = COLOR.cloth; g.fill();
          g.strokeStyle = COLOR.clothLine; g.lineWidth = 2;
          for (let i = 0; i < n; i++) { g.beginPath(); g.moveTo(...at((i + 0.5) * w, 0)); g.lineTo(...at((i + 0.5) * w, 11)); g.stroke(); }
          band(-6, 0); g.fillStyle = "#0004"; g.fill();
        }
      }
    }

    // 물건만 두꺼운 테두리와 그림자 (PLAY-04 만질 수 있는 표시)
    const THINGS = {
      국그릇(x, y, r) {
        shadow(x, y, r);
        disc(x, y, r, "#f4efe4"); ring(x, y, r - 1.5, COLOR.ink, 3);
        disc(x, y, r * 0.76, "#c98f34"); ring(x, y, r * 0.76, "#8a5c1c", 2);
        g.strokeStyle = "#5c8f3a"; g.lineWidth = S(0.09);
        for (const [a, b] of [[-0.35, -0.2], [0.2, 0.3], [0.05, -0.42], [-0.3, 0.36]]) { g.beginPath(); g.moveTo(x + r * a, y + r * b); g.lineTo(x + r * a + S(0.16), y + r * b - S(0.06)); g.stroke(); }
        g.strokeStyle = "#d9d9df"; g.lineWidth = S(0.16); g.lineCap = "round";
        g.beginPath(); g.moveTo(x + r * 0.15, y + r * 0.05); g.lineTo(x + r * 0.9, y - r * 0.62); g.stroke(); g.lineCap = "butt";
        g.beginPath(); g.ellipse(x + r * 0.1, y + r * 0.1, S(0.24), S(0.17), -0.6, 0, TAU); g.fillStyle = "#e8e8ee"; g.fill();
      },
      불(x, y, r, time) {
        disc(x, y, r, "#2e2a31"); ring(x, y, r - 1.5, COLOR.ink, 3); ring(x, y, r * 0.72, "#6b6470", 3);
        for (const [n, size, color, phase] of [[9, 0.92, "#ff6a1f", 0], [6, 0.62, "#ffc233", 1.7], [3, 0.34, "#fff3b0", 3.1]]) {
          g.beginPath();
          for (let i = 0; i < n * 2; i++) {
            const a = i / (n * 2) * TAU + phase, k = i % 2 ? size * 0.55 : size * (0.85 + 0.18 * Math.sin(time * 11 + i * 2.3 + phase));
            g[i ? "lineTo" : "moveTo"](x + Math.cos(a) * r * k, y + Math.sin(a) * r * k);
          }
          g.closePath(); g.fillStyle = color; g.fill();
        }
      },
      후추(x, y, r) {
        shadow(x, y, r);
        disc(x, y, r, "#4a4550"); ring(x, y, r - 1.5, COLOR.ink, 3);
        disc(x, y, r * 0.68, "#cfccd6"); ring(x, y, r * 0.68, COLOR.ink, 2);
        for (let i = 0; i < 6; i++) disc(x + Math.cos(i / 6 * TAU) * r * 0.38, y + Math.sin(i / 6 * TAU) * r * 0.38, r * 0.09, COLOR.ink);
        disc(x, y, r * 0.09, COLOR.ink);
      },
    };
    // 후추통의 세 모습: 멀쩡함, 터짐(쓰러진 통과 뿌연 자리), 돌아오는 중(흐릿함)
    function things(s) {
      for (const h of fx.haze) { g.globalAlpha = 0.3 * Math.min(1, h.left); disc(X(h.x), Y(h.y), S(1.1), "#b9b2a4"); g.globalAlpha = 1; }
      for (const o of s.things) {
        const x = X(o.on ? o.x : o.x0), y = Y(o.on ? o.y : o.y0), r = S(o.r);
        if (o.on) THINGS[o.k](x, y, r, fx.time);
        else if (o.back < 1) { g.globalAlpha = 0.35; THINGS[o.k](x, y, r, fx.time); g.globalAlpha = 1; }
        else {
          g.save(); g.translate(x, y); g.rotate(1.1);
          g.fillStyle = "#4a4550"; g.strokeStyle = COLOR.ink; g.lineWidth = 3;
          g.beginPath(); g.roundRect(-r * 0.6, -r, r * 1.2, r * 2, r * 0.4); g.fill(); g.stroke();
          g.fillStyle = "#cfccd6"; g.fillRect(-r * 0.6, -r, r * 1.2, r * 0.5);
          g.restore();
        }
      }
    }

    // 깍두기. 귀퉁이 셋이 목숨: 잃을 때마다 하나씩 닳음
    function cube(x, y, lives, scale) {
      const h = S(V.r) * 0.98 * (scale || 1), worn = h * 0.85, sharp = 2;
      const radius = (i) => (lives > i ? sharp : worn);
      const radii = [radius(0), radius(1), worn * 0 + sharp + h * 0.25, radius(2)];   // 왼위, 오위, 오아(늘 그대로), 왼아
      const shape = () => { g.beginPath(); g.roundRect(x - h, y - h, h * 2, h * 2, radii); };
      shape(); g.fillStyle = COLOR.cube; g.fill();
      g.save(); shape(); g.clip();
      g.fillStyle = COLOR.cubeTop; g.fillRect(x - h, y - h, h * 2, h * 1.25);
      g.fillStyle = COLOR.radish; g.fillRect(x - h * 0.45, y - h * 0.5, h * 0.3, h * 0.2); g.fillRect(x + h * 0.15, y + h * 0.05, h * 0.36, h * 0.2);
      g.restore();
      shape(); g.lineWidth = 3; g.strokeStyle = COLOR.ink; g.stroke();
      for (const [i, cx, cy] of [[0, -1, -1], [1, 1, -1], [2, -1, 1]]) if (lives > i) disc(x + cx * h * 0.68, y + cy * h * 0.68, h * 0.14, COLOR.white);
    }

    // 눌림과 늘어남: 한 축을 늘리면 다른 축을 줄인다
    function squashed(x, y, ang, along, draw) {
      g.save(); g.translate(x, y); g.rotate(ang); g.scale(along, 1 / Math.sqrt(along)); g.rotate(-ang); draw(); g.restore();
    }
    function me(s, aim) {
      const x = X(s.me.x), y = Y(s.me.y);
      let ang = 0, along = 1;
      if (aim && on.squash) { ang = aim.ang; along = 1 - 0.22 * aim.pow; }
      if (fx.stretch && on.stretch) { ang = fx.stretch.ang; along = 1 + 0.35 * fx.stretch.pow * (fx.stretch.left / 0.18); }
      if (fx.squash && on.squash) { ang = fx.squash.ang; along = 1 - 0.3 * (fx.squash.left / 0.14); }
      if (on.blink && fx.blink > 0 && Math.floor(fx.blink * 10) % 2 === 0) g.globalAlpha = 0.3;
      shadow(x, y, S(V.r));
      squashed(x, y, ang, along, () => cube(0, 0, s.lives));
      g.globalAlpha = 1;
    }

    // 당긴 줄과 멈출 자리 점. 떨어지거나 데는 자리는 붉은 X (붉은 X는 '여기로 가면 다침' 하나에만)
    function cross(x, y, r) {
      g.lineCap = "round";
      for (const [color, width] of [[COLOR.white, 9], [COLOR.danger, 5]]) {
        g.strokeStyle = color; g.lineWidth = width;
        g.beginPath(); g.moveTo(x - r, y - r); g.lineTo(x + r, y + r); g.moveTo(x + r, y - r); g.lineTo(x - r, y + r); g.stroke();
      }
      g.lineCap = "butt";
    }
    function dots(path, color, gap) {
      let last = path.from, carry = gap * 0.6;
      for (const p of path.points) {
        const dx = p[0] - last[0], dy = p[1] - last[1], d = Math.hypot(dx, dy);
        let t = gap - carry;
        while (t <= d) { const px = X(last[0] + dx * t / d), py = Y(last[1] + dy * t / d); disc(px, py, 4.5, COLOR.ink); disc(px, py, 3, color); t += gap; }
        carry = (carry + d) % gap; last = p;
      }
    }
    // 당긴 줄은 깍두기 아래에 그려 깍두기를 가리지 않는다
    function pullLine(s, aim) {
      const x = X(s.me.x), y = Y(s.me.y), color = aim.ready ? COLOR.white : COLOR.gray;
      const bx = x - Math.cos(aim.ang) * S(0.55 + 1.6 * aim.pow), by = y - Math.sin(aim.ang) * S(0.55 + 1.6 * aim.pow);
      g.lineCap = "round";
      for (const [c, w] of [[COLOR.ink, 8], [color, 4]]) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(x, y); g.lineTo(bx, by); g.stroke(); }
      g.lineCap = "butt";
      disc(bx, by, 6, color);
    }
    function aimDots(s, aim, guess) {
      const color = aim.ready ? COLOR.white : COLOR.gray;
      if (!guess || !on.dots) return;
      dots({ from: [s.me.x, s.me.y], points: guess.path }, color, 0.55);
      const [ex, ey] = guess.end;
      if (guess.danger) cross(Math.max(10, Math.min(L.w - 10, X(ex))), Math.max(10, Math.min(L.h - 10, Y(ey))), 9);
      else { ring(X(ex), Y(ey), S(V.r) * 0.8, COLOR.ink, 5); ring(X(ex), Y(ey), S(V.r) * 0.8, color, 2); }
    }
    function fingers(drag) {
      if (!drag) return;
      ring(drag.x0, drag.y0, 14, "#fff6", 2); disc(drag.x, drag.y, 9, "#fff9");
      g.strokeStyle = "#fff4"; g.lineWidth = 2; g.beginPath(); g.moveTo(drag.x0, drag.y0); g.lineTo(drag.x, drag.y); g.stroke();
    }
    // 처음 화면에서 가만히 있으면 손가락 그림이 당기는 시늉
    function hint(s, t) {
      const k = Math.min(1, (t % 1.8) / 1.1), x = X(s.me.x), y = Y(s.me.y) + S(1.2) + k * 90;
      g.globalAlpha = t % 1.8 > 1.4 ? 0.3 : 0.9;
      g.strokeStyle = COLOR.ink; g.fillStyle = COLOR.white; g.lineWidth = 3;
      g.beginPath(); g.roundRect(x - 9, y - 6, 18, 44, 9); g.fill(); g.stroke();
      g.beginPath(); g.roundRect(x - 18, y + 22, 36, 30, 12); g.fill(); g.stroke();
      g.globalAlpha = 1;
    }

    // 규칙이 알려 준 일에 반응한다. 멈칫은 가장 긴 것 하나만 (TELL-03 반응의 크기 맞추기)
    function freeze(sec) { if (on.stop) fx.freeze = Math.max(fx.freeze, sec); }
    function react(e, s) {
      if (e.type === "튕김") { fx.stretch = { ang: e.ang, pow: 0.3 + 0.7 * e.pow, left: 0.18 }; fx.squash = null; }
      else if (e.type === "턱" || e.type === "부딪힘") {
        const ang = e.type === "부딪힘" ? Math.atan2(e.y - s.me.y, e.x - s.me.x) : (s.me.x <= s.me.r + 0.01 || s.me.x >= V.w - s.me.r - 0.01 ? 0 : Math.PI / 2);
        fx.squash = { ang, left: 0.14 }; fx.stretch = null;
      }
      else if (e.type === "후추") { if (on.ring) fx.rings.push({ x: e.x, y: e.y, r: V.puffR, left: 0.35 }); if (on.shake) fx.shake = FEEL.shake; fx.haze.push({ x: e.x, y: e.y, left: V.back - 1 }); }
      else if (e.type === "다침") { freeze(FEEL.hurt); fx.blink = FEEL.blink; fx.dark = 0.6; if (on.shake) fx.shake = FEEL.shake; }
      else if (e.type === "떨어짐") fx.ghosts.push({ kind: "cube", x: e.x, y: e.y, lives: s.lives, left: 0.4, life: 0.4 });
    }

    // 반응의 시간은 화면의 시간으로 흐른다
    function tick(dt, s) {
      fx.time += dt;
      fx.freeze = Math.max(0, fx.freeze - dt); fx.shake = Math.max(0, fx.shake - dt); fx.blink = Math.max(0, fx.blink - dt); fx.dark = Math.max(0, fx.dark - dt);
      for (const key of ["squash", "stretch"]) if (fx[key] && (fx[key].left -= dt) <= 0) fx[key] = null;
      for (const key of ["rings", "ghosts", "haze"]) fx[key] = fx[key].filter((o) => (o.left -= dt) > 0);
      fx.trail = fx.trail.filter((o) => (o.left -= dt) > 0);
      const last = fx.trail[fx.trail.length - 1];
      if (s && Math.hypot(s.me.vx, s.me.vy) > V.ready && (!last || Math.hypot(last.x - s.me.x, last.y - s.me.y) > 0.25)) fx.trail.push({ x: s.me.x, y: s.me.y, left: 0.7 });
    }

    function effects() {
      for (const r of fx.rings) { const k = 1 - r.left / 0.35; g.globalAlpha = 1 - k * 0.7; ring(X(r.x), Y(r.y), S(r.r * (0.2 + 0.8 * k)), COLOR.white, 5); g.globalAlpha = 1; }
      for (const o of fx.ghosts) if (o.kind === "cube") { const k = o.left / o.life; g.globalAlpha = k; cube(X(o.x), Y(o.y), o.lives, k); g.globalAlpha = 1; }
    }

    // scene: { s, aim, guess, drag, idle }
    function draw(scene) {
      const { s } = scene;
      g.fillStyle = COLOR.floor; g.fillRect(0, 0, L.w, L.h);
      g.save();
      if (fx.shake > 0) g.translate(Math.sin(fx.time * 90) * 5, Math.cos(fx.time * 70) * 4);
      table(s.rim);
      for (const o of fx.trail) { g.globalAlpha = o.left * 0.4; disc(X(o.x), Y(o.y), S(0.22), "#7a3218"); g.globalAlpha = 1; }
      things(s);
      if (scene.aim) pullLine(s, scene.aim);
      me(s, scene.aim);
      effects();
      if (scene.aim) aimDots(s, scene.aim, scene.guess);
      g.restore();
      if (on.dark && fx.dark > 0) {
        const grad = g.createRadialGradient(L.w / 2, L.h / 2, L.w * 0.3, L.w / 2, L.h / 2, L.h * 0.62);
        grad.addColorStop(0, "#0000"); grad.addColorStop(1, `rgba(0,0,0,${Math.min(0.75, fx.dark * 1.3)})`);
        g.fillStyle = grad; g.fillRect(0, 0, L.w, L.h);
      }
      fingers(scene.drag);
      if (scene.idle != null) hint(s, scene.idle);
    }

    resize();
    return { layout: L, on, resize, reset, react, tick, draw, frozen: () => fx.freeze > 0 };
  }
  root.KD.view = { create, COLOR };
})(this);
