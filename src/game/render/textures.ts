import * as THREE from "three";

// ─────────────────────────────────────────────────────────────────────────
//  텍스처 공장 — "도트(픽셀)를 손으로 찍어서" 만든다(뱀서 픽셀 룩, GDD §12).
//
//  문자 그리드(한 글자 = 한 픽셀) → 작은 캔버스에 1px씩 → NearestFilter로 또렷하게.
//  적·플레이어·투사체 전부 풀컬러(테마·병맛이 눈에 보여야 한다).
//  피격 플래시는 "화이트 마스크(실루엣)"를 가산혼합으로 덧씌워 하얗게 태운다.
// ─────────────────────────────────────────────────────────────────────────

type Sprite = { tex: THREE.Texture; aspect: number; url: string };

function pixels(rows: string[], palette: Record<string, string>): Sprite {
  const h = rows.length;
  const w = Math.max(...rows.map((r) => r.length));
  const canvas = document.createElement("canvas");
  canvas.width = w; canvas.height = h;
  const ctx = canvas.getContext("2d")!;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const color = palette[rows[y][x] ?? "."];
      if (!color) continue;
      ctx.fillStyle = color;
      ctx.fillRect(x, y, 1, 1);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  return { tex, aspect: w / h, url: canvas.toDataURL() };
}

/** 같은 그리드를 전부 흰색으로 구운 실루엣(피격 플래시 오버레이용). */
function whiteMask(rows: string[], palette: Record<string, string>): Sprite {
  const white = Object.fromEntries(Object.keys(palette).map((k) => [k, "#ffffff"]));
  return pixels(rows, white);
}

// ── 적 — 전부 출근 빌런 풀컬러 도트 ─────────────────────────────────────

// 0. 좀비 직장인 — 핏기 없는 통근자. 다크서클·죽은 눈·구깃 양복.
const ZOMBIE = [
  "..HHHHHH..", ".HHHHHHHH.", ".HFFFFFFH.", ".FFFFFFFF.",
  ".FdeFFedF.", ".FddFFddF.", ".FFFFFFFF.", "..FFFFFF..",
  ".SSSWWSSS.", "SSSSSWSSSS", "SSSSSSSSSS", "SsSSSSSSsS",
  ".SSS..SSS.", ".SSS..SSS.",
];
const ZOMBIE_P = { H: "#2c2b36", F: "#c9bca6", d: "#6f6757", e: "#0d0d12", S: "#555d70", s: "#444a5c", W: "#aab0ba" };

// 1. 킥라니 — 빨간 점퍼로 비스듬히 돌진. 어두운 발판 + 두 바퀴 + 핸들.
const KICKRANI = [
  ".....HHHH.......", "....HHFFHH......", "....FFeeFF..mmm.", "....FFFFFF...m..",
  "...JJJJJJ....m..", "..JJJJJJJJ...m..", "..JJjjJJJJ...m..", "..JJJJJJJJ...m..",
  "..JJJJJJJ....m..", "...JJJJJ.....m..", "...JJJ.......m..", "..JJ.........m..",
  ".dddddddddddd...", ".dd........dd...", "ww..........ww.",
];
const KICKRANI_P = { H: "#3a2a1a", F: "#e7b98a", e: "#0d0d12", J: "#d8443c", j: "#a83028", d: "#2c2c33", m: "#9aa0a8", w: "#15151a" };

// 2. 출근길 비둘기 — 통통한 회색 몸 + 초록 목 + 주황 부리/발. 옆모습(오른쪽 봄).
const PIGEON = [
  ".....BBBBB....", "....BBBBBBB..k", "...BBeBBBBBkkk", "...BGGBBBBBB..",
  "..BbbBBwwBBB..", "..BbbBwwwwBB..", "..BbbBBwwBBB..", "...bbBBBBBB...",
  "....f....f....", "....f....f....",
];
const PIGEON_P = { B: "#8c93a0", b: "#b9bfc9", G: "#3fae6a", w: "#5a6270", k: "#e0882a", f: "#d87a1e", e: "#0d0d12" };

