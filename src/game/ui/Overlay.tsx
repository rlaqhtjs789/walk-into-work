import { useEffect, useRef, useState } from "react";
import { CHARACTERS } from "../data/characters";
import { WEAPONS } from "../data/weapons";
import { META_UPGRADES, buyUpgrade, loadMeta } from "../data/meta";
import { playerSprite, projectileSprite, uiIconUrl } from "../render/textures";
import { worldToScreen } from "../render/view";
import type { Simulation } from "../sim/simulation";
import { useGameStore } from "../state/store";
import "./overlay.css";

// ─────────────────────────────────────────────────────────────────────────
//  Overlay — 캔버스 위 픽셀 DOM HUD/모달(GDD §11·§12).
//  zustand는 '고른 값이 바뀔 때만' 리렌더하므로 매 프레임 써도 HUD만 조용히 갱신.
// ─────────────────────────────────────────────────────────────────────────

function mmss(sec: number) {
  const m = Math.floor(sec / 60), s = sec % 60;
  return `${m}:${s.toString().padStart(2, "0")}`;
}

/** 최상단 풀폭 경험치 바(뱀서식). */
function XpTop() {
  const xp = useGameStore((s) => s.xp);
  const xpToNext = useGameStore((s) => s.xpToNext);
  return (
    <div className="xp-top">
      <div className="xp-top-fill" style={{ width: `${(xp / xpToNext) * 100}%` }} />
    </div>
  );
}

/** 출근 진행도 — 거리는 '연출'이라 시간에 반비례해 줄어든다. */
function Progress() {
  const timeSec = useGameStore((s) => s.timeSec);
  const stage = useGameStore((s) => s.dayStage);
  const duration = useGameStore((s) => s.dayDuration);
  const distanceM = useGameStore((s) => s.dayDistanceM);
  const p = Math.min(1, timeSec / duration);
  const remainM = Math.max(0, Math.round(distanceM * (1 - p)));
  return (
    <div className="progress">
      <div className="progress-row">
        <span className="stage">{stage}</span>
        <span className="dist">회사까지 <b>{remainM}</b> m</span>
      </div>
      <div className="pbar"><div className="pbar-fill" style={{ width: `${p * 100}%` }} /></div>
    </div>
  );
}

function TopRight() {
  const timeSec = useGameStore((s) => s.timeSec);
  const kills = useGameStore((s) => s.kills);
  return (
    <div className="topright">
      <div className="clock big">{mmss(timeSec)}</div>
      <div className="kills">처치 {kills}</div>
    </div>
  );
}

function BottomLeft() {
  const hp = useGameStore((s) => s.hp);
  const maxHp = useGameStore((s) => s.maxHp);
  const level = useGameStore((s) => s.level);
  return (
    <div className="botleft">
      <span className="lv">Lv {level}</span>
      <div className="hpbar">
        <div className="hpbar-fill" style={{ width: `${(hp / maxHp) * 100}%` }} />
        <div className="hpbar-text">{hp} / {maxHp}</div>
      </div>
    </div>
  );
}

/** 보스 체력 바 — 보스 등장 시 상단에. */
function BossBar() {
  const active = useGameStore((s) => s.bossActive);
  const name = useGameStore((s) => s.bossName);
  const hp = useGameStore((s) => s.bossHp);
  const max = useGameStore((s) => s.bossMaxHp);
  if (!active || max <= 0) return null;
  return (
    <div className="bossbar">
      <div className="bname">☠ {name}</div>
      <div className="btrack"><div className="bfill" style={{ width: `${Math.max(0, (hp / max) * 100)}%` }} /></div>
    </div>
  );
}

/** 하루 출근 성공 → 다음 일차로. */
function Clear({ sim }: { sim: Simulation }) {
  const phase = useGameStore((s) => s.phase);
  const kills = useGameStore((s) => s.kills);
  const level = useGameStore((s) => s.level);
  const day = useGameStore((s) => s.day);
  if (phase !== "CLEAR") return null;
  return (
    <div className="clear">
      <div className="stamp">출근 성공!</div>
      <div className="caption">{day}일차 돌파. 체력 회복하고 다음 출근.</div>
      <div className="stat">Lv {level} · 처치 {kills}</div>
      <button className="retry" onClick={() => sim.nextDay()}>다음 출근 ▶</button>
    </div>
  );
}

