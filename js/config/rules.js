export const MIN_MS = 60 * 1000;
export const HOUR_MS = 60 * MIN_MS;
export const DAY_MS = 24 * HOUR_MS;
export const JST_OFFSET_MS = 9 * HOUR_MS;

// ===== 食事ルール =====
export const FEED_COOLDOWN_MS = 5 * HOUR_MS; // 最速5時間間隔
export const FEED_MAX_PER_24H = 3; // 直近24時間で最大3回
export const STARVE_DEATH_MS = 24 * HOUR_MS; // 最終食事(未食なら誕生)から24時間で死亡

export const FOOD_PREF_TABLE = {
  like: { label: "好物", durationMs: 1 * MIN_MS, statGain: 5 },
  normal: { label: "普通", durationMs: 2 * MIN_MS, statGain: 3 },
  dislike: { label: "嫌い", durationMs: 3 * MIN_MS, statGain: 1 },
};

export const FOODS = {
  apple: {
    id: "apple",
    name: "リンゴ",
    image: "./assets/images/foods/apple.png",
  },
  meat: {
    id: "meat",
    name: "肉",
    image: "./assets/images/foods/meat.png",
  },
  cake: {
    id: "cake",
    name: "ケーキ",
    image: "./assets/images/foods/cake.png",
  },
  beer: {
    id: "beer",
    name: "ビール",
    image: "./assets/images/foods/beer.png",
  },
};

export const STAT_KEYS = ["physAtk", "physDef", "specAtk", "specDef", "spd"];

// ===== うんこルール =====
export const POOP_INTERVAL_MIN_MS = 90 * MIN_MS;
export const POOP_INTERVAL_MAX_MS = 120 * MIN_MS;
export const POOP_PENALTY_THRESHOLD = 3; // 3個目以降、1個増えるごとにランダムステ-1
export const POOP_DEATH_COUNT = 10; // 同時10個到達で死亡

// ===== 睡眠ルール =====
export const DEFAULT_SLEEP_WINDOW = {
  startHourJst: 22,
  endHourJst: 24, // 24:00 (=翌日0:00) に強制睡眠
  durationMs: 7 * HOUR_MS,
};

// ===== 冒険・進化・牧場ルール =====
export const ADVENTURE_DURATION_MS = 1 * HOUR_MS; // テスト用に1時間へ変更
export const ADVENTURE_MAX_PER_CYCLE = 2; // 24時間サイクルごとに2回まで
export const RANCH_MOVE_AGE_MS = 72 * HOUR_MS; // 72時間経過で牧場送り

export const ADVENTURES = {
  forest: { id: "forest", name: "森", enabled: true },
  sea: { id: "sea", name: "海", enabled: false },
  volcano: { id: "volcano", name: "火山", enabled: false },
};

export const RANCHES = {
  forest: {
    id: "forest",
    name: "森の牧場",
    image: "./assets/images/ranches/ranch_forest.png",
    enabled: true,
  },
  sea: {
    id: "sea",
    name: "海の牧場",
    image: null,
    enabled: false,
  },
  volcano: {
    id: "volcano",
    name: "火山の牧場",
    image: null,
    enabled: false,
  },
};

export const UI_IMAGES = {
  poop: "./assets/images/ui/unko.png",
  tombstone: "./assets/images/ui/tombstone.png",
  silhouette: "./assets/images/ui/silhouette.png",
  defaultNest: "./assets/images/nests/nest001.png",
};

