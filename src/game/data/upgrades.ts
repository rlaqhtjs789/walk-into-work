// 레벨업 3택 후보(GDD §5·§6). 출근 테마 패시브로 "눈에 보이는 성장".
// apply가 건드리는 필드만 선언한 구조적 인터페이스를 쓴다 → simulation과 서로 import 안 해 순환참조 없음.

export interface Upgradable {
  damage: number;
  cooldown: number;
  moveSpeed: number;
  projCount: number;
  pierce: number;
  projSpeed: number;
  maxHp: number;
  hp: number;
  pickupRadius: number;
  xpMult: number;
}

export type UpgradeDef = {
  id: string;
  name: string;
  desc: string;
  icon: string; // 이모지 한 글자(슬라이스용 아이콘)
  max?: number; // 획득 상한(없으면 무제한)
  apply: (p: Upgradable) => void;
};

export const UPGRADE_POOL: UpgradeDef[] = [
  { id: "caffeine", name: "카페인", desc: "공격 속도 +15%", icon: "☕",
    apply: (p) => { p.cooldown *= 0.85; } },
  { id: "overtime", name: "야근수당", desc: "공격력 +25%", icon: "💸",
    apply: (p) => { p.damage = Math.round(p.damage * 1.25); } },
  { id: "alarm", name: "지각방지 알람", desc: "이동 속도 +12%", icon: "⏰",
    apply: (p) => { p.moveSpeed *= 1.12; } },
  { id: "macro", name: "단축키 매크로", desc: "투사체 +1", icon: "⌨️", max: 5,
    apply: (p) => { p.projCount += 1; } },
  { id: "transfer", name: "환승 연계", desc: "관통 +1", icon: "🚇", max: 4,
    apply: (p) => { p.pierce += 1; } },
  { id: "corpcard", name: "법인카드", desc: "최대 체력 +20, 즉시 회복", icon: "🪪",
    apply: (p) => { p.maxHp += 20; p.hp = Math.min(p.maxHp, p.hp + 30); } },
  { id: "payslip", name: "월급명세서", desc: "EXP 획득 +20%", icon: "📄",
    apply: (p) => { p.xpMult *= 1.2; } },
  { id: "magnet", name: "퇴근 본능", desc: "자석 범위 +30%", icon: "🧲",
    apply: (p) => { p.pickupRadius *= 1.3; } },
  { id: "espresso", name: "에스프레소 샷", desc: "투사체 속도 +25%", icon: "⚡",
    apply: (p) => { p.projSpeed *= 1.25; } },
];
