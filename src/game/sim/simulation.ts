import { ENEMIES, PLAYER, SPAWN, xpToNext } from "../config/balance";
import { BOSSES, DAYS, type BossDef } from "../data/campaign";
import { addSalary, metaBonuses } from "../data/meta";
import { sfx, startBgm, stopBgm } from "../audio/sound";
import { getCharacter } from "../data/characters";
import { WEAPONS, WEAPON_MAX_LEVEL } from "../data/weapons";
import { UPGRADE_POOL, type Upgradable } from "../data/upgrades";
import { useGameStore } from "../state/store";
import type { InputState } from "../input/useKeyboard";

// ─────────────────────────────────────────────────────────────────────────
//  시뮬레이션 — 게임의 심장부. React·Three를 모른다. 순수 데이터와 숫자만 돈다.
//  매 프레임 step(dt, input) 한 방으로 세계 전체를 한 틱 전진시킨다.
//
//  성능 규칙(GDD §13): 핫 루프에서 객체를 새로 만들지 않는다. 전부 풀.
// ─────────────────────────────────────────────────────────────────────────

const FLASH = 0.06;
const KB_DRAG = 11;
const TRAUMA_DECAY = 1.6;
const MAG_ACCEL = 30;
const CRIT_MULT = 1.6;
const SHIELD_CD = 8; // 가발 방어 재충전(초)

type Rgb = { r: number; g: number; b: number };

type Enemy = {
  active: boolean; x: number; y: number;
  kbx: number; kby: number;
  hp: number; maxHp: number;
  speed: number; radius: number; contact: number; xp: number;
  type: number; flash: number;
};
type Pattern = "straight" | "boomerang" | "homing" | "swing";
type Projectile = {
  active: boolean; x: number; y: number; vx: number; vy: number;
  life: number; maxLife: number; dmg: number; pierce: number; knockback: number; radius: number;
  lastHit: number;
  kind: number;              // 투사체 스프라이트
  pattern: Pattern;
  age: number; speed: number; spin: boolean;
  homingTurn: number; returnAt: number; returning: boolean;
  swingR: number; swingFrom: number; swingTo: number; // 근접 스윙
  cr: number; cg: number; cb: number; // 글로우 색
};
type Gem = { active: boolean; x: number; y: number; value: number; mag: number };
type Particle = {
  active: boolean; x: number; y: number; vx: number; vy: number;
  life: number; maxLife: number; size: number; r: number; g: number; b: number;
};
type DmgNumber = { active: boolean; x: number; y: number; life: number; maxLife: number; value: number; crit: boolean };

type Weapon = {
  kind: number; pattern: Pattern;
  life: number; size: number; knockback: number; spread: number;
  spin: boolean; homingTurn: number; returnAt: number; color: Rgb;
  swingR: number; swingArc: number;
};
type Player = Upgradable & {
  x: number; y: number; vx: number; vy: number;
  radius: number; invuln: number; hitFlash: number; fireTimer: number;
  level: number; xp: number; xpToNext: number; kills: number;
  weapon: Weapon;
  weaponId: string; weaponLevel: number; // 무기 레벨 성장(캐릭별로 다르게)
  attackTime: number; attackDir: number; // 공격 모션(던지기/휘두르기 내지름)
  // 특성
  shield: boolean; shieldReady: boolean; shieldCd: number;
  critChance: number; dmgReduce: number;
};
const ATTACK_DUR = 0.2;

/** 미리 만들어 두고 active만 켜고 끄는 객체 풀. */
class Pool<T extends { active: boolean }> {
  items: T[];
  private cursor = 0;
  constructor(cap: number, make: () => T) { this.items = Array.from({ length: cap }, make); }
  obtain(): T | null {
    const n = this.items.length;
    for (let k = 0; k < n; k++) {
      const i = (this.cursor + k) % n;
      if (!this.items[i].active) { this.cursor = (i + 1) % n; return this.items[i]; }
    }
    return null;
  }
}