// 3. 흡연 아저씨 — 담배(빨간 불씨) + 머리 위 연기. 올리브 점퍼.
const SMOKER = [
  "....SS........", "...S..S.......", "....SSS.......", "...HHHHHH.....",
  "..HHFFFFHH....", "..HFFFFFFH....", "..FFeFFeFF....", "..FFFFFFFFrc..",
  "...FFFFFF.....", "..JJJJJJJJ....", ".JJJJJJJJJJ...", ".JJJJJJJJJJ...",
  ".JJJJJJJJJJ...", "..JJJ..JJJ....", "..JJJ..JJJ....",
];
const SMOKER_P = { S: "#c6c6d2", H: "#2a2a30", F: "#d8b088", e: "#0d0d12", J: "#6f7a52", r: "#ff5a2a", c: "#e8e0d0" };

// 4. 전단지 아저씨 — 파란 모자 쓴 떡 벌어진 벽 + 손에 전단지.
const FLYER = [
  "...HHHHHHHH...", "..HHHHHHHHHH..", "...FFFFFFFF...", "...FeFFFFeF...",
  "...FFFFFFFF...", "..JJJJJJJJJJ..", ".JJJJJJJJJJJP.", ".JJJJJJJJJJPP.",
  ".JJJJJJJJJJP..", ".JJJJJJJJJJJ..", "..JJJJJJJJJJ..", "...JJJJJJJJ...",
  "..JJJ..JJJ....",
];
const FLYER_P = { H: "#3f6a9a", F: "#e0b488", e: "#0d0d12", J: "#6f8360", P: "#ece8d8" };

// 5. 캐리어 질주족 — 빨간 대형 캐리어를 끌고 돌진하는 출장러.
const SUITCASE = [
  "..HHHH..........", ".HHHHHH.........", ".FFeeFF.........", ".FFFFFF...hhhhh.",
  ".SSSSSS...h...h.", "SSSSSSSh..CCCCC.", ".SSSSSS...CcccC.", ".SSSSSS...CCCCC.",
  ".SSSSSS...CcccC.", "..SSSS....CCCCC.", "..SSSS....CcccC.", "..SS......CCCCC.",
  ".SS.......w...w.", "..........w...w.",
];
const SUITCASE_P = { H: "#2a2a30", F: "#e0b488", e: "#0d0d12", S: "#3a4a6a", h: "#9aa0a8", C: "#c0504a", c: "#9a3c38", w: "#15151a" };

const ENEMY_GRIDS = [ZOMBIE, KICKRANI, PIGEON, SMOKER, FLYER, SUITCASE];
const ENEMY_PALETTES = [ZOMBIE_P, KICKRANI_P, PIGEON_P, SMOKER_P, FLYER_P, SUITCASE_P];

