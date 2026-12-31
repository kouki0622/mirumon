export function renderMenuBar(containerEl, menus, state, onSelect) {
  if (!containerEl) return;
  containerEl.innerHTML = "";

  const mirumon = state?.currentMirumon;
  const isDead = Boolean(mirumon?.isDead);
  const isAdventure = Boolean(mirumon?.activeAdventure);
  const isMeal = Boolean(mirumon?.activeMeal);
  const isSleeping = Boolean(mirumon?.sleepState);

  for (const menu of menus) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "btn menu-btn";
    btn.dataset.menuId = menu.id;
    btn.textContent = menu.label;

    let disabled = false;
    if (menu.id === "feed") {
      disabled = isDead || isAdventure || isMeal || isSleeping || !state?.canFeed;
    } else if (menu.id === "clean") {
      disabled = isDead || (mirumon?.poopCount ?? 0) <= 0;
    } else if (menu.id === "sleep") {
      disabled = isDead || isAdventure || isMeal || isSleeping || !state?.canSleep;
    } else if (menu.id === "adventure") {
      disabled = isDead || isAdventure || isMeal || isSleeping || !state?.canAdventure;
    }

    btn.disabled = disabled;
    if (state?.activeView === menu.id) {
      btn.classList.add("is-active");
    }

    btn.addEventListener("click", () => onSelect(menu));
    containerEl.appendChild(btn);
  }
}
