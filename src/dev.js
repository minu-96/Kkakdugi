// 시험 메뉴. 주소에 ?dev를 붙였을 때만 나온다. 값 두 배·절반, 반응 하나씩 켜고 끄기
(function (root) {
  "use strict";
  const { V } = root.KD.data;
  const T = root.KD.text.dev;
  const VALUES = ["vmax", "rub", "tell"];
  const BASE = Object.fromEntries(VALUES.map((k) => [k, V[k]]));

  // 지금 두 배나 절반으로 바꾼 값. 없으면 null (기록에 같이 적는다)
  function changed() {
    const out = VALUES.filter((k) => V[k] !== BASE[k]);
    return out.length ? Object.fromEntries(out.map((k) => [k, V[k]])) : null;
  }

  const flags = { safe: false, deaths: false };          // 안 다침, 진 자리 지도

  const el = (tag, props, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };

  // view: 반응 스위치. more: 다음 명세서가 더하는 줄들
  function mount(ui, view, more) {
    if (!new URLSearchParams(location.search).has("dev")) return null;
    const panel = el("div", { className: "devpanel", hidden: true });
    const button = el("button", { className: "devbtn", type: "button", textContent: "⚙" });
    button.setAttribute("aria-label", "?dev");
    const paintAll = () => panel.querySelectorAll("button").forEach((x) => x.paint && x.paint());
    button.addEventListener("click", () => { panel.hidden = !panel.hidden; paintAll(); });
    const toggle = (label, get, set) => {
      const b = el("button", { type: "button", textContent: label });
      const paint = () => b.setAttribute("aria-pressed", String(get()));
      b.addEventListener("click", () => { set(!get()); paintAll(); });
      b.paint = paint; paint();
      return b;
    };
    for (const key of VALUES) {
      const name = el("span", { className: "name" });
      const label = () => { name.textContent = `${T[key]} ${Math.round(V[key] * 100) / 100}`; };
      label();
      const pick = (times, text) => {
        const b = toggle(text, () => V[key] === BASE[key] * times, (to) => { V[key] = to ? BASE[key] * times : BASE[key]; });
        b.addEventListener("click", label);
        return b;
      };
      panel.append(el("div", { className: "row" }, name, pick(0.5, T.half), pick(2, T.double)));
    }
    panel.append(el("div", { className: "row" }, ...Object.keys(view.on).map((key) => toggle(T[key], () => view.on[key], (to) => { view.on[key] = to; }))));
    if (more) panel.append(...more({ el, toggle }));
    ui.append(button, panel);
    return { panel };
  }
  // 방 고르기와 규칙 후보 (시험 메뉴에서만 열두 방을 모두 연다)
  function rooms(go, rule) {
    return ({ el, toggle }) => {
      const { ROOMS, RULES } = root.KD.data;
      const press = (text, what) => { const b = el("button", { type: "button", textContent: text }); b.addEventListener("click", what); return b; };
      const flag = (key) => toggle(T[key], () => flags[key], (to) => { flags[key] = to; });
      return [
        el("div", { className: "row" }, flag("safe"), flag("deaths")),
        el("div", { className: "row" }, ...RULES.map((name) => toggle(name, () => rule.get() === name, () => rule.set(name)))),
        el("div", { className: "row" }, press(T.toy, () => go(0)), ...ROOMS.map((r, i) => press(`${i + 1} ${r.name}`, () => go(i + 1)))),
      ];
    };
  }
  root.KD.dev = { mount, changed, rooms, flags };
})(this);
