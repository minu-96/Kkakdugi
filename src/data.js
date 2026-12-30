// 값과 방. 길이의 단위는 '칸', 시간은 초. V, ANT, THING, ROOMS는 docs/balance/sim/kkakdugi-sim.js와 같은 값이다
(function (root) {
  "use strict";

  const V = {
    w: 10, h: 14,                              // 식탁
    r: 0.45, vmin: 4, vmax: 16, rub: 14,       // 깍두기: 반지름, 튕기는 빠르기, 미끄러지다 줄어드는 정도(칸/초²)
    ready: 1.5,                                // 이보다 느려지면 다시 튕길 수 있음
    lives: 3, safe: 1.0,                       // 목숨, 다친 뒤 안 다치는 시간
    see: 1.7, tell: 0.8, lunge: 7, lungeT: 0.35, rest: 0.9, stun: 0.5,
    bounce: 0.8, antRub: 9,
    smash: 6, smashBig: 10,                    // '누르기'에서 필요한 빠르기
    heavy: 0.2,                                // '묻히기'에서 하나 붙을 때마다 느려지는 정도
    puffR: 2.8, puffV: 10, puffStun: 2, fireR: 0.8, back: 5,
  };

  const ANT = {
    일: { r: 0.36, m: 0.6, v: 1.5 },
    병정: { r: 0.5, m: 1.6, v: 1.0, rest: 1.8 },
    불: { r: 0.34, m: 0.5, v: 2.1, cool: true },  // 불에 안 탐
  };

  const THING = {
    국그릇: { r: 1.05, fixed: true }, 불: { r: V.fireR, zone: true }, 후추: { r: 0.45, fixed: true },
  };

  // rim은 턱이 있는 쪽(왼 오 위 아). 턱이 없는 쪽으로만 떨어진다
  const ROOMS = [
    { name: "털어 내기", fresh: "묻히고 털기", me: [5, 9], rim: "왼오아", ants: [["일", 5, 4.5]] },
    { name: "둘이 온다", fresh: "", me: [5, 9], rim: "왼오아", ants: [["일", 3, 4], ["일", 7, 4]] },
    { name: "국그릇", fresh: "국그릇", me: [5, 10], rim: "왼오위아", ants: [["일", 5, 3]], things: [["국그릇", 5, 6.5]] },
    { name: "턱이 없다", fresh: "나도 떨어짐", me: [5, 8], rim: "", ants: [["일", 3, 3], ["일", 7, 3], ["일", 5, 13]] },
    { name: "불판", fresh: "불", me: [5, 11], rim: "왼오위아", ants: [["일", 5, 3]], things: [["불", 5, 6.5]] },
    { name: "후추통", fresh: "후추통", me: [5, 11.5], rim: "위아", ants: [["일", 4, 3], ["일", 6, 3], ["일", 5, 2]], things: [["후추", 5, 7]] },
    { name: "병정개미", fresh: "병정개미", me: [5, 11], rim: "왼아", ants: [["병정", 5, 3]] },
    { name: "늦은 저녁", fresh: "", me: [5, 10], rim: "왼오위아", ants: [["일", 2, 4], ["일", 8, 4]], things: [["국그릇", 3.2, 6.5], ["불", 7, 6.5]] },
    { name: "불개미", fresh: "불개미", me: [5, 11.5], rim: "왼오위아", ants: [["불", 5, 3]], things: [["불", 7, 6.5], ["국그릇", 3, 6.5]] },
    { name: "몰려온다", fresh: "", me: [5, 11.5], rim: "위아", ants: [["일", 3.5, 3], ["일", 6.5, 3], ["일", 5, 2], ["불", 5, 4]], things: [["후추", 5, 7]] },
    { name: "병정 둘", fresh: "", me: [5, 11], rim: "왼위아", ants: [["병정", 3, 3], ["병정", 7, 3]], things: [["국그릇", 3, 6.5]] },
    { name: "잔칫상", fresh: "", me: [5, 11.5], rim: "위아", ants: [["일", 2, 4], ["일", 8, 4], ["불", 5, 2], ["병정", 5, 4], ["일", 5, 1]], things: [["후추", 5, 7], ["국그릇", 8, 9], ["불", 2, 9]] },
  ];

  // 빈 식탁 (DEV-002). 개미와 이기는 조건이 없다. 물건 자리와 열린 쪽은 AI가 넣은 값
  const TOY = { name: "빈 식탁", toy: true, me: [5, 10], rim: "왼아", ants: [], things: [["국그릇", 2.8, 4.8], ["불", 7.6, 3.6], ["후추", 6.6, 7.6]] };

  // 규칙 후보 (PLAY-02). 화면에는 가, 나, 다로만 보인다
  const RULES = ["밀기", "누르기", "묻히기"];
  const RULE = "묻히기";                       // 재미 관문에서 고른 규칙 (2026-12-30)
  // 끝 화면의 빈 상
  const END = { name: "끝", toy: true, me: [5, 10], rim: "왼오위아", ants: [], things: [] };

  const INPUT = {
    min: 12, max: 120,                         // 당기는 거리(픽셀). 12 아래는 취소, 120에서 가장 셈
    buffer: 0.25,                              // 미끄러지는 동안 놓으면, 이 안에 멈출 때 나감(초)
  };

  // 도움 셋 (RISK-04). after: 같은 방에서 이만큼 지면 보여 줌
  const HELP = { slow: 0.5, lives: 5, tell: 1.2, after: 3 };

  // 반응의 값 (TELL-03)
  const FEEL = {
    stick: 0.05, big: 0.08, hurt: 0.1,         // 멈칫(초)
    bigCount: 3,                               // 한 번의 튕기기로 이만큼 치우면 크게
    shake: 0.12, blink: 1.0,
    lost: 0.8,                                 // 진 까닭을 보여 주는 시간
    won: 0.8,                                  // 이긴 뒤 조용한 시간
    intro: 1.0,                                // 방 번호와 이름
    idle: 4.0,                                 // 시작 화면에서 손가락 그림이 나오기까지
    guides: 3,                                 // 털 때의 점선을 보여 주는 횟수 (TELL-02)
    go: 0.6,                                   // 처음 화면에서 튕겨 멈춘 뒤 1번 방까지
    hint: 8,                                   // 1번 방: 붙은 채 이만큼 있으면 점선이 숨 쉼
    home: 0.8,                                 // 끝 화면에서 통에 들어가는 시간
  };

  const data = { V, ANT, THING, ROOMS, TOY, END, RULE, RULES, INPUT, FEEL, HELP };
  if (typeof module !== "undefined" && module.exports) module.exports = data;
  else (root.KD = root.KD || {}).data = data;
})(this);