// ── 보스: 알람 3개째(성난 자명종) ──────────────────────────────────────
const ALARM = [
  "..oBo........oBo..",
  ".oBBBo..oo..oBBBo.",
  ".oBBBo.oHHo.oBBBo.",
  "..oooRRRRRRRRooo..",
  ".oRRRRRRRRRRRRRRo.",
  "oRRRRRRRRRRRRRRRRo",
  "oRRRoWWWWWWWWoRRRo",
  "oRRoWWWWWWWWWWoRRo",
  "oRRoWWeWWWWeWWoRRo",
  "oRRoWWWWHHWWWWoRRo",
  "oRRoWWWHHHHWWWoRRo",
  "oRRoWWppppppWWoRRo",
  "oRRoWWWWWWWWWWoRRo",
  "oRRRoWWWWWWWWoRRRo",
  "oRRRRRRRRRRRRRRRRo",
  ".oRRRRRRRRRRRRRRo.",
  ".orRRRRRRRRRRRRro.",
  "..oooRRRRRRRRooo..",
  "....oLLo..oLLo....",
  "....oLLo..oLLo....",
];
const ALARM_P = {
  o: "#1a0e10", B: "#e0b030", R: "#d84038", r: "#a82c28", W: "#f0ece0",
  H: "#2a2028", e: "#1a0e10", p: "#7a2a28", L: "#3a2a2a",
};
// 2일차 보스 — 만원 버스
const BUS = [
  ".oooooooooooooooooo.",
  ".oYYYYYYYYYYYYYYYYo.",
  ".oYRRRRRRRRRRRRRRYo.",
  "ooRRRRRRRRRRRRRRRRoo",
  "oRWWWoWWWWoWWWWoWWRo",
  "oRWfWoWWfWoWfWWoWfRo",
  "oRWWWoWWWWoWWWWoWWRo",
  "oRRRRRRRRRRRRRRRRRRo",
  "oRHHRRRRRRRRRRRRHHRo",
  "oRRRRRRRRRRRRRRRRRRo",
  "ooRRRRRRRRRRRRRRRRoo",
  ".oBBBBBBBBBBBBBBBBo.",
  "...ooo......ooo.....",
  "..oKKKo....oKKKo....",
  "..oKKKo....oKKKo....",
  "...ooo......ooo.....",
];
const BUS_P = { o: "#1a1a20", Y: "#ffcf3f", R: "#d84038", W: "#bfe6f0", f: "#2a2028", H: "#ffe27a", B: "#9aa0a8", K: "#2a2a30" };
// 최종 보스 — 월요일(그 자체)
const MONDAY = [
  "..p..p....p..p..p...",
  "...pDDDDDDDDDDp.....",
  "..pDDDDDDDDDDDDp....",
  ".pDDDDDDDDDDDDDDp...",
  ".DDrrrrrrrrrrrrDD...",
  ".DDrWWrWWrrWWrWDD...",
  ".DDrWWrWWrrWWrWDD...",
  ".DDDDDDDDDDDDDDDD...",
  ".DDeeDDDDDDDDeeDD...",
  ".DDeeDDDDDDDDeeDD...",
  ".DDDDDDDDDDDDDDDD...",
  ".DDDDmmmmmmmmDDDD...",
  ".DDDmDmDmDmDmDmDD...",
  ".DDDmmmmmmmmmmDDD...",
  ".pDDDDDDDDDDDDDDp...",
  "..pDDDDDDDDDDDDp....",
  "...pDDDDDDDDDDp.....",
  "..p..p....p..p..p...",
  "....................",
  "....................",
];
const MONDAY_P = { p: "#6a2aa0", D: "#231830", r: "#c0352c", W: "#f0ece0", e: "#ff3b3b", m: "#1a1020" };
const BOSS_GRIDS = [ALARM, BUS, MONDAY];
const BOSS_PALETTES = [ALARM_P, BUS_P, MONDAY_P];

// ── 플레이어: 캐릭별로 완전히 다른 실루엣(뱀서처럼 생김새가 명확히 구분) ──────
// 김가발 — 과하게 완벽한 큰 가발 + 양복 + 빨간 넥타이 (HD: 외곽선 + 명암 3단계)
const GABAL = [
  "......oooooo......",
  ".....oHHHHHHo.....",
  "....oHHHHHHHHo....",
  "...oHIIHHHHHHHo...",
  "..oHHHHHHHHHHHHo..",
  "..oHHSSSSSSSShho..",
  "..oHSSSSSSSSSSho..",
  "..oSSSSSSSSSSkko..",
  "..oSSeSSSSeSSkko..",
  "..oSSSSSSSSSSkko..",
  "...oSSSSSSSSkko...",
  "....oSSSSSSkko....",
  "..oNNNNWWWWNNNNo..",
  "..oNNNWWTTWWNNNo..",
  "..oNNNnWTTWnNNNo..",
  "..oNNNnNTTNnNNNo..",
  "..oNNNNNTTNNNNNo..",
  "..oNNNNNNNNNNNNo..",
  "..oNNNNNNNNNNNNo..",
  "..onNNNNNNNNNNno..",
  "...oNNNo..oNNNo...",
  "...oNNNo..oNNNo...",
  "...oBBBo..oBBBo...",
  "...ooooo..ooooo...",
];
const GABAL_P = {
  o: "#11111b", H: "#242431", h: "#18181f", I: "#40405a",
  S: "#e7b98a", k: "#c99a6e", e: "#11111b",
  N: "#37426e", n: "#2a3356", W: "#ece7d8", T: "#c53c35", B: "#17171e",
};
// 민머리 김가발 — 가발이 날아간 동안의 모습(반짝이는 대머리). I=피부 하이라이트.
const GABAL_BALD = [
  "......oooooo......",
  ".....oSSSSSSo.....",
  "....oSSSSSSSSo....",
  "...oSSIIISSSSSo...",
  "..oSSSIISSSSSSSo..",
  "..oSSSSSSSSSSSSo..",
  "..oSSSSSSSSSSkko..",
  "..oSSSSSSSSSSkko..",
  "..oSSeSSSSeSSkko..",
  "..oSSSSSSSSSSkko..",
  "...oSSSSSSSSkko...",
  "....oSSSSSSkko....",
  "..oNNNNWWWWNNNNo..",
  "..oNNNWWTTWWNNNo..",
  "..oNNNnWTTWnNNNo..",
  "..oNNNnNTTNnNNNo..",
  "..oNNNNNTTNNNNNo..",
  "..oNNNNNNNNNNNNo..",
  "..oNNNNNNNNNNNNo..",
  "..onNNNNNNNNNNno..",
  "...oNNNo..oNNNo...",
  "...oNNNo..oNNNo...",
  "...oBBBo..oBBBo...",
  "...ooooo..ooooo...",
];
const GABAL_BALD_P = { ...GABAL_P, I: "#f6d8ad" };

