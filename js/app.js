import { onAuthStateChanged } from "https://www.gstatic.com/firebasejs/11.1.0/firebase-auth.js";
import { auth, loadUserProfile, saveUserGameState } from "./core/storage.js";
import {
  getSavedUsername,
  setSavedUsername,
  signupWithUsername,
  loginWithUsername,
  logoutUser,
} from "./features/auth.js";
import { HOME_MENUS } from "./config/menus.js";
import {
  ADVENTURES,
  FOODS,
  RANCHES,
  SPECIES_DATA,
  UI_IMAGES,
} from "./config/rules.js";
import { formatRemaining, syncMirumonState } from "./core/time.js";
import {
  getFeedStatus,
  getSleepStatus,
  getAdventureStatus,
  startFeeding,
  cleanAllPoop,
  startSleeping,
  startAdventure,
  restartWithMirun,
} from "./features/care.js";
import { renderMenuBar } from "./ui/menu-bar.js";
import { createRouter } from "./ui/router.js";

const authViewEl = document.getElementById("auth-view");
const mainViewEl = document.getElementById("main-view");
const usernameInput = document.getElementById("auth-username");
const passwordInput = document.getElementById("auth-password");
const saveCheckbox = document.getElementById("save-username-checkbox");
const authMessageEl = document.getElementById("auth-message");
const homeMessageEl = document.getElementById("home-message");
const menuBarEl = document.getElementById("menu-bar");
const restartBtnEl = document.getElementById("restart-btn");

usernameInput.value = getSavedUsername();

let currentProfile = null;
let currentUid = null;
let tickTimer = null;

const router = createRouter({
  homeViewEl: document.getElementById("home-view"),
  subViewEl: document.getElementById("sub-view"),
  subTitleEl: document.getElementById("sub-title"),
  subContentEl: document.getElementById("sub-content"),
  onViewChange: () => {
    if (currentProfile && currentUid) renderAll();
  },
});

document.getElementById("back-home-btn").addEventListener("click", () => {
  router.showHome();
});

function setHomeMessage(text) {
  if (homeMessageEl) homeMessageEl.textContent = text || "";
}

/** 経過時間を「〇日〇時間〇分」または「〇時間〇分」形式で返す */
function formatAge(elapsedMs) {
  const safeMs = Math.max(0, Number(elapsedMs) || 0);
  const totalMinutes = Math.floor(safeMs / (60 * 1000));
  const days = Math.floor(totalMinutes / (60 * 24));
  const hours = Math.floor((totalMinutes % (60 * 24)) / 60);
  const minutes = totalMinutes % 60;

  if (days > 0) return `経過 ${days}日${hours}時間${minutes}分`;
  if (hours > 0) return `経過 ${hours}時間${minutes}分`;
  return `経過 ${minutes}分`;
}

/** 発見済み図鑑番号のSetを返す（数値に統一） */
function getDiscoveredDexSet(profile) {
  const set = new Set((profile?.pokedex || []).map((n) => Number(n)));
  if (profile?.currentMirumon?.dexNo != null) {
    set.add(Number(profile.currentMirumon.dexNo));
  }
  return set;
}

async function applySyncAndPersist() {
  if (!currentProfile?.currentMirumon || !currentUid) return;
  const now = Date.now();
  const prev = currentProfile.currentMirumon;
  const { mirumon, events, evolvedToDexNo, shouldMoveToRanch } = syncMirumonState(prev, now);

  const changed = JSON.stringify(prev) !== JSON.stringify(mirumon);
  currentProfile.currentMirumon = mirumon;

  const patch = {};
  if (changed) patch.currentMirumon = mirumon;

  // 図鑑の自動補完（既存アカウント対策 + 進化時登録）
  const existingDex = (currentProfile.pokedex || []).map((n) => Number(n));
  const pokedexSet = new Set(existingDex);
  const currentDexNo = Number(mirumon.dexNo);
  const beforeSize = pokedexSet.size;
  if (!Number.isNaN(currentDexNo)) pokedexSet.add(currentDexNo);
  if (evolvedToDexNo != null) pokedexSet.add(Number(evolvedToDexNo));

  if (pokedexSet.size !== beforeSize || !Array.isArray(currentProfile.pokedex)) {
    currentProfile.pokedex = [...pokedexSet];
    patch.pokedex = currentProfile.pokedex;
  }

  if (shouldMoveToRanch) {
    const species = SPECIES_DATA[mirumon.dexNo] || SPECIES_DATA[1];
    const allowed = species.habitats || ["forest"];
    const assigned = allowed[Math.floor(Math.random() * allowed.length)];
    const ranchEntry = {
      id: mirumon.id,
      dexNo: mirumon.dexNo,
      name: mirumon.name,
      image: mirumon.image,
      ranchId: assigned,
      habitats: allowed,
      movedAtMs: now,
    };
    currentProfile.ranch = [...(currentProfile.ranch || []), ranchEntry];
    patch.ranch = currentProfile.ranch;
  }

  if (Object.keys(patch).length > 0) {
    await saveUserGameState(currentUid, patch);
  }
  if (events.length > 0) {
    setHomeMessage(events.join(" / "));
  }
}

