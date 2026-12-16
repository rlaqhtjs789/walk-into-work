import { OrbitControls } from "@react-three/drei";
import { Canvas } from "@react-three/fiber";

export default function App() {
  return (
    // 극장 개관. camera: [x,y,z]=[3,3,5] 지점에서 원점을 바라봄
    <Canvas camera={{ position: [3, 3, 5], fov: 50 }}>
      {/* 배경색 — 아직 하늘은 아니고 어두운 회색 */}
      <color attach="background" args={["#1a1a2e"]} />

      {/* 조명 2개: ambient=공간 전체를 은은하게, directional=태양처럼 한 방향 */}
      <ambientLight intensity={0.5} />
      <directionalLight position={[5, 10, 3]} intensity={1.5} />

      {/* 첫 배우: 주황색 박스. mesh = geometry(형태) + material(재질) */}
      <mesh position={[0, 1, 0]}>
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial color="orange" />
      </mesh>

      {/* 바닥: 평면을 눕혀서(-90도 회전) 깔아둠. rotation은 라디안 단위 */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.5, 0]}>
        <planeGeometry args={[10, 10]} />
        <meshStandardMaterial color="#444466" />
      </mesh>

      {/* 마우스로 카메라를 돌릴 수 있게 — 개발 중 필수 치트키 */}
      <OrbitControls />
    </Canvas>
  );
}