function makePlayer(charId: string): Player {
  const ch = getCharacter(charId);
  const w = WEAPONS[ch.weaponId];
  const b = metaBonuses(); // 영구강화(월급 상점)
  const maxHp = ch.maxHp + b.hpAdd;
  return {
    x: 0, y: 0, vx: 0, vy: 0,
    radius: PLAYER.radius, invuln: 0, hitFlash: 0, fireTimer: 0,
    hp: maxHp, maxHp, moveSpeed: ch.moveSpeed * b.spdMul, pickupRadius: ch.pickupRadius * b.pickupMul,
    damage: Math.round(w.damage * b.dmgMul), cooldown: w.cooldown, projCount: w.count, pierce: w.pierce, projSpeed: w.speed,
    xpMult: 1,
    level: 1, xp: 0, xpToNext: xpToNext(1), kills: 0,
    weapon: {
      kind: w.kind, pattern: w.pattern, life: w.lifetime, size: w.size, knockback: w.knockback,
      spread: w.spread, spin: w.spin, homingTurn: w.homingTurn ?? 0, returnAt: w.returnAt ?? 0,
      color: hexRgb(w.color), swingR: w.swingR ?? 0, swingArc: w.swingArc ?? 0,
    },
    weaponId: ch.weaponId, weaponLevel: 1,
    attackTime: 0, attackDir: 0,
    shield: !!ch.shield, shieldReady: !!ch.shield, shieldCd: 0,
    critChance: ch.critChance ?? 0.15, dmgReduce: ch.dmgReduce ?? 0,
  };
}

