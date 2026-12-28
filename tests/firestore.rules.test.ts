import { readFileSync } from "node:fs";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  type RulesTestEnvironment,
} from "@firebase/rules-unit-testing";
import {
  Bytes,
  Timestamp,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  increment,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type Firestore,
} from "firebase/firestore";

let env: RulesTestEnvironment;

beforeAll(async () => {
  env = await initializeTestEnvironment({
    projectId: "demo-cork",
    firestore: { rules: readFileSync("firestore.rules", "utf8") },
  });
});
afterAll(() => env.cleanup());

const asOwner = (fn: (db: Firestore) => Promise<unknown>) =>
  env.withSecurityRulesDisabled(async (ctx) => {
    await fn(ctx.firestore() as unknown as Firestore);
  });

const dbFor = (name: string, email = `${name}@users.cork.invalid`): Firestore =>
  env.authenticatedContext(name, { email }).firestore() as unknown as Firestore;
const visitor = (): Firestore => env.unauthenticatedContext().firestore() as unknown as Firestore;

const join = (name: string, extra: object = {}) =>
  asOwner((db) =>
    setDoc(doc(db, "members", name), {
      username: name,
      inviteCode: "friends-2026",
      joinedAt: Timestamp.now(),
      ...extra,
    })
  );

interface Options {
  pin?: object;
  image?: object | null;
  activity?: object | null;
  count?: boolean;
  stamp?: boolean;
}

/** The same batch the app sends, with parts that tests can change or leave out. */
const pinBatch = (db: Firestore, name: string, id: string, o: Options = {}) => {
  const pin = {
    title: "Sunset",
    caption: "",
    category: "games",
    game: "Skyrim",
    madeByMe: true,
    credit: "",
    source: "upload",
    imageUrl: null,
    username: name,
    ownerId: name,
    timestamp: serverTimestamp(),
    likes: 0,
    ...o.pin,
  };
  const isUpload = pin.source === "upload";
  const batch = writeBatch(db);
  batch.set(doc(db, "pins", id), pin);
  if (isUpload && o.image !== null) {
    batch.set(doc(db, "images", id), {
      data: Bytes.fromUint8Array(new Uint8Array(1000)),
      type: "image/webp",
      ...o.image,
    });
  }
  if (isUpload && o.count !== false) {
    batch.set(doc(db, "stats/board"), { uploads: increment(1), lastPinId: id }, { merge: true });
  }
  if (o.activity !== null) {
    batch.set(doc(db, "activity", id), {
      uid: name,
      username: name,
      timeZone: "America/New_York",
      device: "Windows",
      timestamp: serverTimestamp(),
      ...o.activity,
    });
  }
  if (o.stamp !== false) {
    batch.update(doc(db, "members", name), { lastPinAt: serverTimestamp(), lastPinId: id });
  }
  return batch;
};

const link = { source: "link", imageUrl: "https://example.com/a.png" };

const removeBatch = (db: Firestore, id: string) => {
  const batch = writeBatch(db);
  batch.delete(doc(db, "pins", id));
  batch.delete(doc(db, "images", id));
  batch.set(doc(db, "stats/board"), { uploads: increment(-1), lastPinId: id }, { merge: true });
  return batch;
};

const uploads = async () => {
  let n: unknown;
  await asOwner(async (db) => {
    n = (await getDoc(doc(db, "stats/board"))).get("uploads");
  });
  return n;
};

beforeEach(async () => {
  await env.clearFirestore();
  await asOwner((db) => setDoc(doc(db, "invites/friends-2026"), { note: "friends" }));
  await join("ana");
  await join("ben");
});

describe("visitors", () => {
  it("can view pins and pictures without signing in", async () => {
    await pinBatch(dbFor("ana"), "ana", "p1").commit();
    await assertSucceeds(getDocs(collection(visitor(), "pins")));
    await assertSucceeds(getDoc(doc(visitor(), "images/p1")));
  });

  it("can't write", async () => {
    await assertFails(setDoc(doc(visitor(), "pins/p1"), { title: "x" }));
    await assertFails(setDoc(doc(visitor(), "stats/board"), { uploads: 0, lastPinId: "p1" }));
    await assertFails(setDoc(doc(visitor(), "config/board"), { frozen: false }));
  });
});

