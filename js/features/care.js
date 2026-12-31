import {
  DAY_MS,
  FEED_COOLDOWN_MS,
  FEED_MAX_PER_24H,
  FOOD_PREF_TABLE,
  ADVENTURES,
  ADVENTURE_DURATION_MS,
  ADVENTURE_MAX_PER_CYCLE,
  SPECIES_DATA,
  rollFoodPreference,
  createInitialMirumon,
} from "../config/rules.js";
import { isInSleepWindow } from "../core/time.js";

/** 食事が可能か判定（最速5時間 & 直近24時間で最大3回） */
export function getFeedStatus(mirumon, nowMs = Date.now()) {
  if (!mirumon || mirumon.isDead || mirumon.movedToRanch) {
    return { canFeed: false, reason: "食事できません", remainingMs: 0 };
  }
  if (mirumon.activeMeal) {
    return {
      canFeed: false,
      reason: "食事中",
      remainingMs: Math.max(0, mirumon.activeMeal.endsAtMs - nowMs),
    };
  }
  if (mirumon.activeAdventure) {
    return { canFeed: false, reason: "冒険中", remainingMs: 0 };
  }
  if (mirumon.sleepState) {
    return { canFeed: false, reason: "睡眠中", remainingMs: 0 };
  }

  // 直近24時間の完食履歴
  const recentFeeds = (mirumon.feedHistoryMs || []).filter(
    (t) => nowMs - t < DAY_MS
  );
  if (recentFeeds.length >= FEED_MAX_PER_24H) {
    const oldest = Math.min(...recentFeeds);
    return {
      canFeed: false,
      reason: "24時間で3回上限",
      remainingMs: Math.max(0, oldest + DAY_MS - nowMs),
    };
  }

  // 最速5時間クールダウン
  if (mirumon.lastFedAtMs) {
    const nextFeedAt = mirumon.lastFedAtMs + FEED_COOLDOWN_MS;
    if (nowMs < nextFeedAt) {
      return {
        canFeed: false,
        reason: "クールダウン中",
        remainingMs: nextFeedAt - nowMs,
      };
    }
  }

  return { canFeed: true, reason: "", remainingMs: 0 };
}

/** 睡眠が可能か判定 */
export function getSleepStatus(mirumon, nowMs = Date.now()) {
  if (!mirumon || mirumon.isDead || mirumon.movedToRanch) {
    return { canSleep: false, reason: "就寝できません" };
  }
  if (mirumon.sleepState) {
    return { canSleep: false, reason: "睡眠中" };
  }
  if (mirumon.activeAdventure || mirumon.activeMeal) {
    return { canSleep: false, reason: "行動中" };
  }
  if (!isInSleepWindow(mirumon, nowMs)) {
    return { canSleep: false, reason: "就寝時間外" };
  }
  return { canSleep: true, reason: "" };
}

/** 冒険が可能か判定 */
export function getAdventureStatus(mirumon) {
  if (!mirumon || mirumon.isDead || mirumon.movedToRanch) {
    return { canAdventure: false, reason: "冒険できません" };
  }
  if (mirumon.activeAdventure) {
    return { canAdventure: false, reason: "冒険中" };
  }
  if (mirumon.activeMeal) {
    return { canAdventure: false, reason: "食事中" };
  }
  if (mirumon.sleepState) {
    return { canAdventure: false, reason: "睡眠中" };
  }
  const doneCount = (mirumon.cycleAdventureLog || []).length;
  if (doneCount >= ADVENTURE_MAX_PER_CYCLE) {
    return { canAdventure: false, reason: "この24時間は上限(2回)" };
  }
  return { canAdventure: true, reason: "" };
}

/** 食事を与える（まずはリンゴ固定） */
export function startFeeding(mirumon, foodId = "apple", nowMs = Date.now()) {
  const m = structuredClone(mirumon);
  const status = getFeedStatus(m, nowMs);
  if (!status.canFeed) {
    throw new Error(status.reason || "今は食事を与えられません。");
  }

  const prefs = m.foodPreferences || {};
  const prefKey = prefs[foodId] || rollFoodPreference();
  const pref = FOOD_PREF_TABLE[prefKey] || FOOD_PREF_TABLE.normal;

  m.foodPreferences = { ...prefs, [foodId]: prefKey };
  m.activeMeal = {
    foodId,
    preference: prefKey,
    startedAtMs: nowMs,
    endsAtMs: nowMs + pref.durationMs,
  };
  return m;
}

/** うんこを全部まとめて掃除する */
export function cleanAllPoop(mirumon) {
  const m = structuredClone(mirumon);
  m.poopCount = 0;
  return m;
}

/** 手動で寝かしつける */
export function startSleeping(mirumon, nowMs = Date.now()) {
  const m = structuredClone(mirumon);
  const status = getSleepStatus(m, nowMs);
  if (!status.canSleep) {
    throw new Error(status.reason || "今は寝かせられません。");
  }
  const species = SPECIES_DATA[m.dexNo] || SPECIES_DATA[1];
  m.sleepState = {
    startedAtMs: nowMs,
    wakeAtMs: nowMs + species.sleepWindow.durationMs,
    forced: false,
  };
  m.pendingForcedSleep = false;
  return m;
}

/** 冒険に出発させる */
export function startAdventure(mirumon, area = "forest", nowMs = Date.now()) {
  const m = structuredClone(mirumon);
  const areaConfig = ADVENTURES[area];
  if (!areaConfig || areaConfig.enabled === false) {
    throw new Error("このエリアにはまだ冒険に行けません。");
  }
  const status = getAdventureStatus(m);
  if (!status.canAdventure) {
    throw new Error(status.reason || "今は冒険に出発できません。");
  }
  m.activeAdventure = {
    area,
    startedAtMs: nowMs,
    endsAtMs: nowMs + ADVENTURE_DURATION_MS,
  };
  return m;
}

/** 死亡後・牧場送り後にミルンから育て直す */
export function restartWithMirun(nowMs = Date.now()) {
  return createInitialMirumon(nowMs);
}
