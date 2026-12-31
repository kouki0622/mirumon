export function createRouter({ homeViewEl, subViewEl, subTitleEl, subContentEl, onViewChange }) {
  let currentView = "home";

  function showHome() {
    currentView = "home";
    homeViewEl?.classList.remove("hidden");
    subViewEl?.classList.add("hidden");
    onViewChange?.("home");
  }

  function showSubView(viewId, title, renderFn) {
    currentView = viewId;
    homeViewEl?.classList.add("hidden");
    subViewEl?.classList.remove("hidden");
    if (subTitleEl) subTitleEl.textContent = title;
    if (subContentEl) {
      subContentEl.innerHTML = "";
      renderFn?.(subContentEl);
    }
    onViewChange?.(viewId);
  }

  return {
    getCurrentView: () => currentView,
    showHome,
    showSubView,
  };
}
