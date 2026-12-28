import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut,
} from "https://www.gstatic.com/firebasejs/11.1.0/firebase-auth.js";
import { auth, ensureUserProfile } from "../core/storage.js";
import { AUTH_INTERNAL_DOMAIN } from "../config/firebase.js";

const SAVED_USERNAME_KEY = "mirumon_saved_username";

export function getSavedUsername() {
  return localStorage.getItem(SAVED_USERNAME_KEY) || "";
}

export function setSavedUsername(username, enabled) {
  if (enabled && username) {
    localStorage.setItem(SAVED_USERNAME_KEY, username);
  } else {
    localStorage.removeItem(SAVED_USERNAME_KEY);
  }
}

export function toInternalEmail(rawUsername) {
  const normalized = rawUsername.trim().toLowerCase();
  if (!/^[a-z0-9_-]{3,20}$/.test(normalized)) {
    throw new Error("ユーザー名は半角英数字・_-で3〜20文字にしてください。");
  }
  return `${normalized}@${AUTH_INTERNAL_DOMAIN}`;
}

export async function signupWithUsername(username, password) {
  const normalized = username.trim().toLowerCase();
  const cred = await createUserWithEmailAndPassword(auth, toInternalEmail(normalized), password);
  const profile = await ensureUserProfile(cred.user.uid, normalized);
  return { user: cred.user, profile };
}

export async function loginWithUsername(username, password) {
  const normalized = username.trim().toLowerCase();
  const cred = await signInWithEmailAndPassword(auth, toInternalEmail(normalized), password);
  const profile = await ensureUserProfile(cred.user.uid, normalized);
  return { user: cred.user, profile };
}

export async function logoutUser() {
  await signOut(auth);
}
