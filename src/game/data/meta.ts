// 메타 프로그레션(GDD §10) — 출근과 출근 사이. 월급(메타재화)으로 영구 강화.
// localStorage에 저장 → 죽어도 다음 나는 조금 더 강하다.

const KEY = "walk_into_work_meta_v1";

export type MetaUpgrade = {
  id: string;
  name: string;
  icon: string;      // UI_ICONS id
  desc: (lv: number) => string;
  max: number;
  cost: (lv: number) => number;
};

/** 영구 강화 목록. lv는 현재 보유 레벨. */
export const META_UPGRADES: MetaUpgrade[] = [
  { id: "hp",     name: "아침밥 챙겨먹기", icon: "corpcard", max: 5, desc: (lv) => `시작 체력 +${lv * 15}`,       cost: (lv) => 50 + lv * 45 },
  { id: "dmg",    name: "캔커피 한 박스",   icon: "overtime", max: 5, desc: (lv) => `공격력 +${lv * 8}%`,          cost: (lv) => 60 + lv * 55 },
  { id: "spd",    name: "새 운동화",       icon: "alarm",    max: 4, desc: (lv) => `이동 속도 +${lv * 4}%`,        cost: (lv) => 50 + lv * 40 },
  { id: "magnet", name: "퇴근 본능 훈련",   icon: "magnet",   max: 4, desc: (lv) => `자석 범위 +${lv * 10}%`,       cost: (lv) => 40 + lv * 40 },
];

export type MetaState = { salary: number; lv: Record<string, number> };

export function loadMeta(): MetaState {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) { const m = JSON.parse(raw); return { salary: m.salary ?? 0, lv: m.lv ?? {} }; }
  } catch { /* 무시 */ }
  return { salary: 0, lv: {} };
}

function save(m: MetaState) {
  try { localStorage.setItem(KEY, JSON.stringify(m)); } catch { /* 무시 */ }
}

/** 현재 레벨들로 계산한 종합 보너스 — makePlayer가 적용. */
export function metaBonuses() {
  const { lv } = loadMeta();
  return {
    hpAdd: (lv.hp ?? 0) * 15,
    dmgMul: 1 + (lv.dmg ?? 0) * 0.08,
    spdMul: 1 + (lv.spd ?? 0) * 0.04,
    pickupMul: 1 + (lv.magnet ?? 0) * 0.10,
  };
}

/** 한 판 끝 → 월급 적립. 적립 후 총액 반환. */
export function addSalary(amount: number): number {
  const m = loadMeta();
  m.salary += Math.max(0, Math.round(amount));
  save(m);
  return m.salary;
}

/** 강화 구매. 성공 여부 반환. */
export function buyUpgrade(id: string): boolean {
  const def = META_UPGRADES.find((u) => u.id === id);
  if (!def) return false;
  const m = loadMeta();
  const lv = m.lv[id] ?? 0;
  if (lv >= def.max) return false;
  const c = def.cost(lv);
  if (m.salary < c) return false;
  m.salary -= c;
  m.lv[id] = lv + 1;
  save(m);
  return true;
}
