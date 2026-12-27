import { doc, onSnapshot } from "firebase/firestore";
import { db } from "../firebase";

// Keep in sync with hasRoom() in firestore.rules.
export const MAX_UPLOADS = 2500;

/** Why nothing new can be pinned, or null when the board is open. */
export type FreezeReason = "full" | "paused" | null;

/** Follows the owner's freeze switch and the upload counter. */
export const subscribeToFreeze = (onChange: (reason: FreezeReason) => void): (() => void) => {
  let paused = false;
  let full = false;
  const emit = () => onChange(paused ? "paused" : full ? "full" : null);
  // On error, assume open: the rules still have the final say when someone pins.
  const ignore = () => {};
  const stops = [
    onSnapshot(doc(db, "config", "board"), (snap) => {
      paused = snap.get("frozen") === true;
      emit();
    }, ignore),
    onSnapshot(doc(db, "stats", "board"), (snap) => {
      full = Number(snap.get("uploads") ?? 0) >= MAX_UPLOADS;
      emit();
    }, ignore),
  ];
  return () => stops.forEach((stop) => stop());
};

/**
 * When Firebase's free quota runs out, the realtime client keeps retrying quietly
 * instead of reporting an error. One plain request shows the real reason.
 */
export const isOverQuota = async (): Promise<boolean> => {
  const { VITE_FIREBASE_PROJECT_ID: project, VITE_FIREBASE_API_KEY: key } = import.meta.env;
  try {
    const res = await fetch(
      `https://firestore.googleapis.com/v1/projects/${project}/databases/(default)/documents/config/board?key=${key}`
    );
    return res.status === 429;
  } catch {
    return false; // offline
  }
};