export function createSimulation() {
  const enemies = new Pool<Enemy>(260, () => ({ active: false, x: 0, y: 0, kbx: 0, kby: 0, hp: 0, maxHp: 0, speed: 0, radius: 0, contact: 0, xp: 0, type: 0, flash: 0 }));
  const projectiles = new Pool<Projectile>(400, () => ({ active: false, x: 0, y: 0, vx: 0, vy: 0, life: 0, maxLife: 1, dmg: 0, pierce: 0, knockback: 0, radius: 0, lastHit: -1, kind: 0, pattern: "straight", age: 0, speed: 0, spin: false, homingTurn: 0, returnAt: 0, returning: false, swingR: 0, swingFrom: 0, swingTo: 0, cr: 1, cg: 1, cb: 1 }));
  const gems = new Pool<Gem>(700, () => ({ active: false, x: 0, y: 0, value: 0, mag: 0 }));
  const particles = new Pool<Particle>(600, () => ({ active: false, x: 0, y: 0, vx: 0, vy: 0, life: 0, maxLife: 1, size: 0.2, r: 1, g: 1, b: 1 }));
  const dmgNumbers = new Pool<DmgNumber>(48, () => ({ active: false, x: 0, y: 0, life: 0, maxLife: 0.7, value: 0, crit: false }));

  let player = makePlayer("gabal");
  let charId = "gabal";
  let time = 0;
  let spawnTimer = SPAWN.intervalStart;
  let alive = 0;
  let trauma = 0;
  const taken: Record<string, number> = {};

  // 캠페인 일차 + 보스(일차별)
  let day = 1;
  let bossDef: BossDef = BOSSES.alarm;
  const boss = { active: false, x: 0, y: 0, hp: 0, maxHp: 0, radius: 1.7, contact: 22, kind: 0, flash: 0, summonTimer: 0 };
  let bossSpawned = false;

  const addTrauma = (a: number) => { trauma = Math.min(1, trauma + a); };

  function burst(x: number, y: number, n: number, r: number, g: number, b: number, spd: number, life: number, size: number) {
    for (let i = 0; i < n; i++) {
      const p = particles.obtain();
      if (!p) break;
      const a = Math.random() * Math.PI * 2;
      const s = spd * (0.4 + Math.random() * 0.6);
      p.active = true; p.x = x; p.y = y;
      p.vx = Math.cos(a) * s; p.vy = Math.sin(a) * s;
      p.life = p.maxLife = life * (0.7 + Math.random() * 0.5);
      p.size = size; p.r = r; p.g = g; p.b = b;
    }
  }

  function popNumber(x: number, y: number, value: number, crit: boolean) {
    const d = dmgNumbers.obtain();
    if (!d) return;
    d.active = true; d.x = x + (Math.random() - 0.5) * 0.4; d.y = y + 0.3;
    d.life = d.maxLife = crit ? 0.9 : 0.65; d.value = value; d.crit = crit;
  }

  function spawnEnemy() {
    if (alive >= SPAWN.maxAlive) return;
    let total = 0;
    for (const e of ENEMIES) if (time >= e.unlockAt) total += e.weight;
    let roll = Math.random() * total;
    let def = ENEMIES[0];
    for (const e of ENEMIES) {
      if (time < e.unlockAt) continue;
      roll -= e.weight;
      if (roll <= 0) { def = e; break; }
    }
    const en = enemies.obtain();
    if (!en) return;
    const a = Math.random() * Math.PI * 2;
    en.active = true;
    en.x = player.x + Math.cos(a) * SPAWN.ring;
    en.y = player.y + Math.sin(a) * SPAWN.ring;
    en.kbx = en.kby = 0;
    en.hp = en.maxHp = def.hp; en.speed = def.speed; en.radius = def.radius;
    en.contact = def.contact; en.xp = def.xp; en.type = ENEMIES.indexOf(def); en.flash = 0;
    alive++;
  }

  /** 가장 가까운 적 인덱스(없으면 -1). */
  function nearestEnemy(x: number, y: number): number {
    let best = -1, bestD = Infinity;
    const list = enemies.items;
    for (let i = 0; i < list.length; i++) {
      const e = list[i];
      if (!e.active) continue;
      const dx = e.x - x, dy = e.y - y;
      const d = dx * dx + dy * dy;
      if (d < bestD) { bestD = d; best = i; }
    }
    return best;
  }

  function fire() {
    const best = nearestEnemy(player.x, player.y);
    if (best < 0) { player.fireTimer = 0; return; } // 적 없음 → 대기
    const t = enemies.items[best];
    const w = player.weapon;
    const base = Math.atan2(t.y - player.y, t.x - player.x);
    player.attackTime = ATTACK_DUR; player.attackDir = base; // 던지기/휘두르기 모션 발동
    const n = player.projCount;
    for (let i = 0; i < n; i++) {
      const pr = projectiles.obtain();
      if (!pr) break;
      pr.active = true;
      pr.life = pr.maxLife = w.life; pr.dmg = player.damage; pr.pierce = player.pierce;
      pr.knockback = w.knockback; pr.radius = w.size; pr.lastHit = -1;
      pr.kind = w.kind; pr.pattern = w.pattern; pr.age = 0; pr.spin = w.spin;
      pr.homingTurn = w.homingTurn; pr.returnAt = w.returnAt; pr.returning = false;
      pr.cr = w.color.r; pr.cg = w.color.g; pr.cb = w.color.b;
      pr.speed = player.projSpeed;
      if (w.pattern === "swing") {
        // 근접 휘두르기: 플레이어 둘레를 base 중심으로 부채꼴 스윕. count>1이면 조금씩 벌림.
        const off = (i - (n - 1) / 2) * 0.5;
        pr.swingR = w.swingR;
        pr.swingFrom = base + off - w.swingArc / 2;
        pr.swingTo = base + off + w.swingArc / 2;
        pr.x = player.x + Math.cos(pr.swingFrom) * pr.swingR;
        pr.y = player.y + Math.sin(pr.swingFrom) * pr.swingR;
        pr.vx = Math.cos(pr.swingFrom); pr.vy = Math.sin(pr.swingFrom);
      } else {
        // 1발이면 약간의 흩뿌림(기관총), 여러 발이면 깔끔한 부채꼴.
        const fan = (i - (n - 1) / 2) * w.spread;
        const jitter = (Math.random() - 0.5) * w.spread * (n === 1 ? 1 : 0.2);
        const ang = base + fan + jitter;
        pr.x = player.x; pr.y = player.y;
        pr.vx = Math.cos(ang) * pr.speed; pr.vy = Math.sin(ang) * pr.speed;
      }
    }
    player.fireTimer = player.cooldown;
    sfx("shoot");
  }

  function killEnemy(e: Enemy) {
    e.active = false; alive--;
    player.kills++;
    sfx("kill");
    const def = ENEMIES[e.type];
    const c = hexRgb(def.color);
    burst(e.x, e.y, 6, c.r, c.g, c.b, 4.5, 0.45, 0.22);
    addTrauma(0.08);
    const drops = Math.min(4, Math.max(1, e.xp));
    for (let i = 0; i < drops; i++) {
      const g = gems.obtain();
      if (!g) break;
      g.active = true; g.value = Math.ceil(e.xp / drops);
      g.x = e.x + (Math.random() - 0.5) * 0.6; g.y = e.y + (Math.random() - 0.5) * 0.6; g.mag = 0;
    }
  }

  function spawnBoss() {
    bossSpawned = true;
    bossDef = BOSSES[DAYS[day - 1].boss];
    const a = Math.random() * Math.PI * 2;
    boss.active = true;
    boss.x = player.x + Math.cos(a) * SPAWN.ring * 0.7;
    boss.y = player.y + Math.sin(a) * SPAWN.ring * 0.7;
    boss.hp = boss.maxHp = bossDef.hp;
    boss.radius = bossDef.radius; boss.contact = bossDef.contact; boss.kind = bossDef.kind;
    boss.flash = 0; boss.summonTimer = bossDef.summonEvery;
    addTrauma(0.8);
    sfx("boss");
    useGameStore.setState({ bossActive: true, bossName: bossDef.name, bossHp: boss.hp, bossMaxHp: boss.maxHp });
  }

  function updateBoss(dt: number) {
    if (boss.flash > 0) boss.flash -= dt;
    const bx = player.x - boss.x, by = player.y - boss.y;
    const d = Math.hypot(bx, by) || 1;
    boss.x += (bx / d) * bossDef.speed * dt;
    boss.y += (by / d) * bossDef.speed * dt;
    // 접촉 피해
    if (d < boss.radius * 0.7 + player.radius && player.invuln <= 0) {
      if (player.shield && player.shieldReady) {
        player.shieldReady = false; player.shieldCd = SHIELD_CD; player.invuln = PLAYER.invuln; addTrauma(0.4); sfx("shield");
      } else {
        player.hp -= boss.contact * (1 - player.dmgReduce);
        player.invuln = PLAYER.invuln; player.hitFlash = 0.14; addTrauma(0.7); sfx("hurt");
      }
    }
    // 분신 소환(알람 "5분만"·버스 하차인파·월요일 전패턴)
    boss.summonTimer -= dt;
    if (boss.summonTimer <= 0) {
      boss.summonTimer = bossDef.summonEvery;
      const def = ENEMIES[0];
      for (let i = 0; i < bossDef.summonCount; i++) {
        const en = enemies.obtain();
        if (!en) break;
        const a = Math.random() * Math.PI * 2;
        en.active = true;
        en.x = boss.x + Math.cos(a) * 1.8; en.y = boss.y + Math.sin(a) * 1.8;
        en.kbx = en.kby = 0;
        en.hp = en.maxHp = def.hp; en.speed = def.speed * 1.3; en.radius = def.radius;
        en.contact = def.contact; en.xp = def.xp; en.type = 0; en.flash = 0;
        alive++;
      }
    }
  }

  function clearDay() {
    boss.active = false;
    for (const e of enemies.items) e.active = false;
    alive = 0;
    addTrauma(1);
    burst(boss.x, boss.y, 30, 1.0, 0.85, 0.4, 7, 1.0, 0.3);
    sfx("clear");
    stopBgm();
    // 마지막 일차면 엔딩(WIN)+월급정산, 아니면 출근 성공(다음 일차로)
    if (day >= DAYS.length) {
      const earned = player.kills + day * 20 + 200; // 완주 보너스
      const total = addSalary(earned);
      useGameStore.setState({ phase: "WIN", bossActive: false, lastSalary: earned, totalSalary: total });
    } else {
      useGameStore.setState({ phase: "CLEAR", bossActive: false });
    }
  }

  /** 해당 일차를 시작(런은 이어지고, 2일차+는 체력 full 회복). */
  function beginDay(d: number, fresh: boolean) {
    day = d;
    const dd = DAYS[d - 1];
    for (const e of enemies.items) e.active = false;
    for (const p of projectiles.items) p.active = false;
    for (const g of gems.items) g.active = false;
    time = 0; spawnTimer = SPAWN.intervalStart; alive = 0; trauma = 0;
    bossSpawned = false; boss.active = false;
    player.x = player.y = player.vx = player.vy = 0;
    if (!fresh) player.hp = player.maxHp; // 일차 사이 완전 회복
    useGameStore.setState({
      phase: "PLAYING",
      day: d, dayStage: dd.stage, dayDuration: dd.duration, dayDistanceM: dd.distanceM,
      hp: Math.ceil(player.hp), maxHp: player.maxHp, timeSec: 0,
      offered: [], pendingPick: null, bossActive: false, bossHp: 0, bossMaxHp: 0,
    });
    startBgm();
  }

  /** 출근 성공 화면에서 "다음 출근" → 다음 일차로. */
  function nextDay() {
    if (day < DAYS.length) beginDay(day + 1, false);
  }

  function offerUpgrades() {
    const offered: { id: string; name: string; desc: string; icon: string }[] = [];
    // 1) 내 무기 강화(캐릭별로 다르게) — 만렙 전까지 항상 제시
    const w = WEAPONS[player.weaponId];
    if (player.weaponLevel < WEAPON_MAX_LEVEL && w.levelUp) {
      offered.push({
        id: "weapon",
        name: `${w.name} Lv${player.weaponLevel + 1}`,
        desc: w.upgradeDesc ?? "무기 강화",
        icon: `proj:${w.kind}`, // UI가 투사체 도트로 렌더
      });
    }
    // 2) 나머지 슬롯은 랜덤 패시브
    const eligible = UPGRADE_POOL.filter((u) => (taken[u.id] ?? 0) < (u.max ?? 99));
    const pool = eligible.slice();
    while (offered.length < 3 && pool.length) {
      const u = pool.splice(Math.floor(Math.random() * pool.length), 1)[0];
      offered.push({ id: u.id, name: u.name, desc: u.desc, icon: `icon:${u.id}` });
    }
    useGameStore.setState({ phase: "LEVELUP", offered });
  }

  function applyUpgrade(id: string) {
    if (id === "weapon") {
      player.weaponLevel += 1;
      WEAPONS[player.weaponId].levelUp?.(player, player.weaponLevel);
      return;
    }
    const def = UPGRADE_POOL.find((u) => u.id === id);
    if (def) { def.apply(player); taken[id] = (taken[id] ?? 0) + 1; }
  }

  function syncHud() {
    useGameStore.setState({
      hp: Math.max(0, Math.ceil(player.hp)), maxHp: player.maxHp,
      level: player.level, xp: player.xp, xpToNext: player.xpToNext,
      kills: player.kills, timeSec: Math.floor(time),
      ...(boss.active ? { bossHp: Math.max(0, Math.ceil(boss.hp)) } : null),
    });
  }

  /** 캐릭터를 골라 1일차부터 새 런 시작. */
  function start(id: string) {
    charId = id;
    for (const p of particles.items) p.active = false;
    for (const d of dmgNumbers.items) d.active = false;
    for (const k of Object.keys(taken)) delete taken[k];
    player = makePlayer(id);
    const ch = getCharacter(id);
    useGameStore.setState({
      selectedChar: id,
      hp: ch.maxHp, maxHp: ch.maxHp, level: 1, xp: 0, xpToNext: xpToNext(1), kills: 0,
      pendingStart: null, deathCaption: "",
    });
    beginDay(1, true); // 1일차 시작(신규 — 체력 회복 없음, 그대로 full)
  }

  function step(dt: number, input: InputState) {
    dt = Math.min(dt, 0.05);

    // 캐릭 선택 → 시작
    const s = useGameStore.getState();
    if (s.pendingStart) { start(s.pendingStart); return; }

    const phase = s.phase;
    if (phase === "CHAR_SELECT" || phase === "META_SHOP") return;

    // 레벨업 중 카드 선택 반영
    if (s.pendingPick) {
      applyUpgrade(s.pendingPick);
      useGameStore.setState({ phase: "PLAYING", offered: [], pendingPick: null });
    }

    const ph = useGameStore.getState().phase;
    if (ph === "LEVELUP") { trauma = Math.max(0, trauma - dt * TRAUMA_DECAY); return; }
    if (ph === "DEAD" || ph === "CLEAR" || ph === "WIN") { updateParticles(dt); updateDmg(dt); trauma = Math.max(0, trauma - dt * TRAUMA_DECAY); return; }

    time += dt;

    // 이동(스냅키)
    const dx = (input.right ? 1 : 0) - (input.left ? 1 : 0);
    const dy = (input.up ? 1 : 0) - (input.down ? 1 : 0);
    let tvx = 0, tvy = 0;
    if (dx || dy) { const l = Math.hypot(dx, dy); tvx = (dx / l) * player.moveSpeed; tvy = (dy / l) * player.moveSpeed; }
    player.vx = approach(player.vx, tvx, PLAYER.accel * dt);
    player.vy = approach(player.vy, tvy, PLAYER.accel * dt);
    player.x += player.vx * dt; player.y += player.vy * dt;
    if (player.invuln > 0) player.invuln -= dt;
    if (player.hitFlash > 0) player.hitFlash -= dt;
    if (player.attackTime > 0) player.attackTime -= dt;
    // 가발 방어 재충전
    if (player.shield && !player.shieldReady) { player.shieldCd -= dt; if (player.shieldCd <= 0) player.shieldReady = true; }

    // 진행도 100% → 보스 등장(그 전까지만 일반 스폰)
    const dayDef = DAYS[day - 1];
    if (!bossSpawned && time >= dayDef.duration) spawnBoss();
    if (boss.active) updateBoss(dt);

    // 스폰 디렉터(보스 등장 전까지) — 일차마다 밀도 ↑
    if (!bossSpawned) {
      spawnTimer -= dt;
      if (spawnTimer <= 0) {
        const k = Math.min(1, time / SPAWN.rampTime);
        const interval = lerp(SPAWN.intervalStart, SPAWN.intervalEnd, k) / dayDef.densityMul;
        const burstN = Math.round(lerp(SPAWN.burstStart, SPAWN.burstEnd, k) * dayDef.densityMul);
        for (let i = 0; i < burstN; i++) spawnEnemy();
        spawnTimer += interval;
      }
    }

    // 적 이동 + 접촉 피해(+ 가발 방어 + 탱커 감소)
    const es = enemies.items;
    for (let i = 0; i < es.length; i++) {
      const e = es[i];
      if (!e.active) continue;
      if (e.flash > 0) e.flash -= dt;
      const ex = player.x - e.x, ey = player.y - e.y;
      const d = Math.hypot(ex, ey) || 1;
      e.x += (ex / d) * e.speed * dt + e.kbx * dt;
      e.y += (ey / d) * e.speed * dt + e.kby * dt;
      const kd = Math.max(0, 1 - KB_DRAG * dt);
      e.kbx *= kd; e.kby *= kd;
      const rr = e.radius + player.radius;
      if (d < rr && player.invuln <= 0) {
        if (player.shield && player.shieldReady) {
          player.shieldReady = false; player.shieldCd = SHIELD_CD;
          player.invuln = PLAYER.invuln; addTrauma(0.3);
          burst(player.x, player.y, 8, 0.95, 0.9, 0.75, 4, 0.4, 0.18); // 가발 튕김
          sfx("shield");
        } else {
          player.hp -= e.contact * (1 - player.dmgReduce);
          player.invuln = PLAYER.invuln; player.hitFlash = 0.12; addTrauma(0.5);
          sfx("hurt");
        }
      }
    }

    // 자동사격
    player.fireTimer -= dt;
    if (player.fireTimer <= 0) fire();

    // 투사체: 패턴별 거동 + 충돌
    const ps = projectiles.items;
    for (let i = 0; i < ps.length; i++) {
      const pr = ps[i];
      if (!pr.active) continue;
      pr.age += dt;

      if (pr.pattern === "homing") {
        const b = nearestEnemy(pr.x, pr.y);
        if (b >= 0) {
          const e = es[b];
          const desired = Math.atan2(e.y - pr.y, e.x - pr.x);
          const cur = Math.atan2(pr.vy, pr.vx);
          const diff = angDiff(desired, cur);
          const na = cur + Math.sign(diff) * Math.min(Math.abs(diff), pr.homingTurn * dt);
          pr.vx = Math.cos(na) * pr.speed; pr.vy = Math.sin(na) * pr.speed;
        }
      } else if (pr.pattern === "boomerang" && pr.age > pr.returnAt) {
        if (!pr.returning) { pr.returning = true; pr.lastHit = -1; } // 복귀 시작 → 재명중 허용
        const a = Math.atan2(player.y - pr.y, player.x - pr.x);
        pr.vx = Math.cos(a) * pr.speed * 1.25; pr.vy = Math.sin(a) * pr.speed * 1.25;
        if (Math.hypot(player.x - pr.x, player.y - pr.y) < 0.7) { pr.active = false; continue; }
      }

      if (pr.pattern === "swing") {
        // 근접: 속도로 안 움직이고, 플레이어 둘레 부채꼴을 '확' 쓸고 지나간다.
        const prog = 1 - pr.life / pr.maxLife;
        const ang = pr.swingFrom + (pr.swingTo - pr.swingFrom) * prog;
        pr.x = player.x + Math.cos(ang) * pr.swingR;
        pr.y = player.y + Math.sin(ang) * pr.swingR;
        const dir = pr.swingTo >= pr.swingFrom ? 1 : -1;
        pr.vx = -Math.sin(ang) * dir; pr.vy = Math.cos(ang) * dir; // 휘두르는 방향(접선)으로 눕힘
        // 휘두름 궤적(whoosh) — 지나간 자리에 분홍 잔상
        const tp = particles.obtain();
        if (tp) {
          tp.active = true; tp.x = pr.x; tp.y = pr.y;
          tp.vx = pr.vx * 1.5; tp.vy = pr.vy * 1.5;
          tp.life = tp.maxLife = 0.16; tp.size = 0.17; tp.r = 1.0; tp.g = 0.55; tp.b = 0.78;
        }
      } else {
        pr.x += pr.vx * dt; pr.y += pr.vy * dt;
      }
      pr.life -= dt;
      if (pr.life <= 0) { pr.active = false; continue; }

      for (let j = 0; j < es.length; j++) {
        if (j === pr.lastHit) continue;
        const e = es[j];
        if (!e.active) continue;
        const ddx = e.x - pr.x, ddy = e.y - pr.y;
        const rad = e.radius + pr.radius;
        if (ddx * ddx + ddy * ddy > rad * rad) continue;
        const crit = Math.random() < player.critChance;
        const dmg = Math.round(pr.dmg * (crit ? CRIT_MULT : 1));
        e.hp -= dmg; e.flash = FLASH;
        const kd = Math.hypot(ddx, ddy) || 1;
        e.kbx += (ddx / kd) * pr.knockback; e.kby += (ddy / kd) * pr.knockback;
        popNumber(e.x, e.y, dmg, crit);
        // 피격 스파크 — 맞은 지점에 작은 불티(타격 반응)
        burst(pr.x, pr.y, crit ? 5 : 3, 1.0, 0.92, 0.55, 4, 0.22, crit ? 0.16 : 0.11);
        addTrauma(0.03);
        sfx("hit");
        pr.lastHit = j;
        if (e.hp <= 0) killEnemy(e);
        if (--pr.pierce < 0) { pr.active = false; break; }
      }

      // 보스 명중(lastHit === -2 로 중복 방지)
      if (pr.active && boss.active && pr.lastHit !== -2) {
        const ddx = boss.x - pr.x, ddy = boss.y - pr.y;
        const rad = boss.radius * 0.85 + pr.radius;
        if (ddx * ddx + ddy * ddy <= rad * rad) {
          const crit = Math.random() < player.critChance;
          const dmg = Math.round(pr.dmg * (crit ? CRIT_MULT : 1));
          boss.hp -= dmg; boss.flash = FLASH;
          popNumber(boss.x, boss.y - boss.radius * 0.6, dmg, crit);
          burst(pr.x, pr.y, crit ? 6 : 3, 1.0, 0.92, 0.55, 4, 0.22, crit ? 0.18 : 0.12);
          addTrauma(0.04);
          sfx("hit");
          pr.lastHit = -2;
          if (boss.hp <= 0) { clearDay(); }
          if (--pr.pierce < 0) pr.active = false;
        }
      }
    }

    // 젬 자석 + 흡수
    const gs = gems.items;
    for (let i = 0; i < gs.length; i++) {
      const g = gs[i];
      if (!g.active) continue;
      const gx = player.x - g.x, gy = player.y - g.y;
      const d = Math.hypot(gx, gy) || 1;
      if (d < player.pickupRadius) {
        g.mag += MAG_ACCEL * dt;
        g.x += (gx / d) * g.mag * dt; g.y += (gy / d) * g.mag * dt;
      }
      if (d < 0.5) {
        g.active = false;
        player.xp += g.value * player.xpMult;
        burst(player.x, player.y, 1, 0.5, 0.95, 0.85, 2, 0.3, 0.14);
        sfx("gem");
      }
    }

    // 레벨업
    if (player.xp >= player.xpToNext) {
      player.xp -= player.xpToNext;
      player.level++;
      player.xpToNext = xpToNext(player.level);
      player.hp = Math.min(player.maxHp, player.hp + 6);
      addTrauma(0.2);
      sfx("levelup");
      offerUpgrades();
      syncHud();
      return;
    }

    updateParticles(dt);
    updateDmg(dt);
    trauma = Math.max(0, trauma - dt * TRAUMA_DECAY);

    // 사망
    if (player.hp <= 0) {
      player.hp = 0;
      addTrauma(1);
      burst(player.x, player.y, 22, 0.95, 0.5, 0.35, 7, 0.9, 0.3);
      sfx("death");
      stopBgm();
      const earned = player.kills + day * 20; // 월급 정산
      const total = addSalary(earned);
      useGameStore.setState({ phase: "DEAD", hp: 0, deathCaption: getCharacter(charId).deathCaption, lastSalary: earned, totalSalary: total });
      return;
    }

    syncHud();
  }

  function updateParticles(dt: number) {
    const arr = particles.items;
    for (let i = 0; i < arr.length; i++) {
      const p = arr[i];
      if (!p.active) continue;
      p.x += p.vx * dt; p.y += p.vy * dt;
      p.vx *= 0.9; p.vy *= 0.9;
      p.life -= dt;
      if (p.life <= 0) p.active = false;
    }
  }
  function updateDmg(dt: number) {
    const arr = dmgNumbers.items;
    for (let i = 0; i < arr.length; i++) {
      const d = arr[i];
      if (!d.active) continue;
      d.y += dt * 1.8;
      d.life -= dt;
      if (d.life <= 0) d.active = false;
    }
  }

  /** 사망 후 캐릭터 선택으로 되돌린다. */
  function reset() {
    for (const e of enemies.items) e.active = false;
    for (const p of projectiles.items) p.active = false;
    for (const g of gems.items) g.active = false;
    for (const p of particles.items) p.active = false;
    for (const d of dmgNumbers.items) d.active = false;
    for (const k of Object.keys(taken)) delete taken[k];
    time = 0; spawnTimer = SPAWN.intervalStart; alive = 0; trauma = 0;
    bossSpawned = false; boss.active = false; day = 1;
    stopBgm();
    useGameStore.getState().reset();
  }

  return {
    enemies, projectiles, gems, particles, dmgNumbers,
    getPlayer: () => player,
    getBoss: () => boss,
    getTrauma: () => trauma,
    start, nextDay, step, reset,
  };
}

export type Simulation = ReturnType<typeof createSimulation>;

// ── 수학 도우미 ──
function lerp(a: number, b: number, t: number) { return a + (b - a) * t; }
function approach(cur: number, tgt: number, step: number) {
  const d = tgt - cur;
  return Math.abs(d) <= step ? tgt : cur + Math.sign(d) * step;
}
/** 두 각의 최소 차이(-π..π). 유도탄 선회에 쓴다. */
function angDiff(a: number, b: number) {
  let d = a - b;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}
function hexRgb(hex: string): Rgb {
  const n = parseInt(hex.slice(1), 16);
  return { r: ((n >> 16) & 255) / 255, g: ((n >> 8) & 255) / 255, b: (n & 255) / 255 };
}
