// 캐릭터 로스터(GDD §9) — 이름개그 5인방. 각자 시그니처 무기 + 고유 스탯·특성.
// 스프라이트 색은 textures.ts의 CHAR_PALETTES[id]와 짝. 무기는 weapons.ts의 id.

export type CharacterDef = {
  id: string;
  name: string;
  oneLiner: string;
  weaponId: string;
  // 기본 스탯
  maxHp: number;
  moveSpeed: number;
  pickupRadius: number;
  // 고유 특성(스킬)
  trait: string;
  shield?: boolean;       // 김가발: 위기 시 1회 피해 막음(쿨타임)
  critChance?: number;    // 힐러리: 고크리 (기본 0.15)
  dmgReduce?: number;     // 나태한: 접촉 피해 감소(0~1)
  deathCaption: string;   // 사망 시 다큐 자막
};

export const CHARACTERS: CharacterDef[] = [
  {
    id: "gabal", name: "김가발", oneLiner: "본인만 비밀인 그것",
    weaponId: "toupee_boomerang",
    maxHp: 110, moveSpeed: 4.8, pickupRadius: 2.3,
    trait: "위기 시 가발이 1회 피해를 막음 (쿨타임)", shield: true,
    deathCaption: "김가발 선수, 쓰러졌습니다! …가발은 무사합니다.",
  },
  {
    id: "bongwoori", name: "봉우리", oneLiner: "회사는 베이스캠프",
    weaponId: "hiking_spear",
    maxHp: 140, moveSpeed: 4.6, pickupRadius: 2.3,
    trait: "등산스틱 투척 · 체력 높음 · 관통",
    deathCaption: "봉우리, 정상은 멀고 숨은 턱까지 찼다.",
  },
  {
    id: "hillary", name: "힐러리", oneLiner: "쓰러져도 커피는 못 쏟아",
    weaponId: "highheel_swing",
    maxHp: 90, moveSpeed: 5.0, pickupRadius: 2.4,
    trait: "근접 광역 · 하이힐 휘두르기 · 고크리(고위험)", critChance: 0.35,
    deathCaption: "힐러리, 쓰러지면서도 아메리카노는 안 쏟음.",
  },
];

export function getCharacter(id: string): CharacterDef {
  return CHARACTERS.find((c) => c.id === id) ?? CHARACTERS[0];
}
