import {
  DAY_MS,
  JST_OFFSET_MS,
  FOOD_PREF_TABLE,
  POOP_PENALTY_THRESHOLD,
  POOP_DEATH_COUNT,
  STARVE_DEATH_MS,
  RANCH_MOVE_AGE_MS,
  SPECIES_DATA,
  STAT_KEYS,
  rollPoopIntervalMs,
} from "../config/rules.js";

/** ミリ秒を「H:MM:SS」または「MM:SS」に変換 */
export function formatRemaining(ms) {
  const safe = Math.max(0, Math.ceil(ms / 1000));
  const h = Math.floor(safe / 3600);
  const m = Math.floor((safe % 3600) / 60);
  const s = safe % 60;
  const pad = (n) => String(n).padStart(2, "0");
  return h > 0 ? `${h}:${pad(m)}:${pad(s)}` : `${pad(m)}:${pad(s)}`;
}

/** 任意のUTCタイムスタンプから JST の日付キー (YYYY-MM-DD) と時刻情報を返す */
export function getJstParts(ms = Date.now()) {
  const d = new Date(ms + JST_OFFSET_MS);
  const year = d.getUTCFullYear();
  const month = String(d.getUTCMonth() + 1).padStart(2, "0");
  const day = String(d.getUTCDate()).padStart(2, "0");
  return {
    dateKey: `${year}-${month}-${day}`,
    hour: d.getUTCHours(),
    minute: d.getUTCMinutes(),
  };
}

/** 現在時刻が就寝可能ウィンドウ内（デフォルト 22:00〜23:59 JST）か */
export function isInSleepWindow(mirumon, nowMs = Date.now()) {
  const species = SPECIES_DATA[mirumon.dexNo] || SPECIES_DATA[1];
  const { startHourJst, endHourJst } = species.sleepWindow;
  const { hour } = getJstParts(nowMs);
  if (startHourJst < endHourJst) {
    return hour >= startHourJst && hour < endHourJst;
  }
  // 日をまたぐ夜行性・変則睡眠対応
  return hour >= startHourJst || hour < endHourJst;
}

/** ランダムな1ステータスに delta を加算（下限0） */
export function applyRandomStatDelta(stats, delta) {
  const key = STAT_KEYS[Math.floor(Math.random() * STAT_KEYS.length)];
  stats[key] = Math.max(0, (stats[key] ?? 10) + delta);
  return key;
}

/** 進化先ごとの固有ステータス上昇幅を適用する */
export function applyEvolutionStats(stats, nextDexNo) {
  const gains = SPECIES_DATA[nextDexNo]?.evolutionStatGain || {};
  const nextStats = { ...stats };
  for (const key of STAT_KEYS) {
    nextStats[key] = Math.max(0, (nextStats[key] ?? 10) + (gains[key] ?? 0));
  }
  return nextStats;
}

/** 2つの区間 [aStart, aEnd] と [bStart, bEnd] が重なっているか */
function overlaps(aStart, aEnd, bStart, bEnd) {
  return aStart < bEnd && bStart < aEnd;
}

/** 冒険ログが進化条件（adventures: { [area]: count }）を満たすか */
function matchesEvolutionRequirement(cycleAdventureLog, req) {
  const adventures = req?.adventures;
  if (!adventures || typeof adventures !== "object") return false;

  const counts = {};
  for (const area of cycleAdventureLog || []) {
    counts[area] = (counts[area] || 0) + 1;
  }

  return Object.entries(adventures).every(([area, requiredCount]) => {
    return (counts[area] || 0) >= requiredCount;
  });
}

/**
 * 経過時間に応じてミルモンの状態を更新する
 * - 完食処理 & ステータス反映
 * - 冒険完了処理
 * - 起床処理 & 強制睡眠の遅延発動
 * - うんこ発生（睡眠中・冒険中を除外） & 3個目以降のペナルティ
 * - 24時間サイクル進化判定 / 72時間牧場送り
 * - 死亡判定（うんこ10個 / 24時間食事なし）
 */
