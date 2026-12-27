import {
  Bytes,
  Timestamp,
  collection,
  doc,
  getDoc,
  increment,
  limit,
  onSnapshot,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  where,
  type DocumentData,
} from "firebase/firestore";
import { db } from "../firebase";
import type { Category, Pin } from "../types";
import { describeDevice, timeZone } from "./device";
import { CATEGORIES, type ValidPin } from "./validatePin";

export const PAGE_SIZE = 24;

const pins = collection(db, "pins");
const likes = collection(db, "likes");
const statsDoc = doc(db, "stats", "board");
const imageDoc = (pinId: string) => doc(db, "images", pinId);

const str = (v: unknown): string => (typeof v === "string" ? v : "");
const isCategory = (v: unknown): v is Category => CATEGORIES.some((c) => c.value === v);

/** Converts raw Firestore data into a well-typed Pin, tolerating malformed documents. */
export const normalizePin = (id: string, data: DocumentData): Pin => ({
  id,
  title: str(data.title) || "Untitled",
  caption: str(data.caption),
  category: isCategory(data.category) ? data.category : "other",
  game: str(data.game),
  madeByMe: data.madeByMe === true,
  credit: str(data.credit),
  source: data.source === "link" ? "link" : "upload",
  imageUrl: str(data.imageUrl) || null,
  username: str(data.username) || "unknown",
  ownerId: str(data.ownerId),
  createdAt: data.timestamp instanceof Timestamp ? data.timestamp.toMillis() : null,
  likes: typeof data.likes === "number" ? data.likes : 0,
});

export interface PinsPage {
  pins: Pin[];
  hasMore: boolean;
}

/**
 * Live-subscribes to the newest `count` pins. "Load more" re-subscribes with a
 * larger count, which re-reads the visible page but keeps every loaded pin live
 * through a single listener. `onUnreachable` fires when the server can't be reached
 * and there is nothing to show; the listener keeps trying, so `onData` may follow.
 */
export const subscribeToPins = (
  count: number,
  onData: (page: PinsPage) => void,
  onUnreachable: (error?: Error) => void
): (() => void) =>
  onSnapshot(
    query(pins, orderBy("timestamp", "desc"), limit(count)),
    { includeMetadataChanges: true },
    (snap) => {
      // An empty result from the local cache means "no answer yet", not "no pins".
      if (snap.empty && snap.metadata.fromCache) onUnreachable();
      else onData({ pins: snap.docs.map((d) => normalizePin(d.id, d.data())), hasMore: snap.size >= count });
    },
    onUnreachable
  );

/** Reads one pin, for links to pins that aren't loaded. Null if it was removed. */
export const getPin = async (pinId: string): Promise<Pin | null> => {
  const snap = await getDoc(doc(pins, pinId));
  const data = snap.data();
  return data ? normalizePin(snap.id, data) : null;
};

export interface Author {
  uid: string;
  username: string;
}

// Writes use transactions rather than batches because a transaction gives up with an
// error when the server is unreachable or over quota, while a batch waits forever.

/** Creates a pin with its picture, activity entry, and rate-limit stamp, all or nothing. */
export const createPin = async (pin: ValidPin, picture: Blob | null, author: Author): Promise<void> => {
  const ref = doc(pins);
  const bytes = picture && Bytes.fromUint8Array(new Uint8Array(await picture.arrayBuffer()));

  await runTransaction(db, async (tx) => {
    tx.set(ref, {
      ...pin,
      source: bytes ? "upload" : "link",
      username: author.username,
      ownerId: author.uid,
      timestamp: serverTimestamp(),
      likes: 0,
    });
    if (bytes) {
      tx.set(imageDoc(ref.id), { data: bytes, type: picture.type });
      tx.set(statsDoc, { uploads: increment(1), lastPinId: ref.id }, { merge: true });
    }
    tx.set(doc(db, "activity", ref.id), {
      uid: author.uid,
      username: author.username,
      timeZone: timeZone(),
      device: describeDevice(navigator.userAgent),
      timestamp: serverTimestamp(),
    });
    tx.update(doc(db, "members", author.uid), {
      lastPinAt: serverTimestamp(),
      lastPinId: ref.id,
    });
  });
};

export const deletePin = (pin: Pin): Promise<void> =>
  runTransaction(db, async (tx) => {
    tx.delete(doc(pins, pin.id));
    if (pin.source === "upload") {
      tx.delete(imageDoc(pin.id));
      tx.set(statsDoc, { uploads: increment(-1), lastPinId: pin.id }, { merge: true });
    }
  });

export const setLiked = (pinId: string, uid: string, liked: boolean): Promise<void> =>
  runTransaction(db, async (tx) => {
    const like = doc(likes, `${pinId}_${uid}`);
    if (liked) tx.set(like, { pinId, uid });
    else tx.delete(like);
    tx.update(doc(pins, pinId), { likes: increment(liked ? 1 : -1) });
  });

/** Follows the IDs of pins this member has liked. */
export const subscribeToMyLikes = (uid: string, onData: (pinIds: Set<string>) => void): (() => void) =>
  onSnapshot(
    query(likes, where("uid", "==", uid)),
    (snap) => onData(new Set(snap.docs.map((d) => str(d.get("pinId"))))),
    () => {} // signing out ends this listener with an error
  );

export const reportPin = (pinId: string, author: Author, reason: string): Promise<void> =>
  runTransaction(db, async (tx) => {
    tx.set(doc(db, "reports", `${pinId}_${author.uid}`), {
      pinId,
      uid: author.uid,
      username: author.username,
      reason: reason.trim().slice(0, 200),
      timestamp: serverTimestamp(),
    });
  });

/** Site owner only: how many reports each pin has. */
export const subscribeToReports = (onData: (counts: Map<string, number>) => void): (() => void) =>
  onSnapshot(
    collection(db, "reports"),
    (snap) => {
      const counts = new Map<string, number>();
      for (const d of snap.docs) {
        const id = str(d.get("pinId"));
        counts.set(id, (counts.get(id) ?? 0) + 1);
      }
      onData(counts);
    },
    () => {}
  );

const uploadUrls = new Map<string, Promise<string>>();

/**
 * Returns an object URL for an uploaded picture. Pictures never change, so each is
 * downloaded once and kept in the browser's cache to save Firebase quota.
 */
export const loadUpload = (pinId: string): Promise<string> => {
  let url = uploadUrls.get(pinId);
  if (!url) {
    url = fetchUpload(pinId).then((blob) => URL.createObjectURL(blob));
    url.catch(() => uploadUrls.delete(pinId)); // allow a retry
    uploadUrls.set(pinId, url);
  }
  return url;
};

const fetchUpload = async (pinId: string): Promise<Blob> => {
  // Cache storage can be missing or blocked (private windows), so it is best effort.
  const cache = await globalThis.caches?.open("cork-pictures").catch(() => undefined);
  const key = `/cork-pictures/${pinId}`;
  const hit = await cache?.match(key).catch(() => undefined);
  if (hit) return hit.blob();

  const snap = await getDoc(imageDoc(pinId));
  const data: unknown = snap.get("data");
  if (!(data instanceof Bytes)) throw new Error(`No picture for pin ${pinId}`);
  // Only the two allowed types, whatever the document says.
  const type = snap.get("type") === "image/jpeg" ? "image/jpeg" : "image/webp";
  const blob = new Blob([data.toUint8Array() as Uint8Array<ArrayBuffer>], { type });
  await cache?.put(key, new Response(blob, { headers: { "Content-Type": type } })).catch(() => {});
  return blob;
};
