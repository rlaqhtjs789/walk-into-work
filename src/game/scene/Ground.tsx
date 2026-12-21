import { useFrame, useThree } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import * as THREE from "three";
import { LAYER, WORLD } from "../config/world";

// ─────────────────────────────────────────────────────────────────────────
//  바닥 — "집 앞 골목" 동네 포장길을 픽셀 타일로 깐다(GDD §8 1일차).
//
//  고속도로(X). 아침 동네 골목 느낌: 어둑한 포장 + 균열 + 자갈 + 드문드문 잔디.
//  타일 하나를 도트로 구워 NearestFilter로 또렷하게, 카메라를 따라 무한 반복.
//  바닥은 어둡게(VFX가 튀는 무대). 주연은 네온 이펙트.
// ─────────────────────────────────────────────────────────────────────────

const TILE_PX = 64;   // 타일 텍스처 한 변(도트 수)
const TILE_WORLD = 5; // 타일 하나가 덮는 월드 유닛 → 약 12.8 도트/유닛(스프라이트와 결 맞춤)

/** 골목 포장 타일을 도트로 굽는다. 결정적 의사난수로 매번 같은 무늬. */
function bakeGroundTile(): THREE.Texture {
  const c = document.createElement("canvas");
  c.width = c.height = TILE_PX;
  const ctx = c.getContext("2d")!;

  // 베이스 포장
  ctx.fillStyle = "#38333b";
  ctx.fillRect(0, 0, TILE_PX, TILE_PX);

  // 간단한 결정적 해시(픽셀 좌표 → 0~1). Math.random 안 써서 항상 동일.
  const rnd = (x: number, y: number) => {
    const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
    return s - Math.floor(s);
  };

  const put = (x: number, y: number, color: string) => {
    ctx.fillStyle = color; ctx.fillRect(x, y, 1, 1);
  };

  // 얼룩 노이즈(밝고 어두운 자갈 느낌)
  for (let y = 0; y < TILE_PX; y++) {
    for (let x = 0; x < TILE_PX; x++) {
      const r = rnd(x, y);
      if (r > 0.93) put(x, y, "#423c46");       // 밝은 자갈
      else if (r < 0.06) put(x, y, "#2d2931");   // 어두운 틈
    }
  }

  // 큼직한 균열 몇 줄(대각)
  const crack = (x0: number, y0: number, len: number, dx: number, dy: number) => {
    let x = x0, y = y0;
    for (let i = 0; i < len; i++) {
      put(Math.floor(x), Math.floor(y), "#262229");
      x += dx + (rnd(i, x0) - 0.5) * 0.8;
      y += dy;
    }
  };
  crack(10, 4, 20, 0.4, 1);
  crack(48, 30, 16, -0.5, 1);

  // 드문드문 잔디 tuft(골목 가장자리 느낌). 몇 군데만.
  const tuft = (cx: number, cy: number) => {
    const col = ["#45542f", "#52643a", "#3c4a2a"];
    for (let i = 0; i < 7; i++) {
      const gx = cx + Math.floor((rnd(cx + i, cy) - 0.5) * 6);
      const gy = cy + Math.floor((rnd(cx, cy + i) - 0.5) * 5);
      put(gx, gy, col[i % 3]);
    }
  };
  tuft(14, 50);
  tuft(54, 12);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.magFilter = THREE.NearestFilter; // 또렷한 도트
  tex.minFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  return tex;
}

export function Ground() {
  const mesh = useRef<THREE.Mesh>(null!);
  const camera = useThree((s) => s.camera);

  const { material, span } = useMemo(() => {
    const tex = bakeGroundTile();
    const span = WORLD.viewHeight * 4;
    tex.repeat.set(span / TILE_WORLD, span / TILE_WORLD);
    const material = new THREE.MeshBasicMaterial({ map: tex, toneMapped: false });
    return { material, span };
  }, []);

  // 평면은 카메라를 따라붙고, 텍스처 오프셋을 카메라 위치만큼 밀어 '월드 고정'처럼 보이게.
  useFrame(() => {
    mesh.current.position.set(camera.position.x, camera.position.y, LAYER.ground);
    const map = (mesh.current.material as THREE.MeshBasicMaterial).map!;
    map.offset.set(camera.position.x / TILE_WORLD, camera.position.y / TILE_WORLD);
  });

  return (
    <mesh ref={mesh} material={material}>
      <planeGeometry args={[span, span]} />
    </mesh>
  );
}
