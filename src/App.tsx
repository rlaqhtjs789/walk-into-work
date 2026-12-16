import { OrbitControls, Text } from "@react-three/drei";
import { Canvas } from "@react-three/fiber";
import { CuboidCollider, Physics, RigidBody } from "@react-three/rapier";

// 출근 거리. 시작점이 z=0, 회사가 z=-100.
// (카메라가 바라보는 -z 방향이 "앞" — 앞으로 걷는다 = z가 줄어든다)
const TRACK_LENGTH = 100;

/** 잔디 — 세상의 바닥. 도로보다 살짝 아래 깔아 겹침(z-fighting)을 피한다 */
function Ground() {
  return (
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.02, -TRACK_LENGTH / 2]}>
      <planeGeometry args={[300, 300]} />
      <meshStandardMaterial color="#7d8f6d" />
    </mesh>
  );
}

/** 아스팔트 도로 + 중앙 점선 */
function Road() {
  // 점선 = 4m 간격으로 흰 막대 반복. 3D에서도 반복은 그냥 배열 map (리액트와 동일)
  const dashCount = TRACK_LENGTH / 4;
  return (
    <group>
      {/* 도로 본체 — 트랙보다 넉넉하게 깔고 중심을 트랙 가운데로 */}
      <mesh
        rotation={[-Math.PI / 2, 0, 0]}
        position={[0, 0, -TRACK_LENGTH / 2 + 8]}
      >
        <planeGeometry args={[12, TRACK_LENGTH + 36]} />
        <meshStandardMaterial color="#3d3d44" />
      </mesh>
      {/* 중앙 점선 — 도로보다 0.01 위에 띄운다. 같은 높이에 두 면이 겹치면
          GPU가 뭘 앞에 그릴지 몰라 지글거린다(z-fighting). 3D의 고전 함정 */}
      {Array.from({ length: dashCount }, (_, i) => (
        <mesh
          key={i}
          rotation={[-Math.PI / 2, 0, 0]}
          position={[0, 0.01, -i * 4 - 2]}
        >
          <planeGeometry args={[0.25, 1.6]} />
          <meshStandardMaterial color="#e8e8e8" />
        </mesh>
      ))}
    </group>
  );
}

/** 10m마다 거리 표지판 — 기둥(원기둥) + 숫자(3D 텍스트) */
function DistanceMarkers() {
  const marks = Array.from({ length: TRACK_LENGTH / 10 }, (_, i) => (i + 1) * 10);
  return (
    <group>
      {marks.map((m) => (
        // group = 3D의 <div>. 묶어서 통째로 옮길 때 쓴다.
        // 이 group을 -m 지점에 두면 자식들은 그 안에서의 상대 좌표만 신경쓰면 된다
        <group key={m} position={[5, 0, -m]}>
          <mesh position={[0, 0.75, 0]}>
            <cylinderGeometry args={[0.05, 0.05, 1.5]} />
            <meshStandardMaterial color="#888888" />
          </mesh>
          <Text position={[0, 1.8, 0]} fontSize={0.6} color="#333333">
            {m}
          </Text>
        </group>
      ))}
    </group>
  );
}

/** 회사 — 출근의 종착지. 안개 속에서 서서히 모습을 드러낸다 */
function Company() {
  return (
    <group position={[0, 0, -TRACK_LENGTH - 10]}>
      {/* 본관. box의 position은 "중심점"이라 높이 20짜리를 y=10에 둬야 바닥에 선다 */}
      <mesh position={[0, 10, 0]}>
        <boxGeometry args={[16, 20, 10]} />
        <meshStandardMaterial color="#5c6b7a" />
      </mesh>
      {/* 정문 — 본관 앞면(z=5)보다 아주 살짝 앞(5.01)에 붙인다. 역시 z-fighting 회피 */}
      <mesh position={[0, 1.5, 5.01]}>
        <boxGeometry args={[3, 3, 0.1]} />
        <meshStandardMaterial color="#2b2f36" />
      </mesh>
      <Text position={[0, 21.5, 5]} fontSize={1.6} color="#ffffff">
        HELLGATE Inc.
      </Text>
    </group>
  );
}

export default function App() {
  return (
    <Canvas camera={{ position: [0, 2.5, 7], fov: 50 }}>
      <Physics>
        {/* 아침 하늘 + 하늘과 같은 색의 안개.
          fog args = [색, 시작거리, 끝거리] — 15m부터 옅어지기 시작해 140m에서 완전히 하늘에 녹는다.
          멀리 있는 회사가 뿌옇게 보이는 순간 "거리감"이 공짜로 생긴다 */}
        <color attach="background" args={["#bfe3f2"]} />
        <fog attach="fog" args={["#bfe3f2", 15, 140]} />

        <ambientLight intensity={0.7} />
        <directionalLight position={[8, 15, 5]} intensity={1.4} />

        <Ground />
        <Road />
        <DistanceMarkers />
        <Company />

        {/* 물리 바닥 — 보이지 않는 단단한 판. 그림(Ground)과 별개의 존재다.
            CuboidCollider의 args는 "절반 크기(half-extents)" — [150,0.1,150] = 300x0.2x300 판.
            중심을 y=-0.1에 두면 판의 윗면이 정확히 y=0 = 도로 높이 */}
        <RigidBody type="fixed">
          <CuboidCollider args={[150, 0.1, 150]} position={[0, -0.1, -50]} />
        </RigidBody>

        {/* 김가발 대기 자리 — Stage 2에서 래그돌로 교체될 임시 박스 (키 1.8m).
            삐딱하게(rotation) 떨어뜨리면 모서리로 착지해 데굴 넘어진다 — 김가발의 운명 예고편 */}
        <RigidBody position={[0, 3, 0]} rotation={[0.3, 0, 0.2]}>
          <mesh>
            <boxGeometry args={[0.6, 1.8, 0.4]} />
            <meshStandardMaterial color="orange" />
          </mesh>
        </RigidBody>

        <OrbitControls />
      </Physics>
    </Canvas>
  );
}