// 박딸깍 — 후드 뒤집어쓴 판교 개발자 + 뿔테 안경 (HD: 외곽선+명암)
const DDAKKAK = [
  "......oooooo......",
  ".....oUUUUUUo.....",
  "....oULLUUUUUo....",
  "...oUUUUUUUUUUo...",
  "..oUURRRRRRRRUUo..",
  "..oURRSSSSSSRRuo..",
  "..oUSSSSSSSSSSuo..",
  "..oSSGGGGGGGGSko..",
  "..oSGeGGGGGGeGko..",
  "..oSSSSSSSSSSSko..",
  "...oSSSSSSSSSko...",
  "....oSSSSSSko.....",
  "..oHHHHHHHHHHHHo..",
  "..oHHHHDDDDHHHHo..",
  "..oHHhHHHHHHhHHo..",
  "..oHHHHHHHHHHHHo..",
  "..oHHHHPPPPHHHHo..",
  "..oHHHHPPPPHHHHo..",
  "..ohHHHHHHHHHHho..",
  "..oHHHHHHHHHHHHo..",
  "...oJJJo..oJJJo...",
  "...oJJJo..oJJJo...",
  "...oBBBo..oBBBo...",
  "...ooooo..ooooo...",
];
const DDAKKAK_P = {
  o: "#10101a", U: "#7a828c", u: "#5f666e", L: "#9aa1aa", R: "#5a3a22",
  S: "#e7b98a", k: "#c99a6e", e: "#10101a", G: "#bfe6f0",
  H: "#5f656d", h: "#4b5059", D: "#2b2f36", P: "#51565e", J: "#3a3d44", B: "#26262c",
};

// 봉우리 — 방울 비니 + 주황 패딩조끼 + 지퍼(떡 벌어진 실루엣, HD)
const BONGWOORI = [
  ".......oPo........",
  "....ooMMMMMMoo....",
  "...oMMMMMMMMMMo...",
  "..oMMmMMMMMMmMMo..",
  "..oMMMMMMMMMMMMo..",
  "..oSSSSSSSSSSSSo..",
  "..oSSeSSSSeSSkko..",
  "..oSSSSSSSSSSkko..",
  "..oSSSSSSSSSSkko..",
  "...oSSSSSSSSko....",
  "....oSSSSSSko.....",
  ".oVVVVVVVVVVVVVVo.",
  ".oVVVVVVzzVVVVVVo.",
  ".oVVVVVVzzVVVVVVo.",
  ".oVvVVVVzzVVVVvVo.",
  ".oVVVVVVzzVVVVVVo.",
  ".oVVVVVVVVVVVVVVo.",
  "..oAAAAAAAAAAAAo..",
  "..oAAAAAAAAAAAAo..",
  "...oLLLo..oLLLo...",
  "...oLLLo..oLLLo...",
  "...oBBBo..oBBBo...",
  "...ooooo..ooooo...",
];
const BONGWOORI_P = {
  o: "#10101a", P: "#e8e4d8", M: "#3a7a4a", m: "#2d5f38", S: "#e7b98a", k: "#c99a6e",
  e: "#10101a", V: "#d07f30", v: "#a8601f", z: "#7a4a1a", A: "#6a7a8a", L: "#4a5540", B: "#3a2a1a",
};