export function syncMirumonState(rawMirumon, nowMs = Date.now()) {
  const m = structuredClone(rawMirumon);
  const events = [];

  if (m.isDead || m.movedToRanch) {
    return { mirumon: m, events, evolvedToDexNo: null, shouldMoveToRanch: false };
  }

  let evolvedToDexNo = null;
  let shouldMoveToRanch = false;
  const species = SPECIES_DATA[m.dexNo] || SPECIES_DATA[1];
  const pauseRanges = [];

  // 1. 食事の完食判定
  if (m.activeMeal && nowMs >= m.activeMeal.endsAtMs) {
    const pref = FOOD_PREF_TABLE[m.activeMeal.preference] || FOOD_PREF_TABLE.normal;
    const boostedKey = applyRandomStatDelta(m.stats, pref.statGain);
    const finishedAt = m.activeMeal.endsAtMs;
    m.feedHistoryMs = [...(m.feedHistoryMs || []), finishedAt].filter(
      (t) => finishedAt - t <= DAY_MS * 2
    );
    m.lastFedAtMs = finishedAt;
    m.activeMeal = null;
    events.push(`食事完了（${boostedKey} +${pref.statGain}）`);
  }

  // 2. 冒険の完了判定
  if (m.activeAdventure) {
    const advEnd = Math.min(m.activeAdventure.endsAtMs, nowMs);
    pauseRanges.push([m.activeAdventure.startedAtMs, advEnd]);
    if (nowMs >= m.activeAdventure.endsAtMs) {
      const area = m.activeAdventure.area;
      m.cycleAdventureLog = [...(m.cycleAdventureLog || []), area];
      m.activeAdventure = null;
      events.push("冒険から帰還しました");
    }
  }

  // 3. 睡眠の起床判定
  if (m.sleepState) {
    const sleepEnd = Math.min(m.sleepState.wakeAtMs, nowMs);
    pauseRanges.push([m.sleepState.startedAtMs, sleepEnd]);
    if (nowMs >= m.sleepState.wakeAtMs) {
      m.sleepState = null;
      events.push("目を覚ましました");
    }
  }

  // 4. 強制睡眠のチェック（24:00 JSTを過ぎた時点で未就寝なら予約→食事・冒険完了後に発動）
  const jst = getJstParts(nowMs);
  if (!m.sleepState && !isInSleepWindow(m, nowMs) && m.lastForcedSleepDateKey !== jst.dateKey) {
    const prevHour = jst.hour;
    if (prevHour >= 0 && prevHour < 6) {
      m.pendingForcedSleep = true;
      m.lastForcedSleepDateKey = jst.dateKey;
    }
  }

  if (m.pendingForcedSleep && !m.activeMeal && !m.activeAdventure && !m.sleepState) {
    const duration = species.sleepWindow.durationMs;
    m.sleepState = {
      startedAtMs: nowMs,
      wakeAtMs: nowMs + duration,
      forced: true,
    };
    m.pendingForcedSleep = false;
    events.push("強制睡眠に入りました");
  }

  // 5. うんこ発生処理（睡眠中・冒険中に重なるタイミングはスキップ）
  if (!m.nextPoopAtMs) {
    m.nextPoopAtMs = nowMs + rollPoopIntervalMs();
  }
  while (nowMs >= m.nextPoopAtMs) {
    const t = m.nextPoopAtMs;
    const isPaused = pauseRanges.some(([s, e]) => overlaps(t, t + 1, s, e));
    if (!isPaused) {
      m.poopCount = (m.poopCount || 0) + 1;
      if (m.poopCount >= POOP_PENALTY_THRESHOLD) {
        applyRandomStatDelta(m.stats, -1);
        events.push(`うんこが${m.poopCount}個になりステータスが1下がりました`);
      }
      if (m.poopCount >= POOP_DEATH_COUNT) {
        m.isDead = true;
        m.deathReason = "poop";
        events.push("うんこが10個溜まり死亡しました");
        break;
      }
    }
    m.nextPoopAtMs = t + rollPoopIntervalMs();
  }

  // 6. 空腹による死亡判定（誕生から or 最終食事から24時間）
  if (!m.isDead) {
    const lastEatBase = m.lastFedAtMs ?? m.bornAtMs;
    if (nowMs - lastEatBase >= STARVE_DEATH_MS) {
      m.isDead = true;
      m.deathReason = "starve";
      events.push("24時間食事をとれず死亡しました");
    }
  }

  // 7. 24時間サイクルの進化判定
  if (!m.isDead) {
    const ageMs = nowMs - m.bornAtMs;
    const expectedCycle = Math.floor(ageMs / DAY_MS);

    if (expectedCycle > (m.cycleIndex ?? 0)) {
      const currentSpecies = SPECIES_DATA[m.dexNo];
      const requirements = currentSpecies?.evolveRequirements || [];
      const matchedReq = requirements.find((req) =>
        matchesEvolutionRequirement(m.cycleAdventureLog, req)
      );

      if (matchedReq && SPECIES_DATA[matchedReq.nextDexNo]) {
        const next = SPECIES_DATA[matchedReq.nextDexNo];
        m.stats = applyEvolutionStats(m.stats, next.dexNo);
        m.dexNo = next.dexNo;
        m.speciesId = next.id;
        m.name = next.name;
        m.stage = (m.stage ?? 0) + 1;
        m.image = next.image;
        m.nestImage = next.nestImage;
        evolvedToDexNo = next.dexNo;
        events.push(`${next.name}に進化しました！`);
      }
      m.cycleIndex = expectedCycle;
      m.cycleAdventureLog = [];
    }

    // 8. 72時間経過で牧場送り
    if (ageMs >= RANCH_MOVE_AGE_MS && !m.movedToRanch) {
      m.movedToRanch = true;
      shouldMoveToRanch = true;
      events.push("72時間が経過し、牧場へ旅立ちました");
    }
  }

  m.lastTickAtMs = nowMs;
  return { mirumon: m, events, evolvedToDexNo, shouldMoveToRanch };
}
