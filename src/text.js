// 화면에 나오는 말은 모두 여기. 기획의 TELL-01 '화면에 나오는 말'에 있는 것만 쓴다. 다른 말이 필요하면 묻는다
(function (root) {
  "use strict";
  const text = {
    title: "튀어라, 깍두기",
    pull: "당겼다가 놓아 봐",
    ruleLine: "부딪히면 붙고, 다시 튕기면 반대쪽으로 날아간다",
    lost: { 물림: "물렸다", 떨어짐: "떨어졌다", 불: "데었다" },
    pauseButton: "멈춤",                       // 그림 단추. 화면 읽기에만 쓰는 이름
    resume: "계속", restart: "처음부터", rooms: "방 고르기", calm: "흔들림 줄이기",
    copy: "기록 복사", copied: "복사했어요", copyWhat: "방마다 몇 번 만에 이겼는지와 어디서 졌는지가 담겨요",
    nosave: "이 기기에서는 저장이 안 돼요",
    help: { slow: "겨누는 동안 느리게", lives: "목숨 다섯", tell: "개미가 천천히 덮침" },
    go: "이어서",                              // 하던 판이 있을 때
    cleared: "상 다 치웠다", again: "다시",     // 끝 화면
    // 시험 메뉴(?dev)에만 나오는 말. 기획에 이미 적힌 낱말만 씀
    dev: {
      vmax: "가장 센 빠르기", rub: "줄어드는 정도", tell: "벼르는 시간", double: "두 배", half: "절반",
      stop: "멈칫", squash: "찌그러짐", stretch: "늘어남", swell: "부풂", guide: "점선", ring: "고리", shake: "흔들림", dots: "멈출 자리 점", blink: "깜박임", dark: "어두워짐",
      toy: "빈 식탁", safe: "안 다침", deaths: "진 자리 지도",
    },
  };
  if (typeof module !== "undefined" && module.exports) module.exports = text;
  else (root.KD = root.KD || {}).text = text;
})(this);
