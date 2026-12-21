import { useEffect, useRef } from "react";

export type InputState = { up: boolean; down: boolean; left: boolean; right: boolean };

// 방향키(+WASD)를 ref에 직접 담는다. state가 아니라 ref인 이유:
// 입력은 매 프레임 시뮬이 읽을 뿐 화면을 리렌더할 필요가 없다. state로 하면 키 누를 때마다
// React가 리렌더 → 낭비 + 지연. 게임 입력은 ref가 정석.
export function useKeyboard() {
  const input = useRef<InputState>({ up: false, down: false, left: false, right: false });

  useEffect(() => {
    const set = (code: string, on: boolean): boolean => {
      switch (code) {
        case "ArrowUp": case "KeyW": input.current.up = on; return true;
        case "ArrowDown": case "KeyS": input.current.down = on; return true;
        case "ArrowLeft": case "KeyA": input.current.left = on; return true;
        case "ArrowRight": case "KeyD": input.current.right = on; return true;
        default: return false;
      }
    };
    const down = (e: KeyboardEvent) => {
      if (set(e.code, true)) e.preventDefault(); // 방향키의 페이지 스크롤 막기
    };
    const up = (e: KeyboardEvent) => set(e.code, false);
    // 창을 벗어나면 키가 눌린 채로 '붙는' 사고 방지
    const blur = () => (input.current = { up: false, down: false, left: false, right: false });

    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    window.addEventListener("blur", blur);
    return () => {
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
      window.removeEventListener("blur", blur);
    };
  }, []);

  return input;
}
