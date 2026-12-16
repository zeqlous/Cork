import {
  Timestamp,
  deleteDoc,
  doc,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  writeBatch,
  type DocumentData,
  type QueryDocumentSnapshot,
} from "firebase/firestore";
import { db, ensureSignedIn, itemsCollection } from "../firebase";
import type { Post } from "../types";
import type { ValidPost } from "./validatePost";

export const PAGE_SIZE = 24;

const str = (v: unknown): string => (typeof v === "string" ? v : "");

/** Accepts numbers and legacy strings like "$1,250.00". Returns 0 if unparseable. */
export const parsePrice = (v: unknown): number => {
  if (typeof v === "number" && Number.isFinite(v)) return v;
  if (typeof v === "string") {
    const n = Number(v.replace(/[^0-9.]/g, ""));
    return Number.isFinite(n) ? n : 0;
  }
  return 0;
};

const toMillis = (v: unknown): number | null => {
  if (v instanceof Timestamp) return v.toMillis();
  if (v instanceof Date) return v.getTime();
  if (typeof v === "number") return v;
  return null;
};

/** Converts raw Firestore data into a well-typed Post, tolerating legacy and malformed documents. */
export const normalizePost = (id: string, data: DocumentData): Post => ({
  id,
  title: str(data.title) || "Untitled Item",
  price: parsePrice(data.price),
  description: str(data.description),
  seller: str(data.seller) || "Anonymous",
  imageUrl: str(data.imageUrl) || null,
  createdAt: toMillis(data.timestamp),
  ownerId: str(data.ownerId) || null,
});

const fromSnapshot = (d: QueryDocumentSnapshot): Post =>
  // "estimate" fills in pending serverTimestamp() values locally, so a new post
  // sorts to the top immediately instead of briefly appearing with no date.
  normalizePost(d.id, d.data({ serverTimestamps: "estimate" }));

export interface PostsPage {
  posts: Post[];
  hasMore: boolean;
}

/**
 * Live-subscribes to the newest `count` posts. Pagination works by
 * re-subscribing with a larger count. That re-reads the visible page on each
 * "Load more", but keeps every loaded post live (new posts, deletions) with a
 * single listener. Cursor-based pages with one listener each would save reads
 * at large scale and are not worth the complexity for a demo board.
 */
export const subscribeToPosts = (
  count: number,
  onData: (page: PostsPage) => void,
  onError: (error: Error) => void
): (() => void) => {
  const q = query(itemsCollection, orderBy("timestamp", "desc"), limit(count));
  return onSnapshot(
    q,
    (snap) => onData({ posts: snap.docs.map(fromSnapshot), hasMore: snap.size >= count }),
    onError
  );
};

/** Creates a post and stamps the author's rate-limit doc in the same atomic batch. */
export const createPost = async (post: ValidPost): Promise<void> => {
  const user = await ensureSignedIn();
  const batch = writeBatch(db);
  batch.set(doc(itemsCollection), {
    ...post,
    ownerId: user.uid,
    timestamp: serverTimestamp(),
  });
  batch.set(doc(db, "users", user.uid), { lastPostAt: serverTimestamp() });
  await batch.commit();
};

export const deletePost = async (id: string): Promise<void> => {
  await ensureSignedIn();
  await deleteDoc(doc(itemsCollection, id));
};

/** Firestore error code, if any (e.g. "permission-denied"). */
export const errorCode = (err: unknown): string | undefined =>
  typeof err === "object" && err !== null && "code" in err && typeof err.code === "string"
    ? err.code
    : undefined;