describe("joining", () => {
  const member = (code: string, username = "cat") => ({
    username,
    inviteCode: code,
    joinedAt: serverTimestamp(),
  });

  it("needs a valid invite code", async () => {
    const db = dbFor("cat");
    await assertFails(setDoc(doc(db, "members/cat"), member("wrong")));
    await assertSucceeds(setDoc(doc(db, "members/cat"), member("friends-2026")));
  });

  it("can check one code but not list codes", async () => {
    await assertSucceeds(getDoc(doc(visitor(), "invites/friends-2026")));
    await assertFails(getDocs(collection(visitor(), "invites")));
  });

  it("can't take another name or use an outside address", async () => {
    await assertFails(setDoc(doc(dbFor("cat"), "members/cat"), member("friends-2026", "ana")));
    const outside = dbFor("cat", "cat@example.com");
    await assertFails(setDoc(doc(outside, "members/cat"), member("friends-2026")));
  });

  it("can't promote itself to admin", async () => {
    await assertFails(setDoc(doc(dbFor("ana"), "admins/ana"), {}));
  });
});

describe("pinning", () => {
  it("accepts uploads and links, and counts only uploads", async () => {
    await assertSucceeds(pinBatch(dbFor("ana"), "ana", "p1").commit());
    await assertSucceeds(pinBatch(dbFor("ben"), "ben", "p2", { pin: link }).commit());
    expect(await uploads()).toBe(1);
  });

  it("requires membership", async () => {
    await assertFails(pinBatch(dbFor("cat"), "cat", "p1", { stamp: false }).commit());
  });

  it.each<[string, Options]>([
    ["a faked username", { pin: { username: "ben" } }],
    ["someone else's account ID", { pin: { ownerId: "ben" } }],
    ["an empty title", { pin: { title: "" } }],
    ["an unknown category", { pin: { category: "ads" } }],
    ["a game name outside Games", { pin: { category: "art" } }],
    ["missing credit", { pin: { madeByMe: false } }],
    ["starting likes", { pin: { likes: 99 } }],
    ["an extra field", { pin: { price: 5 } }],
    ["a non-https link", { pin: { source: "link", imageUrl: "http://example.com/a.png" } }],
    ["a missing picture", { image: null }],
    ["an oversized picture", { image: { data: Bytes.fromUint8Array(new Uint8Array(307_201)) } }],
    ["a picture type that could run scripts", { image: { type: "image/svg+xml" } }],
    ["no counter update", { count: false }],
    ["no activity entry", { activity: null }],
    ["a faked activity name", { activity: { username: "ben" } }],
    ["no rate-limit stamp", { stamp: false }],
  ])("rejects %s", async (_name, options) => {
    await assertFails(pinBatch(dbFor("ana"), "ana", "p1", options).commit());
  });

  it("allows one pin per 30 seconds", async () => {
    const db = dbFor("ana");
    await assertSucceeds(pinBatch(db, "ana", "p1").commit());
    await assertFails(pinBatch(db, "ana", "p2").commit());
    await join("ana", { lastPinAt: Timestamp.fromMillis(Date.now() - 31_000), lastPinId: "p1" });
    await assertSucceeds(pinBatch(db, "ana", "p2").commit());
  });

  it("can't slip two pins into one batch", async () => {
    const db = dbFor("ana");
    const batch = pinBatch(db, "ana", "p1", { pin: link });
    batch.set(doc(db, "pins/p2"), {
      title: "Second", caption: "", category: "art", game: "", madeByMe: true, credit: "",
      ...link, username: "ana", ownerId: "ana", timestamp: serverTimestamp(), likes: 0,
    });
    batch.set(doc(db, "activity/p2"), {
      uid: "ana", username: "ana", timeZone: "UTC", device: "Mac", timestamp: serverTimestamp(),
    });
    await assertFails(batch.commit());
  });
});

