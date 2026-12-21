import { useFrame, useThree } from "@react-three/fiber";
import { useMemo, useRef, type RefObject } from "react";
import * as THREE from "three";
import { ENEMIES } from "../config/balance";
import { LAYER, WORLD } from "../config/world";
import { PROJ } from "../data/weapons";
import type { InputState } from "../input/useKeyboard";
import type { Simulation } from "../sim/simulation";
import { useGameStore } from "../state/store";
import { bossMask, bossSprite, enemyMask, enemySprite, glowTex, playerSprite, projectileKinds, projectileSprite } from "./textures";
import { view } from "./view";

// ─────────────────────────────────────────────────────────────────────────
//  GameWorld — 심장(sim)과 몸(Three)을 잇는 렌더러.
//  매 프레임: sim.step → 카메라 팔로우/셰이크 → 풀을 InstancedMesh에 미러링.
//  투사체는 "글로우(가산) 한 겹 + 종류별 테마 도트 한 겹"으로 그려 병맛+화려함 둘 다.
// ─────────────────────────────────────────────────────────────────────────

export function GameWorld({ sim, input }: { sim: Simulation; input: RefObject<InputState> }) {
  const camera = useThree((s) => s.camera);
  const size = useThree((s) => s.size);
  const selectedChar = useGameStore((s) => s.selectedChar);
  const charForSprite = selectedChar ?? "gabal";

  const player = useRef<THREE.Mesh>(null!);
  const shadow = useRef<THREE.Mesh>(null!);
  const bossMesh = useRef<THREE.Mesh>(null!);
  const bossFlash = useRef<THREE.Mesh>(null!);
  const enemyMeshes = useRef<THREE.InstancedMesh[]>([]);
  const enemyFlash = useRef<THREE.InstancedMesh[]>([]);
  const projGlow = useRef<THREE.InstancedMesh>(null!);
  const projMeshes = useRef<THREE.InstancedMesh[]>([]);
  const gemMesh = useRef<THREE.InstancedMesh>(null!);
  const partMesh = useRef<THREE.InstancedMesh>(null!);

  const dummy = useMemo(() => new THREE.Object3D(), []);
  const col = useMemo(() => new THREE.Color(), []);
  const MINT = useMemo(() => new THREE.Color(0.45, 1.0, 0.72), []);
  const baldState = useRef(false); // 김가발 민머리 상태(가발 날아간 동안)

  useFrame((state, dt) => {
    sim.step(dt, input.current);

    const p = sim.getPlayer();
    const t = state.clock.elapsedTime;
    const hasChar = useGameStore.getState().selectedChar !== null;

    // 카메라 팔로우 + 셰이크
    const k = Math.min(1, WORLD.cameraLerp * dt);
    camera.position.x += (p.x - camera.position.x) * k;
    camera.position.y += (p.y - camera.position.y) * k;
    const trauma = sim.getTrauma();
    if (trauma > 0) {
      const amp = WORLD.maxShake * trauma * trauma;
      camera.position.x += (Math.random() * 2 - 1) * amp;
      camera.position.y += (Math.random() * 2 - 1) * amp;
    }

    // 데미지 넘버(DOM)가 쓸 뷰 좌표 갱신
    view.camX = camera.position.x; view.camY = camera.position.y;
    view.ppu = size.height / WORLD.viewHeight; view.w = size.width; view.h = size.height;

    // 플레이어
    const bob = Math.sin(t * 7) * 0.05;
    // 공격 모션 — 쏠 때 조준 방향으로 확 내질렀다 돌아옴(던지기/휘두르기 손맛)
    let lx = 0, ly = 0;
    let lean = THREE.MathUtils.clamp(-p.vx * 0.03, -0.18, 0.18);
    if (p.attackTime > 0) {
      const punch = Math.sin((p.attackTime / 0.2) * Math.PI); // 0→1→0
      lx = Math.cos(p.attackDir) * 0.5 * punch;
      ly = Math.sin(p.attackDir) * 0.5 * punch;
      lean += -Math.cos(p.attackDir) * 0.35 * punch; // 던지는 쪽으로 기울임
    }
    player.current.position.set(p.x + lx, p.y + bob + ly, LAYER.player);
    player.current.rotation.z = lean;
    player.current.scale.setScalar(1.9 * (p.hitFlash > 0 ? 1.12 : 1));
    player.current.visible = hasChar && (p.invuln > 0 ? Math.sin(t * 40) > -0.3 : true);
    shadow.current.visible = hasChar;
    shadow.current.position.set(p.x, p.y - 0.6, LAYER.ground + 0.01);

    // 김가발 개그 — 가발(부메랑)이 날아가 있는 동안엔 민머리, 돌아오면 다시 장착.
    if (charForSprite === "gabal") {
      let toupeeOut = false;
      const prs2 = sim.projectiles.items;
      for (let i = 0; i < prs2.length; i++) { if (prs2[i].active && prs2[i].kind === PROJ.TOUPEE) { toupeeOut = true; break; } }
      if (toupeeOut !== baldState.current) {
        baldState.current = toupeeOut;
        const mat = player.current.material as THREE.MeshBasicMaterial;
        mat.map = playerSprite(toupeeOut ? "gabal_bald" : "gabal").tex;
        mat.needsUpdate = true;
      }
    } else {
      baldState.current = false;
    }

    // 적 — 풀컬러 베이스 + 피격 시 흰 마스크를 가산으로 덧씌워 플래시.
    const es = sim.enemies.items;
    for (let ty = 0; ty < enemyMeshes.current.length; ty++) {
      const mesh = enemyMeshes.current[ty];
      const flash = enemyFlash.current[ty];
      if (!mesh || !flash) continue;
      let j = 0, fj = 0;
      for (let i = 0; i < es.length; i++) {
        const e = es[i];
        if (!e.active || e.type !== ty) continue;
        const f = e.flash > 0 ? Math.min(1, e.flash / 0.06) : 0;
        dummy.position.set(e.x, e.y, LAYER.enemy);
        dummy.rotation.z = Math.sin(t * 9 + i) * 0.08;
        dummy.scale.setScalar(e.radius * 3.0 * (1 + 0.28 * f)); // 맞으면 움찔 확대
        dummy.updateMatrix();
        mesh.setMatrixAt(j, dummy.matrix);
        j++;
        if (f > 0) {
          flash.setMatrixAt(fj, dummy.matrix);
          col.setRGB(f, f, f);
          flash.setColorAt(fj, col);
          fj++;
        }
      }
      mesh.count = j;
      mesh.instanceMatrix.needsUpdate = true;
      flash.count = fj;
      flash.instanceMatrix.needsUpdate = true;
      if (fj > 0 && flash.instanceColor) flash.instanceColor.needsUpdate = true;
    }

    // 보스 — 일차별 큰 단일 메시(kind) + 피격 흰 플래시
    const b = sim.getBoss();
    bossMesh.current.visible = b.active;
    bossFlash.current.visible = false;
    if (b.active) {
      const bs = bossSprite(b.kind), bm = bossMask(b.kind);
      const mMat = bossMesh.current.material as THREE.MeshBasicMaterial;
      const fMat = bossFlash.current.material as THREE.MeshBasicMaterial;
      if (mMat.map !== bs.tex) { mMat.map = bs.tex; mMat.needsUpdate = true; }
      if (fMat.map !== bm.tex) { fMat.map = bm.tex; fMat.needsUpdate = true; }
      const by = b.y + Math.sin(t * 4) * 0.08;
      const bf = b.flash > 0 ? Math.min(1, b.flash / 0.06) : 0;
      const scl = 4.2 * (1 + 0.1 * bf);
      bossMesh.current.position.set(b.x, by, LAYER.enemy + 0.2);
      bossMesh.current.scale.set(scl * bs.aspect, scl, 1);
      if (bf > 0) {
        bossFlash.current.visible = true;
        bossFlash.current.position.set(b.x, by, LAYER.enemy + 0.21);
        bossFlash.current.scale.set(scl * bs.aspect, scl, 1);
        fMat.opacity = bf;
      }
    }

    // 투사체 — 글로우(전부) + 종류별 테마 도트
    const prs = sim.projectiles.items;
    // (a) 글로우 레이어
    {
      let j = 0;
      for (let i = 0; i < prs.length; i++) {
        const pr = prs[i];
        if (!pr.active) continue;
        dummy.position.set(pr.x, pr.y, LAYER.projectile - 0.01);
        dummy.rotation.z = 0;
        dummy.scale.setScalar(pr.radius * 2.0); // 작은 halo(아이템을 가리지 않게)
        dummy.updateMatrix();
        projGlow.current.setMatrixAt(j, dummy.matrix);
        col.setRGB(pr.cr, pr.cg, pr.cb);
        projGlow.current.setColorAt(j, col);
        j++;
      }
      projGlow.current.count = j;
      projGlow.current.instanceMatrix.needsUpdate = true;
      if (projGlow.current.instanceColor) projGlow.current.instanceColor.needsUpdate = true;
    }
    // (b) 종류별 도트 레이어
    for (let kd = 0; kd < projMeshes.current.length; kd++) {
      const mesh = projMeshes.current[kd];
      if (!mesh) continue;
      const aspect = projectileSprite(kd).aspect;
      let j = 0;
      for (let i = 0; i < prs.length; i++) {
        const pr = prs[i];
        if (!pr.active || pr.kind !== kd) continue;
        dummy.position.set(pr.x, pr.y, LAYER.projectile);
        dummy.rotation.z = pr.spin ? pr.age * 12 : Math.atan2(pr.vy, pr.vx);
        const hgt = pr.radius * 2.2;
        dummy.scale.set(hgt * aspect, hgt, 1);
        dummy.updateMatrix();
        mesh.setMatrixAt(j, dummy.matrix);
        j++;
      }
      mesh.count = j;
      mesh.instanceMatrix.needsUpdate = true;
    }

    // 젬
    {
      let j = 0;
      const pulse = 0.85 + Math.sin(t * 6) * 0.15;
      const gs = sim.gems.items;
      for (let i = 0; i < gs.length; i++) {
        const g = gs[i];
        if (!g.active) continue;
        dummy.position.set(g.x, g.y, LAYER.gem);
        dummy.rotation.z = 0;
        dummy.scale.setScalar(0.65 * pulse);
        dummy.updateMatrix();
        gemMesh.current.setMatrixAt(j, dummy.matrix);
        gemMesh.current.setColorAt(j, MINT);
        j++;
      }
      gemMesh.current.count = j;
      gemMesh.current.instanceMatrix.needsUpdate = true;
      if (gemMesh.current.instanceColor) gemMesh.current.instanceColor.needsUpdate = true;
    }

    // 파티클
    {
      let j = 0;
      const arr = sim.particles.items;
      for (let i = 0; i < arr.length; i++) {
        const pt = arr[i];
        if (!pt.active) continue;
        const f = pt.life / pt.maxLife;
        dummy.position.set(pt.x, pt.y, LAYER.particle);
        dummy.rotation.z = 0;
        dummy.scale.setScalar(pt.size * (0.4 + f) * 2.2);
        dummy.updateMatrix();
        partMesh.current.setMatrixAt(j, dummy.matrix);
        col.setRGB(pt.r * f, pt.g * f, pt.b * f);
        partMesh.current.setColorAt(j, col);
        j++;
      }
      partMesh.current.count = j;
      partMesh.current.instanceMatrix.needsUpdate = true;
      if (partMesh.current.instanceColor) partMesh.current.instanceColor.needsUpdate = true;
    }
  });

  const glowMat = () => (
    <meshBasicMaterial map={glowTex()} transparent depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} />
  );

  return (
    <group>
      <mesh ref={shadow} scale={[1.0, 0.45, 1]}>
        <circleGeometry args={[0.5, 24]} />
        <meshBasicMaterial color="#000000" transparent opacity={0.28} depthWrite={false} toneMapped={false} />
      </mesh>

      {/* 플레이어 — 선택한 캐릭터 도트 */}
      <mesh ref={player} key={charForSprite}>
        <planeGeometry args={[playerSprite(charForSprite).aspect, 1]} />
        <meshBasicMaterial map={playerSprite(charForSprite).tex} transparent alphaTest={0.5} toneMapped={false} />
      </mesh>

      {/* 보스(일차별) + 피격 플래시 오버레이 — 1x1 지오메트리에 kind별 텍스처 스왑 */}
      <mesh ref={bossMesh} visible={false}>
        <planeGeometry args={[1, 1]} />
        <meshBasicMaterial map={bossSprite(0).tex} transparent alphaTest={0.5} toneMapped={false} />
      </mesh>
      <mesh ref={bossFlash} visible={false}>
        <planeGeometry args={[1, 1]} />
        <meshBasicMaterial map={bossMask(0).tex} transparent depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} opacity={0} />
      </mesh>

      {/* 적 — 종류별 풀컬러 도트 */}
      {ENEMIES.map((_, ty) => (
        <instancedMesh
          key={ty}
          ref={(el) => { if (el) enemyMeshes.current[ty] = el; }}
          args={[undefined, undefined, 260]}
          frustumCulled={false}
        >
          <planeGeometry args={[enemySprite(ty).aspect, 1]} />
          <meshBasicMaterial map={enemySprite(ty).tex} transparent alphaTest={0.5} toneMapped={false} />
        </instancedMesh>
      ))}

      {/* 적 피격 플래시 — 흰 실루엣 가산 오버레이(피격 적만 그려짐) */}
      {ENEMIES.map((_, ty) => (
        <instancedMesh
          key={ty}
          ref={(el) => { if (el) enemyFlash.current[ty] = el; }}
          args={[undefined, undefined, 64]}
          frustumCulled={false}
        >
          <planeGeometry args={[enemyMask(ty).aspect, 1]} />
          <meshBasicMaterial map={enemyMask(ty).tex} transparent depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} />
        </instancedMesh>
      ))}

      {/* 투사체 글로우(가산) — 전부 공유, 색은 instanceColor */}
      <instancedMesh ref={projGlow} args={[undefined, undefined, 400]} frustumCulled={false}>
        <planeGeometry args={[1, 1]} />
        {glowMat()}
      </instancedMesh>

      {/* 투사체 종류별 테마 도트 */}
      {Array.from({ length: projectileKinds }, (_, kd) => (
        <instancedMesh
          key={kd}
          ref={(el) => { if (el) projMeshes.current[kd] = el; }}
          args={[undefined, undefined, 400]}
          frustumCulled={false}
        >
          <planeGeometry args={[1, 1]} />
          <meshBasicMaterial map={projectileSprite(kd).tex} transparent alphaTest={0.4} toneMapped={false} />
        </instancedMesh>
      ))}

      {/* 젬 */}
      <instancedMesh ref={gemMesh} args={[undefined, undefined, 700]} frustumCulled={false}>
        <planeGeometry args={[1, 1]} />
        {glowMat()}
      </instancedMesh>

      {/* 파티클 */}
      <instancedMesh ref={partMesh} args={[undefined, undefined, 600]} frustumCulled={false}>
        <planeGeometry args={[1, 1]} />
        {glowMat()}
      </instancedMesh>
    </group>
  );
}
