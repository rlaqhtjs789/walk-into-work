import { Bloom, EffectComposer, Vignette } from "@react-three/postprocessing";

// ─────────────────────────────────────────────────────────────────────────
//  포스트프로세싱 — "게임사급"으로 보이게 하는 마지막 한 겹(GDD §12).
//
//  Bloom: 밝은 픽셀(가산 글로우·흰 코어)만 골라 번지게 한다. 투사체·파티클·젬이
//         빛을 뿜는 것처럼 보이는 이유가 전부 이것. threshold로 "얼마나 밝아야
//         번질지"를 정해, 어두운 바닥/적은 안 번지고 VFX만 터지게 한다.
//  Vignette: 화면 가장자리를 살짝 눌러 시선을 가운데(전장)로 모은다. 공짜 무드.
// ─────────────────────────────────────────────────────────────────────────

export function Effects() {
  return (
    <EffectComposer>
      <Bloom
        intensity={0.7}
        luminanceThreshold={0.66}   // 이 밝기 넘는 것만 번짐(네온 VFX만, 도트는 또렷하게 유지)
        luminanceSmoothing={0.2}
        mipmapBlur                  // 부드럽고 싼 블러(큰 글로우에 유리)
        radius={0.55}
      />
      <Vignette eskil={false} offset={0.3} darkness={0.55} />
    </EffectComposer>
  );
}