// 나태한 — 새카만 롱패딩으로 뒤룩뒤룩 둥근 덩치 + 슬리퍼 + 졸린 눈 (HD)
const NATAEHAN = [
  "......oooooo......",
  ".....oDDDDDDo.....",
  "....oDDFFFFDDo....",
  "...oDDFFFFFFDDo...",
  "...oDFeFFFFeFDo...",
  "...oDDFFFFFFDDo...",
  "...oDDDDDDDDDDo...",
  ".oDDDDDDDDDDDDDDo.",
  "oDDDDDDDDDDDDDDDDo",
  "oDDddDDDDDDDDddDDo".slice(0, 18),
  "oDDDDDDDDDDDDDDDDo",
  "oDDddDDDDDDDDddDDo".slice(0, 18),
  "oDDDDDDDDDDDDDDDDo",
  "oDDDDDDDDDDDDDDDDo",
  ".oDDDDDDDDDDDDDDo.",
  ".oDDDDDDDDDDDDDDo.",
  "..oDDDDDDDDDDDDo..",
  "..oDDDDDDDDDDDDo..",
  "...oDDDDDDDDDDo...",
  "...oDDDDDDDDDDo...",
  "....oDDo..oDDo....",
  "....oDDo..oDDo....",
  "...oPPPo..oPPPo...",
  "...ooooo..ooooo...",
];
const NATAEHAN_P = { o: "#10101a", D: "#20202a", d: "#14141a", F: "#d6c2a4", e: "#6a6256", P: "#c05a6a" };

// 힐러리 — 포니테일 + 블라우스 + A라인 치마 + 하이힐(날씬한 실루엣, HD)
const HILLARY = [
  "......oooooo......",
  ".....oRRRRRRo.....",
  "....oRLLRRRRo.....",
  "...oRRRRRRRRRo....",
  "..oRRSSSSSSRRo.RR.",
  "..oRSSSSSSSSRo.RR.",
  "..oSSeSSSSeSSko.R.",
  "..oSSSSSSSSSSko...",
  "..oSSSppppSSko....",
  "...oSSSSSSSko.....",
  "....oSSSSSko......",
  "..oWWWWWWWWWWWWo..",
  "..oWWWWWWWWWWWWo..",
  "..oWWWwWWWWwWWWo..",
  "..oWWWWWWWWWWWWo..",
  "...oWWWWWWWWWWo...",
  "....oKKKKKKKKo....",
  "...oKKKKKKKKKKo...",
  "...oKKKKKKKKKKo...",
  "....oSSo..oSSo....",
  "....oSSo..oSSo....",
  "....oHHo..oHHo....",
  ".....oo....oo.....",
];
const HILLARY_P = {
  o: "#10101a", R: "#6a4a2a", L: "#8a6a44", S: "#e7b98a", k: "#c99a6e",
  e: "#10101a", p: "#cf4a52", W: "#ece2cc", w: "#d2c8b0", K: "#3a3342", H: "#d14b7a",
};

const PLAYER_SPRITES: Record<string, { grid: string[]; palette: Record<string, string> }> = {
  gabal:      { grid: GABAL, palette: GABAL_P },
  gabal_bald: { grid: GABAL_BALD, palette: GABAL_BALD_P },
  ddakkak:   { grid: DDAKKAK, palette: DDAKKAK_P },
  bongwoori: { grid: BONGWOORI, palette: BONGWOORI_P },
  nataehan:  { grid: NATAEHAN, palette: NATAEHAN_P },
  hillary:   { grid: HILLARY, palette: HILLARY_P },
};

