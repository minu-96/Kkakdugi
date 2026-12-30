// 화면에 나오는 말은 모두 여기. 기획의 TELL-01 '화면에 나오는 말'에 있는 것만 쓴다. 다른 말이 필요하면 묻는다
(function (root) {
  "use strict";
  const text = {
    title: "튀어라, 깍두기",
    pull: "당겼다가 놓아 봐",
    ruleLine: "부딪히면 붙고, 다시 튕기면 반대쪽으로 날아간다",
    // 시험 메뉴(?dev)에만 나오는 말. 기획에 이미 적힌 낱말만 씀
    dev: {
      vmax: "가장 센 빠르기", rub: "줄어드는 정도", tell: "벼르는 시간", double: "두 배", half: "절반",
      stop: "멈칫", squash: "찌그러짐", stretch: "늘어남", ring: "고리", shake: "흔들림", dots: "멈출 자리 점", blink: "깜박임", dark: "어두워짐",
    },
  };
  if (typeof module !== "undefined" && module.exports) module.exports = text;
  else (root.KD = root.KD || {}).text = text;
})(this);