// ===== 図鑑・進化データ（テスト対象: 1 -> 7 -> 42 -> 259） =====
export const SPECIES_DATA = {
  1: {
    dexNo: 1,
    id: "mirumon001",
    name: "ミルン",
    image: "./assets/images/mirumon/mirumon001.png",
    nestImage: "./assets/images/nests/nest001.png",
    sleepWindow: { ...DEFAULT_SLEEP_WINDOW },
    habitats: ["forest"],
    evolveRequirements: [
      { adventures: { forest: 2 }, nextDexNo: 7 },
    ],
    evolutionText: "",
    evolutionStatGain: null,
  },
  7: {
    dexNo: 7,
    id: "mirumon007",
    name: "ボクリ",
    image: "./assets/images/mirumon/mirumon007.png",
    nestImage: "./assets/images/nests/nest001.png",
    sleepWindow: { ...DEFAULT_SLEEP_WINDOW },
    habitats: ["forest"],
    evolveRequirements: [
      { adventures: { forest: 2 }, nextDexNo: 42 },
    ],
    evolutionText: "ミルンから森×2で進化",
    evolutionStatGain: {
      physAtk: 15,
      physDef: 15,
      specAtk: 15,
      specDef: 15,
      spd: 15,
    },
  },
  42: {
    dexNo: 42,
    id: "mirumon042",
    name: "エベレスト",
    image: "./assets/images/mirumon/mirumon042.png",
    nestImage: "./assets/images/nests/nest001.png",
    sleepWindow: { ...DEFAULT_SLEEP_WINDOW },
    habitats: ["forest"],
    evolveRequirements: [
      { adventures: { forest: 2 }, nextDexNo: 259 },
    ],
    evolutionText: "ボクリから森×2で進化",
    evolutionStatGain: {
      physAtk: 15,
      physDef: 15,
      specAtk: 15,
      specDef: 15,
      spd: 15,
    },
  },
  259: {
    dexNo: 259,
    id: "mirumon259",
    name: "フォーティーナイナー",
    image: "./assets/images/mirumon/mirumon259.png",
    nestImage: "./assets/images/nests/nest001.png",
    sleepWindow: { ...DEFAULT_SLEEP_WINDOW },
    habitats: ["forest"],
    evolveRequirements: [],
    evolutionText: "エベレストから森×2で進化",
    evolutionStatGain: {
      physAtk: 15,
      physDef: 15,
      specAtk: 15,
      specDef: 15,
      spd: 15,
    },
  },
};

function shuffleArray(list) {
  const arr = [...list];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

/** 全食べ物から好物1・嫌い1・残り普通をランダム割り当て */
export function rollFoodPreferences() {
  const keys = Object.keys(FOODS);
  const shuffled = shuffleArray(keys);
  const prefs = {};

  shuffled.forEach((foodId, idx) => {
    if (idx === 0) {
      prefs[foodId] = "like";
    } else if (idx === 1) {
      prefs[foodId] = "dislike";
    } else {
      prefs[foodId] = "normal";
    }
  });

  return prefs;
}

export function rollFoodPreference() {
  const keys = Object.keys(FOOD_PREF_TABLE);
  return keys[Math.floor(Math.random() * keys.length)];
}

export function rollPoopIntervalMs() {
  const span = POOP_INTERVAL_MAX_MS - POOP_INTERVAL_MIN_MS;
  return POOP_INTERVAL_MIN_MS + Math.floor(Math.random() * (span + 1));
}

export function createInitialMirumon(nowMs = Date.now()) {
  const species = SPECIES_DATA[1];
  return {
    id: crypto.randomUUID ? crypto.randomUUID() : String(nowMs),
    dexNo: species.dexNo,
    speciesId: species.id,
    name: species.name,
    stage: 0,
    image: species.image,
    nestImage: species.nestImage,
    bornAtMs: nowMs,
    stats: {
      physAtk: 10,
      physDef: 10,
      specAtk: 10,
      specDef: 10,
      spd: 10,
    },
    // 食事管理（誕生時に好物1・嫌い1・残り普通を確定）
    foodPreferences: rollFoodPreferences(),
    activeMeal: null, // { foodId, preference, startedAtMs, endsAtMs }
    feedHistoryMs: [], // 完食時刻の配列
    lastFedAtMs: null,
    // うんこ管理
    poopCount: 0,
    nextPoopAtMs: nowMs + rollPoopIntervalMs(),
    // 睡眠管理
    sleepState: null, // { startedAtMs, wakeAtMs, forced }
    pendingForcedSleep: false,
    lastForcedSleepDateKey: null,
    // 冒険・サイクル管理
    activeAdventure: null, // { area, startedAtMs, endsAtMs }
    cycleIndex: 0, // 0: 0~24h, 1: 24~48h, 2: 48~72h
    cycleAdventureLog: [], // 現在サイクルの冒険先履歴 例: ["forest", "forest"]
    // 状態フラグ
    isDead: false,
    deathReason: null, // "starve" | "poop"
    movedToRanch: false,
    lastTickAtMs: nowMs,
  };
}
