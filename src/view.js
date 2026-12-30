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
    const on = { stop: true, squash: true, stretch: true, swell: true, guide: true, ring: true, shake: true, dots: true, blink: true, dark: true };
    let calm = false;                             // 흔들림 줄이기 (멈춤 메뉴)
    let fx, foot = 0, head = 64;                  // foot: 아래 단추가 차지하는 높이, head: 위에 비울 높이

    function reset() { fx = { time: fx ? fx.time : 0, freeze: 0, shake: 0, blink: 0, dark: 0, squash: null, stretch: null, rings: [], ghosts: [], haze: [], trail: [], removed: 0 }; }
    reset();

    function resize() {
      const dpr = Math.min(3, root.devicePixelRatio || 1);
      L.w = root.innerWidth; L.h = root.innerHeight;
      canvas.width = Math.round(L.w * dpr); canvas.height = Math.round(L.h * dpr);
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      const style = root.getComputedStyle(safe), top = parseFloat(style.paddingTop) || 0, bottom = (parseFloat(style.paddingBottom) || 0) + foot;
      const hud = top + head;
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

    // 깍두기. 귀퉁이 셋이 목숨: 잃을 때마다 하나씩 닳음. 도움으로 다섯이면 넷째 귀퉁이와 가운데까지
    function cube(x, y, lives, scale) {
      const h = S(V.r) * 0.98 * (scale || 1), worn = h * 0.85, sharp = 2;
      const radius = (i) => (lives > i ? sharp : worn);
      const radii = [radius(0), radius(1), lives > 3 ? sharp : sharp + h * 0.25, radius(2)];   // 왼위, 오위, 오아, 왼아
      const shape = () => { g.beginPath(); g.roundRect(x - h, y - h, h * 2, h * 2, radii); };
      shape(); g.fillStyle = COLOR.cube; g.fill();
      g.save(); shape(); g.clip();
      g.fillStyle = COLOR.cubeTop; g.fillRect(x - h, y - h, h * 2, h * 1.25);
      g.fillStyle = COLOR.radish; g.fillRect(x - h * 0.45, y - h * 0.5, h * 0.3, h * 0.2); g.fillRect(x + h * 0.15, y + h * 0.05, h * 0.36, h * 0.2);
      g.restore();
      shape(); g.lineWidth = 3; g.strokeStyle = COLOR.ink; g.stroke();
      for (const [i, cx, cy] of [[0, -1, -1], [1, 1, -1], [2, -1, 1], [3, 1, 1], [4, 0, 0]]) if (lives > i) disc(x + cx * h * 0.68, y + cy * h * 0.68, h * 0.14, COLOR.white);
    }

    // 개미. 상태는 규칙의 것을 읽기만 한다. 벼를 때는 색이 아니라 자세가 바뀐다
    const ANT_COLOR = { 일: ["#2a1c16", "#5a463c"], 병정: ["#35291f", "#8d8478"], 불: ["#d5251a", "#ff7a45"] };
    function antBody(a, ang, pose) {
      const [dark, light] = ANT_COLOR[a.k], r = S(a.r), walk = pose.walk ? Math.sin(fx.time * 18 + a.r * 40) : 0, crouch = pose.crouch || 0;
      g.save(); g.rotate(ang); g.scale((pose.stretch || 1) * (1 - 0.3 * crouch), (1 / Math.sqrt(pose.stretch || 1)) * (1 + 0.36 * crouch));
      g.strokeStyle = COLOR.ink; g.lineWidth = Math.max(2, r * 0.17); g.lineCap = "round";
      for (const side of [-1, 1]) for (const [i, at] of [[0, -0.45], [1, 0.02], [2, 0.42]]) {
        const swing = walk * (i % 2 ? -1 : 1) * side * r * 0.18, reach = r * (1.12 - 0.16 * crouch);
        g.beginPath(); g.moveTo(r * at * 0.5, side * r * 0.2); g.lineTo(r * at + swing, side * r * 0.72); g.lineTo(r * at * 1.6 + swing, side * reach); g.stroke();
      }
      const jaw = 0.2 + 0.85 * crouch, bite = 1 + 0.35 * crouch;
      for (const side of [-1, 1]) { g.beginPath(); g.moveTo(r * 0.95, side * r * 0.18); g.quadraticCurveTo(r * 1.45 * bite, side * r * jaw * 1.2, r * 1.3 * bite, side * r * jaw * 0.35); g.stroke(); }
      const part = (x, rx, ry, fill) => { g.beginPath(); g.ellipse(x, 0, rx, ry, 0, 0, TAU); g.fillStyle = fill; g.fill(); g.lineWidth = 1.5; g.strokeStyle = "#f8e6c8aa"; g.stroke(); };
      part(-r * 0.55, r * 0.62, r * 0.5, dark); part(r * 0.14, r * 0.3, r * 0.27, dark); part(r * 0.68, r * 0.42, r * 0.4, dark);
      disc(-r * 0.68, -r * 0.16, r * 0.13, light);
      if (a.k === "병정") {                           // 단단한 등
        g.beginPath(); g.ellipse(-r * 0.3, 0, r * 0.78, r * 0.68, 0, 0, TAU); g.fillStyle = pose.open ? "#8d847899" : light; g.fill(); g.lineWidth = 3; g.strokeStyle = COLOR.ink; g.stroke();
        g.beginPath(); g.moveTo(-r * 1.05, 0); g.lineTo(r * 0.45, 0); g.lineWidth = 2; g.stroke();
      }
      if (a.k === "불") { g.strokeStyle = "#ffd24a"; g.lineWidth = 2; g.beginPath(); g.moveTo(-r * 0.95, -r * 0.1); g.lineTo(-r * 0.55, r * 0.18); g.lineTo(-r * 0.3, -r * 0.14); g.stroke(); }
      g.lineCap = "butt"; g.restore();
    }
    function ant(a, me, tell) {
      const x = X(a.x), y = Y(a.y), speed = Math.hypot(a.vx, a.vy);
      let ang = speed > 0.2 ? Math.atan2(a.vy, a.vx) : Math.atan2(me.y - a.y, me.x - a.x);
      const pose = { walk: a.st === "걷기" };
      if (a.st === "벼름" || a.st === "덮침") ang = Math.atan2(a.dy, a.dx);
      if (a.st === "벼름") {                          // 덮칠 쪽으로 옅은 줄, 방향이 굳으면 짙어짐
        const locked = a.c <= tell * 0.35, far = S(V.lunge * V.lungeT), from = S(a.r * 1.3);
        g.setLineDash(locked ? [] : [8, 5]); g.strokeStyle = locked ? "#1f0a02" : "#1f0a02a6"; g.lineWidth = locked ? 5 : 4;
        g.beginPath(); g.moveTo(x + Math.cos(ang) * from, y + Math.sin(ang) * from); g.lineTo(x + Math.cos(ang) * (from + far), y + Math.sin(ang) * (from + far)); g.stroke(); g.setLineDash([]);
        pose.crouch = 1;
      }
      if (a.st === "덮침") pose.stretch = 1.35;
      if (a.st === "밀림" && speed >= 1) pose.stretch = 1 + Math.min(0.5, speed * 0.05);
      const breathe = a.st === "쉼" ? 1 + (a.k === "병정" ? 0.12 : 0.05) * Math.sin(fx.time * 12) : 1;
      pose.open = a.k === "병정" && (a.st === "쉼" || a.st === "밀림");   // 지금은 붙일 수 있음
      shadow(x, y, S(a.r) * 0.8);
      g.save(); g.translate(x, y); g.scale(breathe, breathe);
      if (a.st === "벼름") g.translate(Math.sin(fx.time * 60) * 1.2, 0);
      antBody(a, ang, pose);
      g.restore();
      if (a.st === "쉼" && a.k === "병정") for (const side of [-1, 1]) disc(x + side * S(a.r * 1.1), y - S(a.r * 0.9) + Math.sin(fx.time * 12) * 2, 3.5, "#bfe6ff");
      if (a.st === "밀림" && speed < 1) for (let i = 0; i < 3; i++) { const t = fx.time * 5 + i * TAU / 3; disc(x + Math.cos(t) * S(a.r), y - S(a.r) + Math.sin(t) * S(a.r * 0.35), 3, "#ffe35a"); }
    }
    // 몸에 붙은 개미: 둘레에서 버둥거림
    function stuckAnts(s) {
      s.stuck.forEach((a, i) => {
        const at = i / s.stuck.length * TAU - Math.PI / 2 + Math.sin(fx.time * 9 + i * 2) * 0.12, far = S(V.r * (on.swell ? 1 + 0.08 * s.stuck.length : 1) + a.r * 1.05);
        g.save(); g.translate(X(s.me.x) + Math.cos(at) * far, Y(s.me.y) + Math.sin(at) * far); g.scale(0.85, 0.85);
        antBody(a, at + Math.sin(fx.time * 14 + i) * 0.4, { walk: true });
        g.restore();
      });
    }
    // 남은 개미 점. 숫자는 없다
    function left(s, total) {
      const alive = s.ants.length + s.stuck.length, y = L.oy - 26, x0 = L.w / 2 - (total - 1) * 11;
      for (let i = 0; i < total; i++) {
        if (i < alive) { disc(x0 + i * 22, y, 8, COLOR.white); disc(x0 + i * 22, y, 5, "#2a1c16"); }
        else ring(x0 + i * 22, y, 6, "#fff6", 2);
      }
    }
    // 묻은 것이 날아갈 쪽
    function throwGuide(s, aim) {
      s.stuck.forEach((a, i) => {
        const o = aim.ang + Math.PI + (i - (s.stuck.length - 1) / 2) * 0.35;
        g.setLineDash([4, 7]); g.lineCap = "round";
        for (const [color, width] of [[COLOR.ink, 6], ["#ffd24a", 3]]) {
          g.strokeStyle = color; g.lineWidth = width; g.beginPath();
          g.moveTo(X(s.me.x) + Math.cos(o) * S(0.9), Y(s.me.y) + Math.sin(o) * S(0.9)); g.lineTo(X(s.me.x) + Math.cos(o) * S(3.2), Y(s.me.y) + Math.sin(o) * S(3.2)); g.stroke();
        }
        g.setLineDash([]); g.lineCap = "butt";
      });
    }
    // 진 까닭 하나만 크게, 나머지는 흐리게
    function cause(s, lost) {
      g.fillStyle = "#0d0a11cc"; g.fillRect(0, 0, L.w, L.h);
      const room = S(1.3) + 4, x = Math.max(room, Math.min(L.w - room, X(lost.x))), y = Math.max(room, Math.min(L.h - room, Y(lost.y)));
      ring(x, y, S(1.3), COLOR.white, 4);
      if (lost.why === "물림") {
        g.save(); g.translate(X(s.me.x), Y(s.me.y)); g.scale(1.4, 1.4); cube(0, 0, 0); g.restore();
        if (lost.ant) { g.save(); g.translate(X(lost.ant.x), Y(lost.ant.y)); g.scale(2, 2); antBody(lost.ant, Math.atan2(s.me.y - lost.ant.y, s.me.x - lost.ant.x), { crouch: 1 }); g.restore(); }
      } else if (lost.why === "불") { THINGS.불(x, y, S(V.fireR * 1.5), fx.time); g.save(); g.translate(x, y); g.rotate(0.5); cube(0, 0, 0); g.restore(); }
      else { g.save(); g.translate(x, y); g.rotate(0.6); g.scale(1.4, 1.4); cube(0, 0, 0); g.restore(); }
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
      if (on.blink && fx.blink > 0 && Math.floor(fx.blink * 5) % 2 === 0) g.globalAlpha = 0.3;   // 1초에 2.5번 (3번 아래)
      shadow(x, y, S(V.r));
      squashed(x, y, ang, along, () => cube(0, 0, s.lives, on.swell ? 1 + 0.08 * s.stuck.length : 1));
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
      if (e.type === "튕김") { fx.removed = 0; fx.stretch = { ang: e.ang, pow: 0.3 + 0.7 * e.pow, left: 0.18 }; fx.squash = null; }
      else if (e.type === "턱" || e.type === "부딪힘") {
        const ang = e.type === "부딪힘" ? Math.atan2(e.y - s.me.y, e.x - s.me.x) : (s.me.x <= s.me.r + 0.01 || s.me.x >= V.w - s.me.r - 0.01 ? 0 : Math.PI / 2);
        fx.squash = { ang, left: 0.14 }; fx.stretch = null;
      }
      else if (e.type === "후추") { if (on.ring) fx.rings.push({ x: e.x, y: e.y, r: V.puffR, left: 0.35 }); if (on.shake && !calm) fx.shake = FEEL.shake; fx.haze.push({ x: e.x, y: e.y, left: V.back - 1 }); }
      else if (e.type === "다침") { freeze(FEEL.hurt); fx.blink = FEEL.blink; fx.dark = 0.6; if (on.shake && !calm) fx.shake = FEEL.shake; }
      else if (e.type === "떨어짐") fx.ghosts.push({ kind: "cube", x: e.x, y: e.y, lives: s.lives, left: 0.4, life: 0.4 });
      else if (e.type === "묻힘") freeze(FEEL.stick);
      else if (e.type === "던짐") fx.removed = 0;
      else if (e.type === "병정에 튕김") fx.squash = { ang: Math.atan2(e.y - s.me.y, e.x - s.me.x), left: 0.14 };
      else if (e.type === "치움") {
        const flat = e.how === "눌림";
        fx.ghosts.push({ kind: "ant", k: e.k, x: e.x, y: e.y, vx: flat ? 0 : e.vx, vy: flat ? 0 : e.vy, flat, left: 0.45, life: 0.45 });
        if (++fx.removed === FEEL.bigCount) freeze(FEEL.big);
      }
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
      for (const o of fx.ghosts) {
        const k = o.left / o.life;
        g.globalAlpha = k;
        if (o.kind === "cube") cube(X(o.x), Y(o.y), o.lives, k);
        else {
          const gone = 1 - k, size = o.flat ? 1 : k;
          g.save(); g.translate(X(o.x + o.vx * gone * 0.12), Y(o.y + o.vy * gone * 0.12)); g.scale(o.flat ? 1.5 : size, o.flat ? 0.45 : size);
          antBody({ k: o.k, r: root.KD.data.ANT[o.k].r }, o.flat ? 0 : Math.atan2(o.vy, o.vx), {});
          g.restore();
        }
        g.globalAlpha = 1;
      }
    }

    // 김치통. 임시 도형
    function jarBody(x, y, h) {
      const w = h * 0.92;
      g.lineWidth = 2.5; g.strokeStyle = COLOR.ink;
      g.beginPath(); g.moveTo(x - w * 0.3, y - h * 0.3); g.bezierCurveTo(x - w * 0.66, y - h * 0.1, x - w * 0.5, y + h * 0.5, x - w * 0.24, y + h * 0.5);
      g.lineTo(x + w * 0.24, y + h * 0.5); g.bezierCurveTo(x + w * 0.5, y + h * 0.5, x + w * 0.66, y - h * 0.1, x + w * 0.3, y - h * 0.3); g.closePath();
      g.fillStyle = "#8a5236"; g.fill(); g.stroke();
      disc(x, y + h * 0.08, h * 0.13, COLOR.cube);
    }
    function jarLid(x, y, h) {
      const w = h * 0.92;
      g.lineWidth = 2.5; g.strokeStyle = COLOR.ink;
      g.beginPath(); g.roundRect(x - w * 0.4, y - h * 0.09, w * 0.8, h * 0.18, h * 0.07); g.fillStyle = "#a9684a"; g.fill(); g.stroke();
      disc(x, y - h * 0.15, h * 0.07, "#a9684a");
    }
    function jar(x, y, h) { jarBody(x, y, h); jarLid(x, y - h * 0.37, h); }
    // 방 소개 1초: 작은 길에서 한 칸 감. n번 방이면 n-1칸에서 n칸으로
    function road(path) {
      const y = L.oy + L.cell * 7.6, gap = Math.min(24, (L.w - 90) / 13), x0 = L.w / 2 - gap * 6.5;
      g.fillStyle = "#17131ccc"; g.beginPath(); g.roundRect(x0 - 16, y - 18, gap * 13 + 40, 36, 18); g.fill();
      for (let i = 0; i <= 12; i++) disc(x0 + i * gap, y, i < path.n ? 6 : 4, i < path.n ? "#ffb938" : "#fff6");
      jar(x0 + 13 * gap + 6, y - 2, 26);
      const k = Math.min(1, path.t / 0.6), at = path.n - 1 + k * k * (3 - 2 * k);
      g.fillStyle = COLOR.cube; g.strokeStyle = COLOR.ink; g.lineWidth = 2;
      g.beginPath(); g.roundRect(x0 + at * gap - 7, y - 7 - Math.sin(k * Math.PI) * 9, 14, 14, 3); g.fill(); g.stroke();
    }
    // 4번 방: 식탁 바깥의 꺼진 화구. 다음에 불이 나온다 (규칙과 상관없음)
    function burner() {
      const x = X(7.6), y = Y(V.h) + 48, r = Math.min(26, S(0.8));
      g.fillStyle = "#3a3640"; g.strokeStyle = "#6b6470"; g.lineWidth = 2;
      g.beginPath(); g.roundRect(x - r * 1.45, y - r * 1.15, r * 2.9, r * 2.3, 6); g.fill(); g.stroke();
      ring(x, y, r * 0.8, "#17131c", 5); ring(x, y, r * 0.35, "#8b8591", 3);
      g.strokeStyle = "#a59fae"; g.lineWidth = 4; g.lineCap = "round";
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { g.beginPath(); g.moveTo(x + dx * r * 0.55, y + dy * r * 0.55); g.lineTo(x + dx * r, y + dy * r); g.stroke(); }
      g.lineCap = "butt";
      disc(x - r * 1.05, y + r * 0.75, 3, "#8b8591"); disc(x + r * 1.05, y + r * 0.75, 3, "#8b8591");
    }
    // 이긴 0.8초 동안 지나가는 개미: 6번 방은 식탁 아래의 병정, 8번 방은 불판 위의 불개미
    function passer(p) {
      const k = p.k, t = p.t;
      const x = k === "병정" ? -40 + (L.w + 80) * t : X(4.2 + 5.6 * t), y = k === "병정" ? Y(V.h) + 36 : Y(6.5);
      disc(x, y, S(0.9), k === "병정" ? "#fff6e833" : "#17131c66");       // 바닥과 불판에서 눈에 띄게
      g.save(); g.translate(x, y); g.scale(1.35, 1.35); antBody({ k, r: root.KD.data.ANT[k].r }, 0, { walk: true }); g.restore();
    }
    // 1번 방의 늦은 힌트: 깍두기가 갈 쪽(아래)으로 점선이 숨 쉼. 묻은 개미는 그 반대쪽인 열린 위로 날아감
    function hintLine(s, t) {
      const x = X(s.me.x), y = Y(s.me.y), end = Math.min(Y(V.h) - 8, y + S(4));
      g.globalAlpha = 0.55 + 0.45 * (0.5 - 0.5 * Math.cos(t * 3));
      for (let at = y + S(1); at <= end; at += 16) { disc(x, at, 6, COLOR.ink); disc(x, at, 4, "#ffd24a"); }
      g.globalAlpha = 1;
    }
    // 끝: 빈 상에서 깍두기가 통에 쏙. 뚜껑은 옆에 놓임
    function home(s, t) {
      const jx = X(5), jy = Y(4.6), h = S(3.2), k = Math.min(1, t / FEEL.home);
      const mouth = jy - h * 0.34, at = (from, to) => from + (to - from) * k;
      const move = () => cube(at(X(s.me.x), jx), at(Y(s.me.y), mouth) - Math.sin(k * Math.PI) * S(2.6), 3, 1.15);
      if (k >= 0.8) move();                        // 내려갈 때는 통 뒤로
      jarBody(jx, jy, h); jarLid(jx + h * 0.72, jy + h * 0.42, h * 0.8);
      if (k < 0.8) move();
    }

    // 진 자리 지도 (시험 메뉴): 진 자리에 점, 몇 초째인지 숫자
    const DEATH = { 물림: "#1a0f08", 떨어짐: "#2f6fed", 불: "#ff7a00" };
    function deaths(list) {
      g.font = "bold 12px system-ui, sans-serif"; g.textBaseline = "middle"; g.lineJoin = "round";
      for (const d of list) {
        const x = X(d.x), y = Y(d.y);
        disc(x, y, 8, COLOR.white); disc(x, y, 6, DEATH[d.why] || COLOR.gray);
        g.lineWidth = 3; g.strokeStyle = COLOR.ink; g.strokeText(String(Math.round(d.t)), x + 11, y); g.fillStyle = COLOR.white; g.fillText(String(Math.round(d.t)), x + 11, y);
      }
    }

    // scene: { s, aim, guess, drag, idle, total(방의 개미 수), guide(점선을 보일지), lost({why, x, y, ant}),
    //          jar(처음 화면의 통), road({n, t}), burner, passer({k, t}), hint(초), home(초) }
    function draw(scene) {
      const { s } = scene;
      g.fillStyle = COLOR.floor; g.fillRect(0, 0, L.w, L.h);
      g.save();
      if (fx.shake > 0) g.translate(Math.sin(fx.time * 90) * 5, Math.cos(fx.time * 70) * 4);
      table(s.rim);
      if (scene.burner) burner();
      for (const o of fx.trail) { g.globalAlpha = o.left * 0.4; disc(X(o.x), Y(o.y), S(0.22), "#7a3218"); g.globalAlpha = 1; }
      things(s);
      const bold = (a) => a.st === "벼름" || a.st === "덮침";
      for (const a of s.ants) if (!bold(a)) ant(a, s.me, s.tell || V.tell);
      if (scene.aim) pullLine(s, scene.aim);
      for (const a of s.ants) if (bold(a)) ant(a, s.me, s.tell || V.tell);
      if (scene.hint != null && !scene.aim) hintLine(s, scene.hint);
      if (scene.home != null) home(s, scene.home);
      else if (!scene.lost) { me(s, scene.aim); stuckAnts(s); }
      effects();
      if (scene.aim) { if (s.stuck.length && scene.guide && on.guide) throwGuide(s, scene.aim); aimDots(s, scene.aim, scene.guess); }
      g.restore();
      if (scene.total) left(s, scene.total);
      if (scene.deaths) deaths(scene.deaths);
      if (scene.passer) passer(scene.passer);
      if (scene.jar) jar(L.w - 36, Math.max(30, L.oy - 46), 40);
      if (scene.road) road(scene.road);
      if (on.dark && fx.dark > 0) {
        const grad = g.createRadialGradient(L.w / 2, L.h / 2, L.w * 0.3, L.w / 2, L.h / 2, L.h * 0.62);
        grad.addColorStop(0, "#0000"); grad.addColorStop(1, `rgba(0,0,0,${Math.min(0.75, fx.dark * 1.3)})`);
        g.fillStyle = grad; g.fillRect(0, 0, L.w, L.h);
      }
      if (scene.lost) cause(s, scene.lost);
      fingers(scene.drag);
      if (scene.idle != null) hint(s, scene.idle);
    }

    resize();
    return { layout: L, on, resize, reserve: (px, top = 64) => { if (px !== foot || top !== head) { foot = px; head = top; resize(); } }, reset, react, tick, draw, frozen: () => fx.freeze > 0, calm: (yes) => { calm = yes; if (yes) fx.shake = 0; } };
  }
  root.KD.view = { create, COLOR };
})(this);
