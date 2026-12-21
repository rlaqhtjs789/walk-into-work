import { create } from "zustand";

// 게임 상태의 '다리'. 시뮬레이션(simulation.ts)은 React 밖에서 60fps로 돌지만,
// HUD·모달은 React다. 그 둘을 잇는 게 이 스토어다. zustand는 "고른 값이 실제로
// 바뀔 때만" 리렌더하므로, 매 프레임 써도 HUD는 멀쩡하다.

export type Phase = "CHAR_SELECT" | "PLAYING" | "LEVELUP" | "DEAD" | "CLEAR" | "WIN" | "META_SHOP";

/** 레벨업 3택 카드(표시용). 실제 효과는 id로 시뮬이 적용. */
export type OfferedUpgrade = { id: string; name: string; desc: string; icon: string };

type GameState = {
  phase: Phase;
  selectedChar: string | null; // 고른 캐릭터 id (GameWorld가 스프라이트 고를 때 읽음)
  hp: number;
  maxHp: number;
  level: number;
  xp: number;
  xpToNext: number;
  kills: number;
  timeSec: number;

  offered: OfferedUpgrade[];
  pendingPick: string | null;
  pendingStart: string | null; // 캐릭 선택 → 시뮬이 다음 프레임에 start() 한다
  deathCaption: string;

  // 일차(캠페인)
  day: number;
  dayStage: string;
  dayDuration: number;
  dayDistanceM: number;

  // 보스(출근 완료전)
  bossActive: boolean;
  bossName: string;
  bossHp: number;
  bossMaxHp: number;

  // 메타(월급)
  lastSalary: number;  // 이번 판에 번 월급
  totalSalary: number; // 현재 지갑

  /** 캐릭터 선택 — 시뮬이 집어 start. */
  pickCharacter: (id: string) => void;
  /** 상점 열기(결과 화면에서). */
  openShop: () => void;
  /** 레벨업 3택에서 하나 고름. */
  choose: (id: string) => void;
  /** 사망 후 캐릭터 선택으로. */
  reset: () => void;
};

const INITIAL = {
  phase: "CHAR_SELECT" as Phase,
  selectedChar: null as string | null,
  hp: 100, maxHp: 100, level: 1, xp: 0, xpToNext: 20, kills: 0, timeSec: 0,
  offered: [] as OfferedUpgrade[],
  pendingPick: null as string | null,
  pendingStart: null as string | null,
  deathCaption: "",
  day: 1,
  dayStage: "",
  dayDuration: 120,
  dayDistanceM: 1000,
  bossActive: false,
  bossName: "",
  bossHp: 0,
  bossMaxHp: 0,
  lastSalary: 0,
  totalSalary: 0,
};

export const useGameStore = create<GameState>((set) => ({
  ...INITIAL,
  pickCharacter: (id) => set({ pendingStart: id }),
  openShop: () => set({ phase: "META_SHOP" }),
  choose: (id) => set({ pendingPick: id }),
  reset: () => set({ ...INITIAL }),
}));
