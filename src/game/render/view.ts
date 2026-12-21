// 캔버스(Three) ↔ DOM 오버레이를 잇는 뷰 좌표. GameWorld가 매 프레임 갱신하고,
// 데미지 넘버(DOM)가 월드→스크린 투영에 쓴다. 모듈 싱글턴이라 import만으로 공유.
export const view = {
  camX: 0, // 카메라 중심 월드 x
  camY: 0,
  ppu: 1,  // pixels-per-unit (화면px / 월드유닛) = height / viewHeight
  w: 0,    // 캔버스 픽셀 폭
  h: 0,
};

/** 월드 좌표 → 스크린 픽셀(좌상단 기준). */
export function worldToScreen(x: number, y: number): [number, number] {
  return [view.w / 2 + (x - view.camX) * view.ppu, view.h / 2 - (y - view.camY) * view.ppu];
}
