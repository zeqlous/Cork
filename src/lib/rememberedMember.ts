// Firebase keeps people signed in by itself, but it takes a moment (or, on a bad
// connection, much longer) to confirm it. Remembering who was here last lets the page
// show them as signed in right away. This only affects what is shown: the login itself
// is Firebase's, and firestore.rules decides what anyone may do.
const KEY = "cork_member";

export interface RememberedMember {
  uid: string;
  username: string;
  isAdmin: boolean;
}

export const recallMember = (): RememberedMember | null => {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(KEY) ?? "null");
    if (typeof saved !== "object" || saved === null) return null;
    const { uid, username, isAdmin } = saved as Record<string, unknown>;
    if (typeof uid !== "string" || typeof username !== "string") return null;
    return { uid, username, isAdmin: isAdmin === true };
  } catch {
    return null; // storage blocked, or not ours
  }
};

export const rememberMember = (member: RememberedMember | null) => {
  try {
    if (member) {
      const { uid, username, isAdmin } = member;
      localStorage.setItem(KEY, JSON.stringify({ uid, username, isAdmin }));
    } else {
      localStorage.removeItem(KEY);
    }
  } catch {
    /* non-fatal */
  }
};