function renderMirumonStage(mirumon, nowMs) {
  const stageEl = document.querySelector(".mirumon-stage");
  const imgEl = document.getElementById("mirumon-image");
  const foodImgEl = document.getElementById("food-image");
  const overlayEl = document.getElementById("stage-overlay-text");
  const stateEl = document.getElementById("mirumon-state-text");
  const poopAreaEl = document.getElementById("poop-area");

  if (stageEl) stageEl.classList.remove("is-sleeping");
  imgEl.classList.remove("hidden");
  overlayEl.classList.add("hidden");
  overlayEl.textContent = "";

  // 食事画像はデフォルト非表示
  if (foodImgEl) {
    foodImgEl.classList.add("hidden");
    foodImgEl.removeAttribute("src");
    foodImgEl.alt = "";
  }

  if (mirumon.isDead) {
    imgEl.src = UI_IMAGES.tombstone;
    imgEl.alt = "死亡";
    stateEl.textContent =
      mirumon.deathReason === "poop" ? "うんこ10個で死亡" : "24時間食事なしで死亡";
  } else if (mirumon.movedToRanch) {
    imgEl.classList.add("hidden");
    overlayEl.classList.remove("hidden");
    overlayEl.textContent = "72時間が経過し、牧場へ旅立ちました";
    stateEl.textContent = "牧場送り完了";
  } else if (mirumon.activeAdventure) {
    imgEl.classList.add("hidden");
    overlayEl.classList.remove("hidden");
    const areaName = ADVENTURES[mirumon.activeAdventure.area]?.name || "森";
    const remain = formatRemaining(mirumon.activeAdventure.endsAtMs - nowMs);
    overlayEl.textContent = `${areaName}へ冒険中（帰還まで ${remain}）`;
    stateEl.textContent = "冒険中（掃除のみ可能）";
  } else if (mirumon.sleepState) {
    if (stageEl) stageEl.classList.add("is-sleeping");
    imgEl.src = mirumon.nestImage || UI_IMAGES.defaultNest;
    imgEl.alt = "巣で睡眠中";
    const remain = formatRemaining(mirumon.sleepState.wakeAtMs - nowMs);
    stateEl.textContent = `睡眠中（起床まで ${remain}）`;
  } else if (mirumon.activeMeal) {
    imgEl.src = mirumon.image || "./assets/images/mirumon/mirumon001.png";
    imgEl.alt = mirumon.name;
    const food = FOODS[mirumon.activeMeal.foodId];
    const foodName = food?.name || "エサ";
    // 残り時間は出さず、見た目の画像が消えるかで判断
    stateEl.textContent = `${foodName}を食べています`;
    if (foodImgEl && food?.image) {
      foodImgEl.src = food.image;
      foodImgEl.alt = foodName;
      foodImgEl.classList.remove("hidden");
    }
  } else {
    imgEl.src = mirumon.image || "./assets/images/mirumon/mirumon001.png";
    imgEl.alt = mirumon.name;
    const advCount = (mirumon.cycleAdventureLog || []).length;
    stateEl.textContent = `元気です（冒険 ${advCount}/2）`;
  }

  // 「育て直す」ボタンの表示制御（常に表示し、生存中は誤操作防止で文言を変える）
  restartBtnEl.classList.remove("hidden");
  if (mirumon.isDead || mirumon.movedToRanch) {
    restartBtnEl.textContent = "新しいミルンから育て直す";
  } else {
    restartBtnEl.textContent = "今のミルモンを逃して育て直す";
  }

  // うんこアイコン表示（ミルモンの右側）
  poopAreaEl.innerHTML = "";
  const count = mirumon.poopCount || 0;
  for (let i = 0; i < count; i++) {
    const poop = document.createElement("img");
    poop.src = UI_IMAGES.poop;
    poop.alt = "うんこ";
    poop.className = "poop-icon";
    poopAreaEl.appendChild(poop);
  }
}

