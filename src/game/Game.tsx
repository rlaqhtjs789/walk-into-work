import { Canvas } from "@react-three/fiber";
import { useEffect, useMemo } from "react";
import { resumeAudio } from "./audio/sound";
import { TopDownCamera } from "./camera/TopDownCamera";
import { useKeyboard } from "./input/useKeyboard";
import { Effects } from "./postfx/Effects";
import { GameWorld } from "./render/GameWorld";
import { Ground } from "./scene/Ground";
import { createSimulation } from "./sim/simulation";
import { Overlay } from "./ui/Overlay";

/**
 * 출근 서바이버 — 게임 루트.
 *
 * 조립도:
 *   sim(심장, React 밖 순수 로직)  ──step──▶  GameWorld(몸, 풀→InstancedMesh)
 *   useKeyboard(입력 ref)          ──읽힘──▶  GameWorld
 *   Ground(무한 바닥) · Effects(블룸) · TopDownCamera(직교 줌)  = 캔버스 안
 *   Overlay(HUD·레벨업·사망)                                     = 캔버스 밖 DOM
 */
export function Game() {
  const sim = useMemo(() => createSimulation(), []);
  const input = useKeyboard();

  // 첫 클릭/키 입력에서 오디오 깨우기(브라우저 자동재생 정책)
  useEffect(() => {
    const wake = () => resumeAudio();
    window.addEventListener("pointerdown", wake);
    window.addEventListener("keydown", wake);
    return () => {
      window.removeEventListener("pointerdown", wake);
      window.removeEventListener("keydown", wake);
    };
  }, []);

  return (
    <>
      <Canvas
        orthographic
        dpr={[1, 2]}
        camera={{ position: [0, 0, 100], near: 0.1, far: 1000 }}
        gl={{ antialias: true }}
      >
        <color attach="background" args={["#2e2a32"]} />
        <TopDownCamera />
        <Ground />
        <GameWorld sim={sim} input={input} />
        <Effects />
      </Canvas>
      <Overlay sim={sim} />
    </>
  );
}
