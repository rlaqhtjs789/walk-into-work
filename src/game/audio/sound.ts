// ─────────────────────────────────────────────────────────────────────────
//  사운드 — Web Audio로 "직접 합성"하는 레트로 8비트 효과음 + BGM(GDD §12).
//  외부 파일 0개. 도트 아트처럼 전부 코드로 만든다 → 픽셀 감성과 결이 맞는다.
//
//  브라우저 자동재생 정책 때문에 AudioContext는 "사용자 제스처" 후에야 깨어난다.
//  → 첫 클릭/키 입력에서 resume()을 부른다(Game.tsx).
//  sim은 sfx('shoot') 식으로 호출만 하고, 오디오가 준비 안 됐으면 조용히 무시한다.
// ─────────────────────────────────────────────────────────────────────────

let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let noiseBuf: AudioBuffer | null = null;

function ensure(): AudioContext | null {
  if (ctx) return ctx;
  try {
    ctx = new AudioContext();
    master = ctx.createGain();
    master.gain.value = 0.3;
    master.connect(ctx.destination);
    // 재사용할 화이트노이즈 버퍼(1초) — 매 타격마다 새로 안 만든다.
    const n = Math.floor(ctx.sampleRate * 1);
    noiseBuf = ctx.createBuffer(1, n, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
  } catch {
    ctx = null;
  }
  return ctx;
}

/** 첫 사용자 제스처에서 호출 — 오디오를 깨운다. */
export function resumeAudio() {
  const c = ensure();
  if (c && c.state === "suspended") void c.resume();
}

// ── 기본 음색 ──────────────────────────────────────────────────────────
function toneAt(freq: number, start: number, dur: number, type: OscillatorType, vol: number, slideTo?: number) {
  if (!ctx || !master) return;
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, start);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(1, slideTo), start + dur);
  g.gain.setValueAtTime(0.0001, start);
  g.gain.linearRampToValueAtTime(vol, start + 0.006);
  g.gain.exponentialRampToValueAtTime(0.0001, start + dur);
  osc.connect(g); g.connect(master);
  osc.start(start); osc.stop(start + dur + 0.03);
}

function noiseHit(dur: number, vol: number, freq: number, type: BiquadFilterType = "highpass") {
  if (!ctx || !master || !noiseBuf) return;
  const t = ctx.currentTime;
  const src = ctx.createBufferSource();
  src.buffer = noiseBuf;
  const filt = ctx.createBiquadFilter();
  filt.type = type; filt.frequency.value = freq;
  const g = ctx.createGain();
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(filt); filt.connect(g); g.connect(master);
  src.start(t); src.stop(t + dur + 0.02);
}

// ── 효과음 — 너무 자주 나는 것(피격/처치/젬)은 throttle로 솎는다 ──────────
const last: Record<string, number> = {};
function throttled(name: string, minGap: number): boolean {
  const now = ctx ? ctx.currentTime : 0;
  if (now - (last[name] ?? -1) < minGap) return false;
  last[name] = now;
  return true;
}

export function sfx(name: string) {
  if (!ensure() || !ctx) return;
  const t = ctx.currentTime;
  switch (name) {
    case "shoot": // 던지기/발사 "휙"
      if (!throttled("shoot", 0.05)) return;
      toneAt(620, t, 0.07, "triangle", 0.09, 300);
      break;
    case "hit": // 명중 "틱/퍽"
      if (!throttled("hit", 0.03)) return;
      noiseHit(0.05, 0.1, 2600);
      break;
    case "kill": // 처치 팝(피치 랜덤 → 떼거리에도 안 질림)
      if (!throttled("kill", 0.035)) return;
      toneAt(180 + Math.random() * 120, t, 0.12, "square", 0.12, 90);
      break;
    case "gem": // 젬 흡수 반짝
      if (!throttled("gem", 0.03)) return;
      toneAt(1050 + Math.random() * 200, t, 0.05, "sine", 0.06, 1500);
      break;
    case "levelup": // 상승 아르페지오
      toneAt(523, t, 0.1, "square", 0.14);
      toneAt(659, t + 0.09, 0.1, "square", 0.14);
      toneAt(784, t + 0.18, 0.18, "square", 0.16);
      break;
    case "hurt": // 플레이어 피격
      toneAt(220, t, 0.2, "sawtooth", 0.18, 70);
      noiseHit(0.12, 0.1, 500, "lowpass");
      break;
    case "shield": // 가발 방어 — 밝은 핑
      toneAt(1300, t, 0.16, "sine", 0.16, 1900);
      break;
    case "boss": // 보스 등장 — 낮고 불길하게
      toneAt(90, t, 0.7, "sawtooth", 0.26, 66);
      toneAt(135, t + 0.05, 0.6, "square", 0.12, 100);
      break;
    case "death": // 사망 — 추락 + BGM 뚝
      stopBgm();
      toneAt(400, t, 0.5, "sawtooth", 0.2, 70);
      toneAt(300, t + 0.12, 0.6, "square", 0.14, 50);
      break;
    case "clear": // 출근 성공 — 밝은 팡파레
      [523, 659, 784, 1047].forEach((f, i) => toneAt(f, t + i * 0.1, 0.22, "square", 0.16));
      break;
    case "select": // UI 선택
      toneAt(700, t, 0.06, "square", 0.12, 900);
      break;
  }
}

// ── BGM — 16스텝 루프(베이스 + 리드 아르페지오). 사망 시 즉시 끊긴다. ─────
const LEAD = [440, 0, 523, 0, 659, 0, 523, 0, 587, 0, 698, 0, 659, 0, 523, 0];
const BASS = [110, 0, 0, 0, 110, 0, 0, 0, 146.83, 0, 0, 0, 164.81, 0, 0, 0];
const STEP = 0.135; // 한 스텝 길이(초)
let bgmOn = false;
let bgmTimer: ReturnType<typeof setInterval> | null = null;
let nextTime = 0;
let stepIdx = 0;

function schedule() {
  if (!ctx) return;
  while (nextTime < ctx.currentTime + 0.12) {
    const lead = LEAD[stepIdx];
    const bass = BASS[stepIdx];
    if (lead) toneAt(lead, nextTime, STEP * 0.9, "square", 0.045);
    if (bass) toneAt(bass, nextTime, STEP * 1.8, "triangle", 0.11);
    stepIdx = (stepIdx + 1) % 16;
    nextTime += STEP;
  }
}

export function startBgm() {
  if (!ensure() || !ctx || bgmOn) return;
  bgmOn = true;
  stepIdx = 0;
  nextTime = ctx.currentTime + 0.05;
  bgmTimer = setInterval(schedule, 25);
}

export function stopBgm() {
  bgmOn = false;
  if (bgmTimer) { clearInterval(bgmTimer); bgmTimer = null; }
}