function renderAll() {
  if (!currentProfile || !currentUid) return;
  const nowMs = Date.now();
  const mirumon = currentProfile.currentMirumon;
  const stats = mirumon?.stats || {};

  document.getElementById("user-badge").textContent =
    currentProfile.username || currentUid.slice(0, 8);
  document.getElementById("growth-badge").textContent = `段階 ${mirumon?.stage ?? 0}`;
  const ageEl = document.getElementById("age-badge");
  if (ageEl) {
    const bornAtMs = Number(mirumon?.bornAtMs ?? nowMs);
    ageEl.textContent = formatAge(nowMs - bornAtMs);
  }
  document.getElementById("mirumon-name").textContent = mirumon?.name || "ミルン";

  document.getElementById("stat-phys-atk").textContent = stats.physAtk ?? 10;
  document.getElementById("stat-phys-def").textContent = stats.physDef ?? 10;
  document.getElementById("stat-spec-atk").textContent = stats.specAtk ?? 10;
  document.getElementById("stat-spec-def").textContent = stats.specDef ?? 10;
  document.getElementById("stat-spd").textContent = stats.spd ?? 10;

  renderMirumonStage(mirumon, nowMs);

  const feedStatus = getFeedStatus(mirumon, nowMs);
  const sleepStatus = getSleepStatus(mirumon, nowMs);
  const advStatus = getAdventureStatus(mirumon);

  renderMenuBar(
    menuBarEl,
    HOME_MENUS,
    {
      currentMirumon: mirumon,
      canFeed: feedStatus.canFeed,
      canSleep: sleepStatus.canSleep,
      canAdventure: advStatus.canAdventure,
      activeView: router.getCurrentView(),
    },
    handleMenuSelect
  );
}

async function handleMenuSelect(menu) {
  if (!currentProfile?.currentMirumon || !currentUid) return;
  const now = Date.now();
  try {
    if (menu.id === "feed") {
      router.showSubView("feed", "食べさせるものを選ぶ", (el) => {
        Object.values(FOODS).forEach((food) => {
          const btn = document.createElement("button");
          btn.type = "button";
          btn.className = "btn btn-primary";
          btn.textContent = food.name;
          btn.addEventListener("click", async () => {
            try {
              const updated = startFeeding(
                currentProfile.currentMirumon,
                food.id,
                Date.now()
              );
              currentProfile.currentMirumon = updated;
              await saveUserGameState(currentUid, { currentMirumon: updated });
              setHomeMessage(`${food.name}をあげました。食べ終わるまで待ちましょう。`);
              router.showHome();
            } catch (err) {
              setHomeMessage(err.message);
            }
          });
          el.appendChild(btn);
        });
      });
      return;
    }
    if (menu.id === "clean") {
      const updated = cleanAllPoop(currentProfile.currentMirumon);
      currentProfile.currentMirumon = updated;
      await saveUserGameState(currentUid, { currentMirumon: updated });
      setHomeMessage("うんこをまとめて掃除しました！");
      renderAll();
      return;
    }
    if (menu.id === "sleep") {
      const updated = startSleeping(currentProfile.currentMirumon, now);
      currentProfile.currentMirumon = updated;
      await saveUserGameState(currentUid, { currentMirumon: updated });
      renderAll();
      return;
    }
    if (menu.id === "adventure") {
      router.showSubView("adventure", "冒険先を選ぶ", (el) => {
        Object.values(ADVENTURES).forEach((area) => {
          const enabled = area.enabled !== false;
          const btn = document.createElement("button");
          btn.type = "button";
          btn.className = enabled ? "btn btn-primary" : "btn btn-secondary";
          btn.disabled = !enabled;
          btn.textContent = enabled
            ? `${area.name}へ冒険（1時間）`
            : `${area.name}（準備中）`;
          if (enabled) {
            btn.addEventListener("click", async () => {
              try {
                const updated = startAdventure(currentProfile.currentMirumon, area.id, Date.now());
                currentProfile.currentMirumon = updated;
                await saveUserGameState(currentUid, { currentMirumon: updated });
                setHomeMessage(`${area.name}へ出発しました！`);
                router.showHome();
              } catch (err) {
                setHomeMessage(err.message);
              }
            });
          }
          el.appendChild(btn);
        });
      });
      return;
    }
    if (menu.id === "pokedex") {
      const owned = getDiscoveredDexSet(currentProfile);
      router.showSubView("pokedex", "ミルモン図鑑", (el) => {
        Object.values(SPECIES_DATA).forEach((sp) => {
          const discovered = owned.has(Number(sp.dexNo));
          const card = document.createElement("div");
          card.className = "pokedex-card";

          const img = document.createElement("img");
          img.className = "pokedex-thumb";
          img.src = discovered ? sp.image : UI_IMAGES.silhouette;
          img.alt = discovered ? sp.name : "未発見のミルモン";

          const info = document.createElement("div");
          info.className = "pokedex-info";
          const title = document.createElement("strong");
          title.textContent = `No.${sp.dexNo} ${discovered ? sp.name : "???"}`;
          info.appendChild(title);

          if (sp.evolutionText) {
            const meta = document.createElement("div");
            meta.className = "pokedex-meta";
            meta.textContent = sp.evolutionText;
            info.appendChild(meta);
          }

          card.appendChild(img);
          card.appendChild(info);
          el.appendChild(card);
        });
      });
      return;
    }
    if (menu.id === "ranch") {
      const list = currentProfile.ranch || [];
      router.showSubView("ranch", "牧場（森）", (el) => {
        if (list.length === 0) {
          const p = document.createElement("p");
          p.textContent = "まだ牧場にいるミルモンはいません。";
          el.appendChild(p);
          return;
        }
        list.forEach((item) => {
          const card = document.createElement("div");
          card.className = "ranch-card";
          const ranchName = RANCHES[item.ranchId]?.name || "森の牧場";
          card.innerHTML = `<strong>${item.name}（${ranchName}）</strong>`;

          const releaseBtn = document.createElement("button");
          releaseBtn.type = "button";
          releaseBtn.className = "btn btn-secondary";
          releaseBtn.style.marginTop = "8px";
          releaseBtn.textContent = "逃す";
          releaseBtn.addEventListener("click", async () => {
            if (!confirm(`${item.name}を牧場から逃しますか？`)) return;
            currentProfile.ranch = (currentProfile.ranch || []).filter((x) => x.id !== item.id);
            await saveUserGameState(currentUid, { ranch: currentProfile.ranch });
            handleMenuSelect(menu);
          });
          card.appendChild(releaseBtn);
          el.appendChild(card);
        });
      });
      return;
    }
    if (menu.id === "battle") {
      router.showSubView("battle", "バトル", (el) => {
        const p = document.createElement("p");
        p.textContent = "バトル機能は現在準備中です。";
        el.appendChild(p);
      });
    }
  } catch (err) {
    setHomeMessage(err.message);
  }
}

