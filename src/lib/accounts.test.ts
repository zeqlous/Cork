import { beforeEach, describe, expect, it, vi } from "vitest";

const fns = vi.hoisted(() => ({
  createUser: vi.fn(),
  deleteUser: vi.fn(),
  signInWith: vi.fn(),
  getDoc: vi.fn(),
  runTransaction: vi.fn(),
}));
vi.mock("../firebase", () => ({ db: {}, auth: {} }));
vi.mock("firebase/auth", () => ({
  createUserWithEmailAndPassword: fns.createUser,
  deleteUser: fns.deleteUser,
  signInWithEmailAndPassword: fns.signInWith,
  onAuthStateChanged: vi.fn(),
  signOut: vi.fn(),
}));
vi.mock("firebase/firestore", () => ({
  doc: vi.fn(),
  getDoc: fns.getDoc,
  onSnapshot: vi.fn(),
  runTransaction: fns.runTransaction,
  serverTimestamp: vi.fn(),
}));

const { signIn, signUp, usernameError } = await import("./accounts");
const user = { uid: "1", email: "ana@users.cork.invalid" };

beforeEach(() => {
  vi.resetAllMocks();
  fns.createUser.mockResolvedValue({ user });
  fns.signInWith.mockResolvedValue({ user });
  fns.deleteUser.mockResolvedValue(undefined);
  fns.getDoc.mockResolvedValue({ exists: () => true });
});

describe("usernameError", () => {
  it("accepts simple names and rejects the rest", () => {
    expect(usernameError("ana_99")).toBeUndefined();
    for (const bad of ["ab", "has space", "a@b.com", "x".repeat(21), "total_shit"]) {
      expect(usernameError(bad), bad).toBeDefined();
    }
  });
});

describe("signUp", () => {
  it("creates the account under the internal address", async () => {
    await signUp("ana", "password1", "friends-2026");
    expect(fns.createUser).toHaveBeenCalledWith({}, "ana@users.cork.invalid", "password1");
    expect(fns.runTransaction).toHaveBeenCalled();
  });

  it("doesn't create an account when the invite code is wrong", async () => {
    fns.getDoc.mockResolvedValue({ exists: () => false });
    await expect(signUp("ana", "password1", "nope-nope")).rejects.toThrow(/invite code/);
    await expect(signUp("ana", "password1", "a/b")).rejects.toThrow(/invite code/);
    expect(fns.createUser).not.toHaveBeenCalled();
  });

  it("frees the username when joining fails", async () => {
    fns.runTransaction.mockRejectedValue({ code: "permission-denied" });
    await expect(signUp("ana", "password1", "friends-2026")).rejects.toThrow(/Couldn't join/);
    expect(fns.deleteUser).toHaveBeenCalledWith(user);
  });

  it("explains a taken username", async () => {
    fns.createUser.mockRejectedValue({ code: "auth/email-already-in-use" });
    await expect(signUp("ana", "password1", "friends-2026")).rejects.toThrow(/taken/);
  });
});

describe("signIn", () => {
  it("reports whether the account finished joining", async () => {
    await expect(signIn("ana", "password1")).resolves.toBe(true);
    fns.getDoc.mockResolvedValue({ exists: () => false });
    await expect(signIn("ana", "password1")).resolves.toBe(false);
  });

  it("doesn't say which part was wrong", async () => {
    fns.signInWith.mockRejectedValue({ code: "auth/invalid-credential" });
    await expect(signIn("ana", "nope")).rejects.toThrow("Wrong username or password.");
  });
});
