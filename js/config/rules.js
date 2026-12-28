export const HOUR_MS = 60 * 60 * 1000;
export const FEED_COOLDOWN_MS = 8 * HOUR_MS; // 8時間に1回

// 後から変更できる仮置き（上昇幅は未確定のため暫定値）
export const FEED_STAT_GAIN = {
  physAtk: 0,
  physDef: 0,
  specAtk: 0,
  specDef: 0,
  spd: 0,
};

export const STARTER_MIRUMON = {
  speciesId: "mirumon001",
  name: "ミルン",
  stage: 0,
  image: "./assets/images/mirumon/mirumon001.png",
  stats: {
    physAtk: 10,
    physDef: 10,
    specAtk: 10,
    specDef: 10,
    spd: 10,
  },
  lastFedAtMs: null,
};

export function createInitialMirumon(nowMs = Date.now()) {
  return {
    id: crypto.randomUUID ? crypto.randomUUID() : String(nowMs),
    speciesId: STARTER_MIRUMON.speciesId,
    name: STARTER_MIRUMON.name,
    stage: STARTER_MIRUMON.stage,
    image: STARTER_MIRUMON.image,
    bornAtMs: nowMs,
    stats: { ...STARTER_MIRUMON.stats },
    lastFedAtMs: STARTER_MIRUMON.lastFedAtMs,
  };
}