// ── 투사체(풀컬러). 순서 = weapons.ts PROJ ──────────────────────────────
const P_TOUPEE = ["..kkkk....", ".kkkkkkk..", "kkhhkkkkk.", "kkkkkkkkkk", "kkkkkkkkkk", ".kkkkkkkk.", "..kkkkkk..", "...kkkk..."];
const P_KEYCAP = [
  "oooooooooo", "otttttttto", "otccccccco", "otcLLLLcco", "otcLccLcco",
  "otcLLLLcco", "otccccccco", "otssssssso", "osssssssso", "oooooooooo",
];
const P_SPEAR = [ // 등산 지팡이(트레킹폴): 손목끈 고리 + 코르크 그립 + 샤프트 + 스노우 바스켓 + 뾰족한 팁
  "..LL...............",
  ".L..L..............",
  "ppppmmmmmmmmm.b.t..",
  "ppppmmmmmmmmmbbbttt",
  "ppppmmmmmmmmm.b.t..",
  ".L..L..............",
  "..LL...............",
];
const P_SLIPPER = [ // 쪼리(플립플롭): 바닥창 + Y자 끈
  ".bbbbbbbb.",
  "bbbbbbbbbb",
  "bbbbrrbbbb",
  "bbbrbbrbbb",
  "bbrbbbbrbb",
  "bbbbbbbbbb",
  ".bbbbbbbb.",
];
const P_AMERICANO = ["...r....", "...r....", ".wwwww..", ".gcccg..", ".gcccg..", ".gcccg..", ".gcccg..", ".gcccg..", "..ggg...", "........"];
const P_HIGHHEEL = [
  "......ttt...", "...tthhhhht.", ".tthhhhhhht.", "thhhhhhhht..",
  "ohhhhhho....", "osssssso....", ".....oo.....", ".....ho.....",
  ".....ho.....", ".....hoo....",
];
const PROJ_GRIDS = [P_TOUPEE, P_KEYCAP, P_SPEAR, P_SLIPPER, P_AMERICANO, P_HIGHHEEL];
const PROJ_PALETTES: Record<string, string>[] = [
  { k: "#17171f", h: "#3a3a48" },
  { o: "#202028", t: "#e8e4d8", c: "#c8c4b8", L: "#4a4a56", s: "#9a968c" }, // 키캡
  { L: "#5a4a3a", p: "#8a5a2a", m: "#c0c8d0", b: "#e05a2a", t: "#eaf2fa" }, // 등산 지팡이
  { b: "#2a6ad0", r: "#ff5a86" },                             // 쪼리
  { g: "#cfe6ee", c: "#5a3a1e", w: "#ffffff", r: "#e0556a" },
  { o: "#2a2028", t: "#ffb3d0", h: "#e05a86", s: "#3a2a30" }, // 하이힐
];

// ── 레벨업 패시브 아이콘(12x12 도트) — 이모지 대신 ─────────────────────
const UI_ICONS: Record<string, { g: string[]; p: Record<string, string> }> = {
  caffeine: { g: ["............", "...t..t.....", "..t..t......", "............", ".oooooooo...", ".oWWWWWWo.oo", ".oWccccWo.o.", ".oWccccWo.o.", ".oWWWWWWoo..", ".oooooooo...", "...oooo.....", "............"], p: { o: "#2a1c14", W: "#efe7d8", c: "#6b3f1e", t: "#bfe6f0" } },
  overtime: { g: ["............", "...oooooo...", "..oGGGGGGo..", "..oGyyyyGo..", "..oGyWWyGo..", "..oGyWWyGo..", "..oGyyyyGo..", "..oGGGGGGo..", "...oooooo...", "....oooo....", "............", "............"], p: { o: "#17331f", G: "#3fae6a", y: "#2a7a48", W: "#ffe27a" } },
  alarm: { g: ["..o......o..", ".oBo....oBo.", "..ooRRRRoo..", ".oRRRRRRRRo.", "oRRWWWWWWRRo", "oRRWWHHWWRRo", "oRRWWHHWWRRo", "oRRWWWWWWRRo", ".oRRRRRRRRo.", "..oRRRRRRo..", "...oL..Lo...", "............"], p: { o: "#2a0e10", B: "#e0b030", R: "#d84038", W: "#f0ece0", H: "#2a2028", L: "#3a2a2a" } },
  macro: { g: ["............", "oooooooooooo", "okokokokokoo", "oooooooooooo", "okokokokokoo", "oooooooooooo", "okkokkokkooo", "oooooooooooo", "............", "............", "............", "............"], p: { o: "#2a2a30", k: "#c8c4b8" } },
  transfer: { g: ["............", "..oooooooo..", ".oWWWWWWWWo.", ".oWbbbbbbWo.", ".oWbWbbWbWo.", ".oWbbbbbbWo.", ".oWWWWWWWWo.", ".oo.oooo.oo.", ".o.o.oo.o.o.", "............", "............", "............"], p: { o: "#17222e", W: "#46c8e6", b: "#153040" } },
  corpcard: { g: ["............", "............", ".oooooooooo.", ".oNNNNNNNNo.", ".oNNNNNNNNo.", ".oyyyyyyyyo.", ".oNNNNNNNNo.", ".oNNWWWWNNo.", ".oooooooooo.", "............", "............", "............"], p: { o: "#101620", N: "#394174", y: "#ffcf3f", W: "#cfd6e6" } },
  payslip: { g: ["...oooooo...", "..oWWWWWWo..", "..oWHHHHWo..", "..oWWWWWWo..", "..oWHHHHWo..", "..oWWWWWWo..", "..oWHHHWWo..", "..oWWWWWWo..", "..oWHHHHWo..", "..oWWWWWWo..", "...oooooo...", "............"], p: { o: "#2a2a30", W: "#ece9dd", H: "#8a8a92" } },
  magnet: { g: ["............", ".oo....oo...", ".oRo..oRo...", ".oRo..oRo...", ".oRo..oRo...", ".oRoooRo....", ".oRRRRRo....", ".ooRRRoo....", "..ooooo.....", "..oWW.WWo...", "............", "............"], p: { o: "#201014", R: "#d84038", W: "#cfd6e6" } },
  espresso: { g: ["......oo....", ".....oYo....", "....oYo.....", "...oYo......", "..oYYYYo....", "....oYo.....", "...oYo......", "..oYo.......", ".oYo........", ".oo.........", "............", "............"], p: { o: "#3a2a00", Y: "#ffd23f" } },
};
const uiIconCache: Record<string, string> = {};
export function uiIconUrl(id: string): string {
  if (uiIconCache[id]) return uiIconCache[id];
  const def = UI_ICONS[id] ?? UI_ICONS.caffeine;
  return (uiIconCache[id] = pixels(def.g, def.p).url);
}

