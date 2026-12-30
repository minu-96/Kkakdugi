// 당기기. 화면 아무 데나 누르고 당겼다가 놓으면 반대쪽. 손가락 하나만 본다
(function (root) {
  "use strict";
  const { INPUT } = root.KD.data;

  function create(el, on) {
    let drag = null;
    const aim = () => {
      if (!drag) return null;
      const dx = drag.x0 - drag.x, dy = drag.y0 - drag.y, d = Math.hypot(dx, dy);
      if (d < INPUT.min) return null;
      return { ang: Math.atan2(dy, dx), pow: Math.min(1, (d - INPUT.min) / (INPUT.max - INPUT.min)) };
    };
    el.addEventListener("pointerdown", (e) => {
      if (drag || (e.pointerType === "mouse" && e.button !== 0)) return;
      e.preventDefault();
      drag = { id: e.pointerId, x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY, far: 0 };
      try { el.setPointerCapture(e.pointerId); } catch { /* 이미 떨어진 손가락 */ }
      on.press();
    });
    el.addEventListener("pointermove", (e) => {
      if (!drag || e.pointerId !== drag.id) return;
      drag.x = e.clientX; drag.y = e.clientY;
      drag.far = Math.max(drag.far, Math.hypot(drag.x - drag.x0, drag.y - drag.y0));
    });
    el.addEventListener("pointerup", (e) => {
      if (!drag || e.pointerId !== drag.id) return;
      drag.x = e.clientX; drag.y = e.clientY;
      const a = aim(), far = Math.max(drag.far, Math.hypot(drag.x - drag.x0, drag.y - drag.y0));
      drag = null;
      on.release(a, far >= INPUT.min);
    });
    const drop = (e) => { if (drag && e.pointerId === drag.id) drag = null; };
    el.addEventListener("pointercancel", drop);
    el.addEventListener("contextmenu", (e) => e.preventDefault());
    return { aim, drag: () => drag, cancel: () => { drag = null; } };
  }
  root.KD.input = { create };
})(this);
