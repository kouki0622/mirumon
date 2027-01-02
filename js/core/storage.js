import { initializeApp } from "https://www.gstatic.com/firebasejs/11.1.0/firebase-app.js";
import { getAuth } from "https://www.gstatic.com/firebasejs/11.1.0/firebase-auth.js";
import {
  getFirestore,
  doc,
  getDoc,
  setDoc,
  updateDoc,
  serverTimestamp,
} from "https://www.gstatic.com/firebasejs/11.1.0/firebase-firestore.js";
import { firebaseConfig } from "../config/firebase.js";
import { createInitialMirumon } from "../config/rules.js";

const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app);

function normalizeProfile(data, nowMs = Date.now()) {
  const fallbackMirumon = !data?.currentMirumon ? createInitialMirumon(nowMs) : null;
  const currentMirumon = data?.currentMirumon ?? fallbackMirumon;
  const basePokedex = Array.isArray(data?.pokedex) ? data.pokedex : [];
  const pokedex =
    basePokedex.length > 0 || !currentMirumon
      ? basePokedex
      : [currentMirumon.dexNo];

  return {
    pokedex,
    ranch: Array.isArray(data?.ranch) ? data.ranch : [],
    ...data,
    currentMirumon,
  };
}

export async function ensureUserProfile(uid, username) {
  const ref = doc(db, "users", uid);
  const snap = await getDoc(ref);
  if (!snap.exists()) {
    const now = Date.now();
    const initialMirumon = createInitialMirumon(now);
    const initial = {
      username,
      createdAt: serverTimestamp(),
      currentMirumon: initialMirumon,
      pokedex: [initialMirumon.dexNo],
      ranch: [],
    };
    await setDoc(ref, initial);
    return initial;
  }
  return normalizeProfile(snap.data());
}

export async function loadUserProfile(uid) {
  const snap = await getDoc(doc(db, "users", uid));
  if (!snap.exists()) return null;
  return normalizeProfile(snap.data());
}

export async function saveUserGameState(uid, patch) {
  const ref = doc(db, "users", uid);
  await updateDoc(ref, {
    ...patch,
    updatedAt: serverTimestamp(),
  });
}
