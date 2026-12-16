import { initializeApp } from "firebase/app";
import {
  browserLocalPersistence,
  indexedDBLocalPersistence,
  initializeAuth,
  signInAnonymously,
  type User,
} from "firebase/auth";
import { getFirestore, collection } from "firebase/firestore";

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
};

const app = initializeApp(firebaseConfig);

export const db = getFirestore(app);
// initializeAuth (vs getAuth) skips bundling the popup/redirect sign-in code we never use.
export const auth = initializeAuth(app, {
  persistence: [indexedDBLocalPersistence, browserLocalPersistence],
});
export const itemsCollection = collection(db, "items");

let signInPromise: Promise<User> | null = null;

/**
 * Returns the current user, signing in anonymously on first use.
 * Browsing never requires auth; only posting and deleting do, so sign-in is
 * deferred until it's actually needed. Concurrent callers share one request.
 */
export const ensureSignedIn = async (): Promise<User> => {
  await auth.authStateReady();
  if (auth.currentUser) return auth.currentUser;

  signInPromise ??= signInAnonymously(auth)
    .then((cred) => cred.user)
    .finally(() => {
      signInPromise = null;
    });
  return signInPromise;
};
