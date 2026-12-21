// 무기 데이터(GDD §4) — 캐릭별 시그니처 무기. "콘텐츠 추가 = 데이터 한 줄".
// 엔진(simulation.ts)은 pattern과 수치만 읽어 동작한다. 투사체 생김새는 kind로 고른다.

/** 투사체 스프라이트 종류(textures.ts의 projectileSprite 순서와 일치). */
export const PROJ = {
  TOUPEE: 0,     // 가발
  KEYCAP: 1,     // 키보드 키
  SPEAR: 2,      // 등산스틱
  SLIPPER: 3,    // 슬리퍼
  AMERICANO: 4,  // 아이스아메리카노
  HIGHHEEL: 5,   // 하이힐(근접 스윙)
} as const;

/** 발사 거동. straight=직진, boomerang=나갔다 돌아옴, homing=적 추적, swing=근접 광역 휘두르기. */
export type Pattern = "straight" | "boomerang" | "homing" | "swing";

/** 무기 강화가 건드리는 필드(player가 구조적으로 만족). */
export interface WeaponUpgradable {
  damage: number; cooldown: number; projCount: number; pierce: number; projSpeed: number;
  weapon: { size: number; knockback: number; spread: number; swingArc: number; swingR: number; life: number };
}
export const WEAPON_MAX_LEVEL = 8;

export type WeaponDef = {
  id: string;
  name: string;
  flavor: string;
  upgradeDesc?: string;                                   // 레벨업 카드 설명
  levelUp?: (p: WeaponUpgradable, level: number) => void; // 캐릭별로 다르게 세짐
  kind: number;      // 투사체 스프라이트
  color: string;     // 글로우(가산) 색 — 투사체 뒤에서 빛남
  pattern: Pattern;
  damage: number;
  cooldown: number;  // 발사 간격(초)
  count: number;     // 동시 발사 수
  speed: number;     // units/s
  pierce: number;    // 관통 수
  lifetime: number;  // 수명(초) — 짧으면 근접
  size: number;      // 투사체 반경
  knockback: number;
  spread: number;    // 부채꼴 각(rad)
  spin: boolean;     // true=빙글빙글, false=진행방향을 바라봄
  homingTurn?: number; // 유도 선회속도(rad/s)
  returnAt?: number;   // 부메랑: 이 시간(초) 뒤 플레이어로 복귀
  swingR?: number;     // 근접 스윙: 플레이어로부터의 반경
  swingArc?: number;   // 근접 스윙: 휘두르는 각도(rad)
};

export const WEAPONS: Record<string, WeaponDef> = {
  // 김가발 — 가발 부메랑: 가발 2개를 양쪽으로 던져 빙글빙글 돌며 나갔다 돌아온다. 무한 관통.
  toupee_boomerang: {
    id: "toupee_boomerang", name: "가발 부메랑", flavor: "목줄째도 아니고 가발째, 두 개나 던진다",
    kind: PROJ.TOUPEE, color: "#efe6cf", pattern: "boomerang",
    damage: 10, cooldown: 1.1, count: 2, speed: 14, pierce: 99, lifetime: 2.6,
    size: 0.34, knockback: 1.8, spread: 0.4, spin: true, returnAt: 0.6,
    upgradeDesc: "데미지↑ · 가발 개수↑ · 더 큼",
    levelUp: (p, lv) => { p.damage = Math.round(p.damage * 1.16); if (lv % 2 === 0) p.projCount += 1; p.weapon.size += 0.045; p.weapon.knockback += 0.3; },
  },
  // 박딸깍 — 키보드 기관총: 키캡을 초고속 연사. 한 발은 약하지만 손이 안 쉰다.
  keyboard_gun: {
    id: "keyboard_gun", name: "키보드 기관총", flavor: "출근도 딸깍, 처치도 딸깍딸깍딸깍",
    kind: PROJ.KEYCAP, color: "#cfe0ff", pattern: "straight",
    damage: 5, cooldown: 0.13, count: 1, speed: 19, pierce: 1, lifetime: 0.95,
    size: 0.26, knockback: 1.1, spread: 0.16, spin: true,
  },
  // 봉우리 — 등산스틱 창: 길고 뾰족한 창으로 한 줄을 꿰뚫는다. 사거리 짧은 대신 강타·넉백.
  hiking_spear: {
    id: "hiking_spear", name: "등산스틱 투척", flavor: "회사는 베이스캠프 — 등산스틱을 빙글빙글 집어던진다",
    kind: PROJ.SPEAR, color: "#d8f0ff", pattern: "straight",
    damage: 24, cooldown: 0.75, count: 1, speed: 17, pierce: 5, lifetime: 1.0,
    size: 0.46, knockback: 3.6, spread: 0, spin: true,
    upgradeDesc: "데미지↑ · 관통↑ · 더 큰 스틱",
    levelUp: (p, lv) => { p.damage = Math.round(p.damage * 1.18); p.pierce += 1; p.weapon.size += 0.05; if (lv % 3 === 0) p.projCount += 1; },
  },
  // 나태한 — 슬리퍼 투척: 부채꼴로 4짝을 와락. 느리지만 넓게 쓸어담는 산탄.
  slipper_toss: {
    id: "slipper_toss", name: "슬리퍼 투척", flavor: "이불 밖은 위험하지만 슬리퍼는 네 짝이나 날아간다",
    kind: PROJ.SLIPPER, color: "#ffb0d0", pattern: "straight",
    damage: 9, cooldown: 0.9, count: 4, speed: 11, pierce: 2, lifetime: 1.7,
    size: 0.32, knockback: 2.8, spread: 0.62, spin: true,
  },
  // 힐러리 — 하이힐 휘두르기(근접 스윙): 하이힐로 주변을 광역으로 후려친다. 고크리.
  highheel_swing: {
    id: "highheel_swing", name: "하이힐 휘두르기", flavor: "쓰러져도 커피는 못 쏟아 — 대신 하이힐로 후린다",
    kind: PROJ.HIGHHEEL, color: "#ff9ec4", pattern: "swing",
    damage: 17, cooldown: 0.5, count: 1, speed: 0, pierce: 30, lifetime: 0.18,
    size: 0.85, knockback: 3.4, spread: 0, spin: false, swingR: 1.2, swingArc: Math.PI * 1.0,
    upgradeDesc: "데미지↑ · 휘두르는 범위↑",
    levelUp: (p, lv) => { p.damage = Math.round(p.damage * 1.16); p.weapon.swingArc = Math.min(Math.PI * 2, p.weapon.swingArc + 0.22); p.weapon.swingR += 0.07; p.weapon.size += 0.04; if (lv % 4 === 0) p.projCount += 1; },
  },
  // 힐러리 진화형(추후): 아이스아메리카노 유도탄.
  americano_homing: {
    id: "americano_homing", name: "아이스아메리카노", flavor: "쓰러져도 커피는 못 쏟아, 대신 던진다",
    kind: PROJ.AMERICANO, color: "#a8e4ff", pattern: "homing",
    damage: 15, cooldown: 0.6, count: 1, speed: 14, pierce: 3, lifetime: 2.4,
    size: 0.32, knockback: 1.5, spread: 0, spin: true, homingTurn: 7.5,
  },
};