/** 캠페인 완주 — 엔딩. */
function Win({ sim }: { sim: Simulation }) {
  const phase = useGameStore((s) => s.phase);
  const kills = useGameStore((s) => s.kills);
  const level = useGameStore((s) => s.level);
  const lastSalary = useGameStore((s) => s.lastSalary);
  const openShop = useGameStore((s) => s.openShop);
  if (phase !== "WIN") return null;
  return (
    <div className="clear">
      <div className="stamp">🏢 완주!</div>
      <div className="caption">드디어, 정시 출근.<br />월요일마저 뚫었다. 당신은 진정한 직장인.</div>
      <div className="stat">최종 Lv {level} · 총 처치 {kills} · 월급 +{lastSalary}</div>
      <div className="btn-row">
        <button className="retry alt" onClick={openShop}>월급 상점 ▶</button>
        <button className="retry" onClick={() => sim.reset()}>처음부터</button>
      </div>
    </div>
  );
}

/** 카드 아이콘 — "proj:N"/"icon:id"는 도트 이미지로, 그 외는 이모지 폴백. */
function CardIcon({ icon }: { icon: string }) {
  if (icon.startsWith("proj:")) {
    return <img className="card-icon-img" src={projectileSprite(Number(icon.slice(5))).url} alt="" />;
  }
  if (icon.startsWith("icon:")) {
    return <img className="card-icon-img" src={uiIconUrl(icon.slice(5))} alt="" />;
  }
  return <div className="icon">{icon}</div>;
}