// ── 가산 글로우 ────────────────────────────────────────────────────────
function glowTexture(): THREE.Texture {
  const s = 64;
  const c = document.createElement("canvas");
  c.width = c.height = s;
  const ctx = c.getContext("2d")!;
  const g = ctx.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
  g.addColorStop(0, "rgba(255,255,255,1)");
  g.addColorStop(0.3, "rgba(255,255,255,0.9)");
  g.addColorStop(0.6, "rgba(255,255,255,0.3)");
  g.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = g; ctx.fillRect(0, 0, s, s);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// ── 공개 캐시 ───────────────────────────────────────────────────────────
const enemyCache: (Sprite | undefined)[] = [];
const enemyMaskCache: (Sprite | undefined)[] = [];
export function enemySprite(type: number): Sprite {
  const i = Math.min(type, ENEMY_GRIDS.length - 1);
  return (enemyCache[i] ??= pixels(ENEMY_GRIDS[i], ENEMY_PALETTES[i]));
}
export function enemyMask(type: number): Sprite {
  const i = Math.min(type, ENEMY_GRIDS.length - 1);
  return (enemyMaskCache[i] ??= whiteMask(ENEMY_GRIDS[i], ENEMY_PALETTES[i]));
}

const bossCache: (Sprite | undefined)[] = [];
const bossMaskCache: (Sprite | undefined)[] = [];
export function bossSprite(kind: number): Sprite {
  const i = Math.min(kind, BOSS_GRIDS.length - 1);
  return (bossCache[i] ??= pixels(BOSS_GRIDS[i], BOSS_PALETTES[i]));
}
export function bossMask(kind: number): Sprite {
  const i = Math.min(kind, BOSS_GRIDS.length - 1);
  return (bossMaskCache[i] ??= whiteMask(BOSS_GRIDS[i], BOSS_PALETTES[i]));
}

const projCache: (Sprite | undefined)[] = [];
export function projectileSprite(kind: number): Sprite {
  const i = Math.min(kind, PROJ_GRIDS.length - 1);
  return (projCache[i] ??= pixels(PROJ_GRIDS[i], PROJ_PALETTES[i]));
}
export const projectileKinds = PROJ_GRIDS.length;

const playerCache: Record<string, Sprite> = {};
export function playerSprite(charId: string): Sprite {
  const d = PLAYER_SPRITES[charId] ?? PLAYER_SPRITES.gabal;
  return (playerCache[charId] ??= pixels(d.grid, d.palette));
}

let _glow: THREE.Texture;
export function glowTex(): THREE.Texture { return (_glow ??= glowTexture()); }
