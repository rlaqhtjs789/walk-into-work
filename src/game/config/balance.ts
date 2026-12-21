// 게임의 모든 밸런스 수치. "콘텐츠 추가 = 데이터 한 줄"(GDD §13)의 실천.
// 엔진(simulation.ts)은 이 숫자들을 읽어 돌 뿐, 여기 값만 바꾸면 게임필이 바뀐다.

/** 플레이어 기본 스탯 — 김가발 기준(슬라이스는 1캐릭). */
export const PLAYER = {
  maxHp: 100,
  moveSpeed: 5.0, // units/s (GDD §2 확정값)
  radius: 0.4,
  pickupRadius: 2.2, // 자석 반경 — 이 안에 든 젬은 빨려온다
  invuln: 0.7, // 피격 후 무적 시간(초). 떼거리에 즉사하지 않게 하는 생명줄
  accel: 60, // 이동 가속(units/s²). 크게 둬서 "누르면 즉시 최고속"(GDD §2 스냅키)
} as const;

/** 시작 무기 = 텀블러 발사기(커피). GDD §4 예시 구체값 그대로. */
export const WEAPON = {
  name: "텀블러 발사기",
  damage: 10,
  cooldown: 0.9, // 발사 간격(초)
  projCount: 1, // 동시 발사 수
  projSpeed: 12, // units/s
  pierce: 1, // 관통 수(이 수만큼 적을 뚫고 지나감)
  projLife: 1.3, // 투사체 수명(초)
  projRadius: 0.28,
  knockback: 2.4,
  spread: 0.18, // projCount>1일 때 부채꼴 각도(rad)
  critChance: 0.15, // 크리 확률 — 숫자 팝업의 노랑 1.6배(GDD §3)
  critMult: 1.6,
} as const;

export type EnemyType = {
  id: string;
  name: string; // 출근 빌런명
  hp: number;
  speed: number; // units/s
  radius: number;
  contact: number; // 접촉 피해
  xp: number;
  color: string;
  weight: number; // 스폰 가중치
  unlockAt: number; // 이 시간(초) 이후부터 등장
};

/**
 * 적 로스터 — 전부 "출근 빌런"(GDD §7). color는 처치 파편 색으로 쓴다(스프라이트는 풀컬러).
 * 순서 = textures.ts ENEMY_GRIDS 순서. 느릴수록 많이·빠를수록 적게(스폰 가중치).
 */
export const ENEMIES: EnemyType[] = [
  { id: "zombie",   name: "좀비 직장인",   hp: 20, speed: 1.6, radius: 0.5,  contact: 7,  xp: 1, color: "#8a94a6", weight: 100, unlockAt: 0 },
  { id: "kickrani", name: "킥라니",        hp: 14, speed: 3.9, radius: 0.44, contact: 9,  xp: 1, color: "#e0863c", weight: 42,  unlockAt: 16 },
  { id: "pigeon",   name: "출근길 비둘기", hp: 8,  speed: 3.3, radius: 0.36, contact: 6,  xp: 1, color: "#9aa0a8", weight: 34,  unlockAt: 28 },
  { id: "smoker",   name: "흡연 아저씨",   hp: 34, speed: 1.4, radius: 0.52, contact: 10, xp: 2, color: "#8a9a6a", weight: 24,  unlockAt: 45 },
  { id: "flyer",    name: "전단지 아저씨", hp: 48, speed: 1.3, radius: 0.6,  contact: 11, xp: 3, color: "#6f8360", weight: 20,  unlockAt: 62 },
  { id: "suitcase", name: "캐리어 질주족", hp: 70, speed: 2.9, radius: 0.58, contact: 14, xp: 4, color: "#c05048", weight: 14,  unlockAt: 85 },
];

/** 스폰 디렉터(GDD §8) — 시간이 갈수록 더 자주, 더 많이, 더 독하게. */
export const SPAWN = {
  ring: 24, // 플레이어로부터 이 거리(화면 밖)에서 적이 생긴다 — 줌아웃만큼 넓혔다
  intervalStart: 0.6, // 시작 스폰 간격(초)
  intervalEnd: 0.12, // 후반 스폰 간격(초)
  rampTime: 160, // 이 시간(초)에 걸쳐 intervalStart→intervalEnd로 조여든다
  burstStart: 2, // 한 번에 생기는 수(초반) — 넓은 화면을 채운다
  burstEnd: 4, // 한 번에 생기는 수(후반)
  maxAlive: 240, // 동시 생존 상한 — 60fps 지키는 안전핀(GDD 성능목표)
} as const;

/** 레벨업 곡선(GDD §5): 완만하게 시작해 가파르게. */
export function xpToNext(level: number): number {
  return Math.round(5 + level * 10 * Math.pow(1.15, level));
}
