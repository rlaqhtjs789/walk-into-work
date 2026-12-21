import { Game } from "./game/Game";

// App은 게임을 화면에 거는 액자일 뿐. 로직은 전부 src/game/ 안에 산다.
export default function App() {
  return <Game />;
}
