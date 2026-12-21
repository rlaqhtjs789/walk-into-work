// 출근 캠페인(GDD §8) — 일차별 무대·난이도·보스. 한 런에서 1일차→최종일차를 이어 달린다.
// 업그레이드는 이어지고, 일차 사이엔 체력 full 회복. 최종 보스까지 깨면 엔딩.

export type BossDef = {
  id: string;
  name: string;
  kind: number;      // textures.ts bossSprite 인덱스
  hp: number;
  speed: number;
  contact: number;
  radius: number;
  summonEvery: number; // 분신 소환 간격(초)
  summonCount: number;
};

export const BOSSES: Record<string, BossDef> = {
  alarm:  { id: "alarm",  name: "알람 3개째",     kind: 0, hp: 1400, speed: 2.3, contact: 22, radius: 1.7, summonEvery: 3.2, summonCount: 3 },
  bus:    { id: "bus",    name: "만원 버스",       kind: 1, hp: 2600, speed: 1.6, contact: 28, radius: 2.3, summonEvery: 2.6, summonCount: 4 },
  monday: { id: "monday", name: "월요일 (그 자체)", kind: 2, hp: 4200, speed: 2.0, contact: 34, radius: 2.1, summonEvery: 2.1, summonCount: 5 },
};

export type DayDef = {
  stage: string;
  duration: number;   // 이 시간(초) 버티면 보스 등장
  distanceM: number;  // HUD "회사까지" 연출용 총 거리
  densityMul: number; // 스폰 밀도 배율(일차마다 ↑)
  boss: string;       // BOSSES key
};

export const DAYS: DayDef[] = [
  { stage: "1일차 · 우리집 앞 골목길", duration: 110, distanceM: 1000, densityMul: 1.0, boss: "alarm" },
  { stage: "2일차 · 버스정류장 대로",  duration: 115, distanceM: 1600, densityMul: 1.35, boss: "bus" },
  { stage: "최종일차 · 회사 앞 오르막", duration: 120, distanceM: 2400, densityMul: 1.7, boss: "monday" },
];
