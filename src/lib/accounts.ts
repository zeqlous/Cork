import {
  createUserWithEmailAndPassword,
  deleteUser,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signOut as firebaseSignOut,
  type User,
} from "firebase/auth";
import { doc, getDoc, onSnapshot, runTransaction, serverTimestamp } from "firebase/firestore";
import { auth, db } from "../firebase";
import { containsProfanity } from "../utils/wordFilter";
import { errorCode } from "./errorCode";
import { recallMember, rememberMember } from "./rememberedMember";

// Firebase's password sign-in wants an email address, so each username gets an
// internal one. ".invalid" is reserved and can never receive mail. The same
// domain is checked in firestore.rules.
const EMAIL_DOMAIN = "users.cork.invalid";
const USERNAME = /^[a-z0-9_]{3,20}$/;
const INVITE_CODE = /^[a-z0-9-]{4,40}$/;
export const MIN_PASSWORD = 8;

export type Session =
  /** username: who was signed in last time, until Firebase confirms it. */
  | { status: "loading"; username: string | null }
  | { status: "visitor" }
  /** needsInvite: signed in, but the account never finished joining with an invite code. */
  | { status: "member" | "needsInvite"; uid: string; username: string; isAdmin: boolean };

/** An error whose message is meant to be shown to the person signing in. */
export class AccountError extends Error {}

export const cleanUsername = (text: string): string => text.trim().toLowerCase();
export const cleanInviteCode = (text: string): string => text.trim().toLowerCase();

const emailFor = (username: string) => `${username}@${EMAIL_DOMAIN}`;
const usernameOf = (user: User) => user.email?.split("@")[0] ?? "";
const memberDoc = (uid: string) => doc(db, "members", uid);

export const usernameError = (username: string): string | undefined => {
  if (!USERNAME.test(username)) {
    return "Usernames are 3 to 20 characters: letters, numbers, and underscores.";
  }
  if (containsProfanity(username.replaceAll("_", " "))) return "Please pick a different username.";
  return undefined;
};

const friendly = (err: unknown): AccountError => {
  if (err instanceof AccountError) return err;
  switch (errorCode(err)) {
    case "auth/email-already-in-use":
      return new AccountError("That username is taken.");
    case "auth/invalid-credential":
    case "auth/user-not-found":
    case "auth/wrong-password":
      return new AccountError("Wrong username or password.");
    case "auth/user-disabled":
      return new AccountError("This account has been turned off.");
    case "auth/weak-password":
      return new AccountError("Please pick a stronger password.");
    case "auth/too-many-requests":
      return new AccountError("Too many tries. Please wait a few minutes.");
    case "auth/operation-not-allowed":
      return new AccountError("Accounts aren't switched on for this site yet.");
    case "resource-exhausted":
      return new AccountError("Cork is frozen for now. Please try again later.");
    case "permission-denied":
      return new AccountError("Couldn't join. The board may be frozen, or the invite code has changed.");
    case "unavailable":
    case "auth/network-request-failed":
      return new AccountError("Couldn't reach the server. Check your connection and try again.");
    default:
      console.error("Account error:", err);
      return new AccountError("Something went wrong. Please try again.");
  }
};

const checkInvite = async (code: string) => {
  if (!INVITE_CODE.test(code) || !(await getDoc(doc(db, "invites", code))).exists()) {
    throw new AccountError("That invite code isn't right.");
  }
};

const createMember = (user: User, inviteCode: string) =>
  runTransaction(db, async (tx) => {
    tx.set(memberDoc(user.uid), {
      username: usernameOf(user),
      inviteCode,
      joinedAt: serverTimestamp(),
    });
  });

export const signUp = async (username: string, password: string, inviteCode: string): Promise<void> => {
  try {
    // Checked first so a mistyped code doesn't use up the username.
    await checkInvite(inviteCode);
    const { user } = await createUserWithEmailAndPassword(auth, emailFor(username), password);
    try {
      await createMember(user, inviteCode);
    } catch (err) {
      await deleteUser(user).catch(() => {}); // free the username again
      throw err;
    }
  } catch (err) {
    throw friendly(err);
  }
};

/** Resolves to false when the account still has to be finished with an invite code. */
export const signIn = async (username: string, password: string): Promise<boolean> => {
  try {
    const { user } = await signInWithEmailAndPassword(auth, emailFor(username), password);
    return (await getDoc(memberDoc(user.uid))).exists();
  } catch (err) {
    throw friendly(err);
  }
};

/** Finishes an account whose sign-up was interrupted before it joined. */
export const finishJoining = async (inviteCode: string): Promise<void> => {
  try {
    if (!auth.currentUser) throw new AccountError("Please sign in again.");
    await checkInvite(inviteCode);
    await createMember(auth.currentUser, inviteCode);
  } catch (err) {
    throw friendly(err);
  }
};

export const signOut = (): Promise<void> => firebaseSignOut(auth);

/** What to show before Firebase has answered. */
export const initialSession = (): Session => ({
  status: "loading",
  username: recallMember()?.username ?? null,
});

/** Follows who is signed in and whether they are a member. */
export const subscribeToSession = (onChange: (session: Session) => void): (() => void) => {
  let stopMember = () => {};
  const stopAuth = onAuthStateChanged(auth, (user) => {
    stopMember();
    stopMember = () => {};
    // Browsers that used the old listing board may still hold an anonymous session.
    if (!user || user.isAnonymous) {
      rememberMember(null);
      onChange({ status: "visitor" });
      return;
    }

    const base = { uid: user.uid, username: usernameOf(user) };
    // Signed in for certain. If this is who was here last time, there's no need to wait
    // for the database before showing it; the reads below correct anything out of date.
    const recalled = recallMember();
    const isKnown = recalled?.uid === user.uid;
    let isAdmin = isKnown && recalled.isAdmin;
    let status: "member" | "needsInvite" | null = isKnown ? "member" : null;
    let stopped = false;
    const emit = () => {
      if (!status || stopped) return;
      rememberMember(status === "member" ? { ...base, isAdmin } : null);
      onChange({ ...base, status, isAdmin });
    };
    emit();
    getDoc(doc(db, "admins", user.uid)).then(
      (snap) => {
        isAdmin = snap.exists();
        emit();
      },
      () => {} // offline or frozen: carry on without admin controls
    );
    const unsubscribe = onSnapshot(
      memberDoc(user.uid),
      (snap) => {
        if (!snap.exists() && snap.metadata.fromCache) return; // not known yet
        status = snap.exists() ? "member" : "needsInvite";
        emit();
      },
      () => {} // signing out ends this listener with an error
    );
    stopMember = () => {
      stopped = true;
      unsubscribe();
    };
  });
  return () => {
    stopAuth();
    stopMember();
  };
};