/** 레벨업 3택 — 클릭 또는 숫자키 1/2/3. */
function LevelUp() {
  const phase = useGameStore((s) => s.phase);
  const offered = useGameStore((s) => s.offered);
  const choose = useGameStore((s) => s.choose);

  useEffect(() => {
    if (phase !== "LEVELUP") return;
    const onKey = (e: KeyboardEvent) => {
      const i = ["Digit1", "Digit2", "Digit3"].indexOf(e.code);
      if (i >= 0 && offered[i]) { e.preventDefault(); choose(offered[i].id); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [phase, offered, choose]);

  if (phase !== "LEVELUP") return null;
  return (
    <div className="levelup">
      <h2>LEVEL UP!</h2>
      <div className="sub">강화를 하나 고르세요 · 클릭 또는 1 / 2 / 3</div>
      <div className="cards">
        {offered.map((u, i) => (
          <div key={u.id} className="card" onClick={() => choose(u.id)}>
            <CardIcon icon={u.icon} />
            <div className="name">{u.name}</div>
            <div className="desc">{u.desc}</div>
            <div className="key">[ {i + 1} ]</div>
          </div>
        ))}
      </div>
    </div>
  );
}

/** 데미지 넘버 — 월드 좌표를 스크린에 투영해 DOM 스팬으로 띄운다(sim 풀과 1:1).
 *  rAF로 직접 DOM만 갱신(리액트 state 안 거침) → 매 프레임 48개 써도 가볍다. */
function DamageNumbers({ sim }: { sim: Simulation }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const container = ref.current!;
    const items = sim.dmgNumbers.items;
    const spans = items.map(() => {
      const s = document.createElement("span");
      s.className = "dmgnum";
      s.style.display = "none";
      container.appendChild(s);
      return s;
    });
    let raf = 0;
    const tick = () => {
      for (let i = 0; i < items.length; i++) {
        const d = items[i], s = spans[i];
        if (!d.active) { if (s.style.display !== "none") s.style.display = "none"; continue; }
        const [x, y] = worldToScreen(d.x, d.y);
        s.style.display = "block";
        s.textContent = String(d.value);
        s.style.transform = `translate(calc(${x.toFixed(1)}px - 50%), calc(${y.toFixed(1)}px - 50%))`;
        s.style.opacity = String(Math.min(1, d.life / d.maxLife));
        s.style.color = d.crit ? "#ffd23f" : "#ffffff";
        s.style.fontSize = d.crit ? "24px" : "15px";
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => { cancelAnimationFrame(raf); spans.forEach((s) => s.remove()); };
  }, [sim]);
  return <div ref={ref} className="dmglayer" />;
}

/** 캐릭터 선택 — 5인방 각자 시그니처 무기·특성. 클릭 또는 1~5. */
function CharSelect() {
  const phase = useGameStore((s) => s.phase);
  const pick = useGameStore((s) => s.pickCharacter);

  useEffect(() => {
    if (phase !== "CHAR_SELECT") return;
    const onKey = (e: KeyboardEvent) => {
      const i = ["Digit1", "Digit2", "Digit3", "Digit4", "Digit5"].indexOf(e.code);
      if (i >= 0 && CHARACTERS[i]) { e.preventDefault(); pick(CHARACTERS[i].id); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [phase, pick]);

  if (phase !== "CHAR_SELECT") return null;
  return (
    <div className="charselect">
      <div className="brand">
        <div className="title">출근 서바이버</div>
        <div className="subtitle">캐릭터 선택 · 클릭 또는 1 ~ {CHARACTERS.length}</div>
      </div>
      <div className="croster">
        {CHARACTERS.map((c, i) => {
          const w = WEAPONS[c.weaponId];
          return (
            <div key={c.id} className="cchar" onClick={() => pick(c.id)}>
              <div className="cnum">{i + 1}</div>
              <img className="portrait" src={playerSprite(c.id).url} alt={c.name} />
              <div className="cname">{c.name}</div>
              <div className="cone">“{c.oneLiner}”</div>
              <div className="cweapon">
                <img className="wicon" src={projectileSprite(w.kind).url} alt="" />
                <span>{w.name}</span>
              </div>
              <div className="ctrait">{c.trait}</div>
              <div className="cstats">
                <span className="hp">HP {c.maxHp}</span>
                <span className="spd">이속 {c.moveSpeed.toFixed(1)}</span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/** 사망 화면 — 다큐 자막 + 월급 + 상점/다시출근. */
function Death({ sim }: { sim: Simulation }) {
  const phase = useGameStore((s) => s.phase);
  const caption = useGameStore((s) => s.deathCaption);
  const kills = useGameStore((s) => s.kills);
  const day = useGameStore((s) => s.day);
  const lastSalary = useGameStore((s) => s.lastSalary);
  const openShop = useGameStore((s) => s.openShop);
  if (phase !== "DEAD") return null;
  return (
    <div className="death">
      <div className="stamp">금일 연차 처리</div>
      <div className="caption">{caption}</div>
      <div className="stat">{day}일차 · 처치 {kills} · 월급 +{lastSalary}</div>
      <div className="btn-row">
        <button className="retry alt" onClick={openShop}>월급 상점 ▶</button>
        <button className="retry" onClick={() => sim.reset()}>다시 출근</button>
      </div>
    </div>
  );
}

/** 월급 영구강화 상점. */
function MetaShop({ sim }: { sim: Simulation }) {
  const phase = useGameStore((s) => s.phase);
  const [, force] = useState(0);
  if (phase !== "META_SHOP") return null;
  const meta = loadMeta();
  return (
    <div className="shop">
      <div className="shop-title">월급 상점</div>
      <div className="shop-wallet">보유 월급 <b>₩{meta.salary}</b></div>
      <div className="shop-list">
        {META_UPGRADES.map((u) => {
          const lv = meta.lv[u.id] ?? 0;
          const maxed = lv >= u.max;
          const cost = u.cost(lv);
          const afford = meta.salary >= cost;
          return (
            <div key={u.id} className={"shop-item" + (maxed ? " maxed" : "")}>
              <img className="shop-icon" src={uiIconUrl(u.icon)} alt="" />
              <div className="shop-info">
                <div className="shop-name">{u.name} <span className="lvtag">Lv {lv}/{u.max}</span></div>
                <div className="shop-desc">{u.desc(Math.min(u.max, lv + 1))}</div>
              </div>
              <button className="shop-buy" disabled={maxed || !afford}
                onClick={() => { if (buyUpgrade(u.id)) force((t) => t + 1); }}>
                {maxed ? "MAX" : `₩${cost}`}
              </button>
            </div>
          );
        })}
      </div>
      <button className="retry" onClick={() => sim.reset()}>출근하러 가기 ▶</button>
    </div>
  );
}

/** 전투 중에만 뜨는 HUD(캐릭터 선택 화면에선 숨김). */
function Hud() {
  const phase = useGameStore((s) => s.phase);
  if (phase === "CHAR_SELECT") return null;
  return (
    <>
      <XpTop />
      <Progress />
      <TopRight />
      <BottomLeft />
    </>
  );
}

export function Overlay({ sim }: { sim: Simulation }) {
  return (
    <div className="overlay">
      <DamageNumbers sim={sim} />
      <Hud />
      <BossBar />
      <CharSelect />
      <LevelUp />
      <Death sim={sim} />
      <Clear sim={sim} />
      <Win sim={sim} />
      <MetaShop sim={sim} />
    </div>
  );
}
