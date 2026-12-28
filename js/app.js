import { onAuthStateChanged } from "https://www.gstatic.com/firebasejs/11.1.0/firebase-auth.js";
import { auth, loadUserProfile } from "./core/storage.js";
import {
  getSavedUsername,
  setSavedUsername,
  signupWithUsername,
  loginWithUsername,
  logoutUser,
} from "./features/auth.js";

const authViewEl = document.getElementById("auth-view");
const mainViewEl = document.getElementById("main-view");
const usernameInput = document.getElementById("auth-username");
const passwordInput = document.getElementById("auth-password");
const saveCheckbox = document.getElementById("save-username-checkbox");
const authMessageEl = document.getElementById("auth-message");

usernameInput.value = getSavedUsername();

function renderMirumonView(profile, uid) {
  const mirumon = profile?.currentMirumon;
  const stats = mirumon?.stats || {};

  document.getElementById("user-badge").textContent = profile?.username || uid.slice(0, 8);
  document.getElementById("growth-badge").textContent = `段階 ${mirumon?.stage ?? 0}`;
  document.getElementById("mirumon-name").textContent = mirumon?.name || "ミルン";

  const imgEl = document.getElementById("mirumon-image");
  if (imgEl) {
    imgEl.src = mirumon?.image || "./assets/images/mirumon/mirumon001.png";
    imgEl.alt = mirumon?.name || "ミルン";
  }

  document.getElementById("stat-phys-atk").textContent = stats.physAtk ?? 10;
  document.getElementById("stat-phys-def").textContent = stats.physDef ?? 10;
  document.getElementById("stat-spec-atk").textContent = stats.specAtk ?? 10;
  document.getElementById("stat-spec-def").textContent = stats.specDef ?? 10;
  document.getElementById("stat-spd").textContent = stats.spd ?? 10;
}

document.getElementById("auth-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  authMessageEl.textContent = "ログイン中...";
  try {
    const username = usernameInput.value.trim();
    const { profile } = await loginWithUsername(username, passwordInput.value);
    setSavedUsername(username.toLowerCase(), saveCheckbox.checked);
    passwordInput.value = "";
    authMessageEl.textContent = "";
    renderMirumonView(profile, auth.currentUser.uid);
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
    renderMirumonView(profile, auth.currentUser.uid);
  } catch (err) {
    authMessageEl.textContent = err.message;
  }
});

document.getElementById("logout-btn").addEventListener("click", async () => {
  await logoutUser();
  passwordInput.value = "";
  authMessageEl.textContent = "ログアウトしました。";
});

onAuthStateChanged(auth, async (user) => {
  if (!user) {
    authViewEl.classList.remove("hidden");
    mainViewEl.classList.add("hidden");
    usernameInput.value = getSavedUsername();
    return;
  }
  authViewEl.classList.add("hidden");
  mainViewEl.classList.remove("hidden");
  const profile = await loadUserProfile(user.uid);
  renderMirumonView(profile, user.uid);
});
