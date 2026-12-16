/** A listing as rendered by the app, normalized from a Firestore document. */
export interface Post {
  id: string;
  title: string;
  /** Price in USD. Legacy documents stored a string like "$15.00"; see normalizePost. */
  price: number;
  description: string;
  seller: string;
  imageUrl: string | null;
  /** Epoch milliseconds. Pending server timestamps are estimated locally. */
  createdAt: number | null;
  /** Anonymous-auth UID of the author. Absent on posts created before auth was added. */
  ownerId: string | null;
}

/** Fields a user fills in to create a post. */
export interface PostInput {
  title: string;
  price: string;
  description: string;
  seller: string;
  imageUrl: string;
}

export type SortOption = "newest" | "oldest" | "title" | "priceAsc" | "priceDesc";