describe("removing", () => {
  it("is for the pin's owner, and frees space", async () => {
    await pinBatch(dbFor("ana"), "ana", "p1").commit();
    await assertFails(removeBatch(dbFor("ben"), "p1").commit());
    await assertFails(deleteDoc(doc(dbFor("ana"), "pins/p1")));
    await assertFails(deleteDoc(doc(dbFor("ana"), "images/p1")));
    await assertSucceeds(removeBatch(dbFor("ana"), "p1").commit());
    expect(await uploads()).toBe(0);
  });

  it("is also for the site owner", async () => {
    await pinBatch(dbFor("ana"), "ana", "p1").commit();
    await asOwner((db) => setDoc(doc(db, "admins/ben"), {}));
    await assertSucceeds(removeBatch(dbFor("ben"), "p1").commit());
  });

  it("doesn't let the counter move on its own", async () => {
    await pinBatch(dbFor("ana"), "ana", "p1").commit();
    const stats = doc(dbFor("ana"), "stats/board");
    await assertFails(setDoc(stats, { uploads: 0, lastPinId: "p1" }));
    await assertFails(setDoc(stats, { uploads: 2, lastPinId: "p9" }));
  });
});

describe("freezing", () => {
  it("stops new pins at 2,500 uploads, and reopens when one is removed", async () => {
    await pinBatch(dbFor("ana"), "ana", "p1").commit();
    await asOwner((db) => setDoc(doc(db, "stats/board"), { uploads: 2500, lastPinId: "p1" }));
    await assertFails(pinBatch(dbFor("ben"), "ben", "p2").commit());
    await assertFails(pinBatch(dbFor("ben"), "ben", "p3", { pin: link }).commit());
    await assertSucceeds(getDocs(collection(visitor(), "pins")));
    await assertSucceeds(removeBatch(dbFor("ana"), "p1").commit());
    await assertSucceeds(pinBatch(dbFor("ben"), "ben", "p2").commit());
  });

  it("can be switched on by hand", async () => {
    await asOwner((db) => setDoc(doc(db, "config/board"), { frozen: true }));
    await assertFails(pinBatch(dbFor("ana"), "ana", "p1").commit());
    await asOwner((db) => setDoc(doc(db, "config/board"), { frozen: false }));
    await assertSucceeds(pinBatch(dbFor("ana"), "ana", "p1").commit());
  });
});

describe("likes", () => {
  const like = (db: Firestore, uid: string, by = 1) => {
    const batch = writeBatch(db);
    batch.set(doc(db, "likes", `p1_${uid}`), { pinId: "p1", uid });
    batch.update(doc(db, "pins/p1"), { likes: increment(by) });
    return batch.commit();
  };

  beforeEach(() => pinBatch(dbFor("ana"), "ana", "p1").commit());

  it("count once per member and can be taken back", async () => {
    const db = dbFor("ben");
    await assertSucceeds(like(db, "ben"));
    await assertFails(like(db, "ben"));
    await assertSucceeds(getDocs(query(collection(db, "likes"), where("uid", "==", "ben"))));
    const undo = writeBatch(db);
    undo.delete(doc(db, "likes/p1_ben"));
    undo.update(doc(db, "pins/p1"), { likes: increment(-1) });
    await assertSucceeds(undo.commit());
  });

  it("can't be inflated or used to edit a pin", async () => {
    const db = dbFor("ben");
    await assertFails(like(db, "ben", 5));
    await assertFails(like(db, "ana"));
    await assertFails(updateDoc(doc(db, "pins/p1"), { likes: increment(1) }));
    await assertFails(updateDoc(doc(dbFor("ana"), "pins/p1"), { title: "New" }));
  });
});

describe("private records", () => {
  beforeEach(() => pinBatch(dbFor("ana"), "ana", "p1").commit());

  it("keeps the activity log unreadable from the site", async () => {
    await assertFails(getDoc(doc(dbFor("ana"), "activity/p1")));
    await assertFails(getDoc(doc(dbFor("ben"), "members/ana")));
  });

  it("shows reports only to the site owner", async () => {
    const report = {
      pinId: "p1", uid: "ben", username: "ben", reason: "spam", timestamp: serverTimestamp(),
    };
    await assertSucceeds(setDoc(doc(dbFor("ben"), "reports/p1_ben"), report));
    await assertFails(getDocs(collection(dbFor("ana"), "reports")));
    await asOwner((db) => setDoc(doc(db, "admins/ana"), {}));
    await assertSucceeds(getDocs(collection(dbFor("ana"), "reports")));
  });
});
