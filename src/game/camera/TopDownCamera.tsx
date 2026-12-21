import { useThree } from "@react-three/fiber";
import { useLayoutEffect } from "react";
import type { OrthographicCamera } from "three";
import { WORLD } from "../config/world";

/**
 * 머리 위에서 수직으로 내려다보는 직교(orthographic) 카메라.
 *
 * 원근 카메라는 "멀수록 작게" 그려 깊이를 만든다 — 지난 스테이지의 3D 걷기 트랙이 그랬다.
 * 직교는 멀어도 크기가 안 변한다. 자를 대고 위에서 베껴 그린 설계도처럼.
 * 그래서 탑다운 2D엔 직교가 정답이다: 같은 적은 화면 위든 아래든 늘 같은 크기로 보인다.
 *
 * zoom만 창 높이에 맞춰주면 "세로로 항상 viewHeight 유닛"이 보장된다.
 * (가로는 창이 넓을수록 더 보인다 — 2D에선 그게 자연스럽다. 넓은 모니터 = 넓은 시야)
 */
export function TopDownCamera() {
  const camera = useThree((s) => s.camera) as OrthographicCamera;
  const height = useThree((s) => s.size.height);

  // 창 크기가 바뀔 때마다 zoom 재계산. zoom = 화면 px / 담고 싶은 월드 유닛.
  useLayoutEffect(() => {
    camera.zoom = height / WORLD.viewHeight;
    camera.updateProjectionMatrix(); // zoom을 바꿨으면 이걸 불러줘야 반영된다 — 자주 까먹는 함정.
  }, [camera, height]);

  return null;
}