restartBtnEl.addEventListener("click", async () => {
  if (!currentUid || !currentProfile?.currentMirumon) return;
  const current = currentProfile.currentMirumon;

  if (!current.isDead && !current.movedToRanch) {
    const ok = confirm(
      `現在育てている${current.name}を逃して、新しいミルンから育て直しますか？\n（この操作は取り消せません）`
    );
    if (!ok) return;
  }

  const fresh = restartWithMirun(Date.now());
  currentProfile.currentMirumon = fresh;
  await saveUserGameState(currentUid, { currentMirumon: fresh });
  setHomeMessage("新しいミルンを迎え入れました。");
  renderAll();
});

document.getElementById("auth-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  authMessageEl.textContent = "ログイン中...";
  try {
    const username = usernameInput.value.trim();
    const { profile } = await loginWithUsername(username, passwordInput.value);
    setSavedUsername(username.toLowerCase(), saveCheckbox.checked);
    passwordInput.value = "";
    authMessageEl.textContent = "";
    currentProfile = profile;
  } catch (err) {
    authMessageEl.textContent = err.message;
  }
});

document.getElementById("signup-btn").addEventListener("click", async () => {
  authMessageEl.textContent = "登録中...";
  try {
    const username = usernameInput.value.trim();
    const { profile } = await signupWithUsername(username, passwordInput.value);
    setSavedUsername(username.toLowerCase(), saveCheckbox.checked);
    passwordInput.value = "";
    authMessageEl.textContent = "";
    currentProfile = profile;
  } catch (err) {
    authMessageEl.textContent = err.message;
  }
});

document.getElementById("logout-btn").addEventListener("click", async () => {
  await logoutUser();
  passwordInput.value = "";
  authMessageEl.textContent = "ログアウトしました。";
});

function startTickLoop() {
  if (tickTimer) clearInterval(tickTimer);
  tickTimer = setInterval(async () => {
    if (!currentProfile || !currentUid) return;
    await applySyncAndPersist();
    if (router.getCurrentView() === "home") renderAll();
  }, 1000);
}

onAuthStateChanged(auth, async (user) => {
  if (!user) {
    if (tickTimer) clearInterval(tickTimer);
    currentProfile = null;
    currentUid = null;
    authViewEl.classList.remove("hidden");
    mainViewEl.classList.add("hidden");
    usernameInput.value = getSavedUsername();
    return;
  }
  currentUid = user.uid;
  authViewEl.classList.add("hidden");
  mainViewEl.classList.remove("hidden");
  currentProfile = await loadUserProfile(user.uid);
  await applySyncAndPersist();
  router.showHome();
  renderAll();
  startTickLoop();
});
