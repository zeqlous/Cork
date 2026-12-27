export type Category = "games" | "art" | "other";

/** A pin as rendered by the app, normalized from a Firestore document. */
export interface Pin {
  id: string;
  title: string;
  caption: string;
  category: Category;
  /** Name of the game, for game pins. Empty otherwise. */
  game: string;
  madeByMe: boolean;
  /** Who made it, when that isn't the person who pinned it. */
  credit: string;
  /**
   * "upload" pictures live in images/{id}; "link" pictures live at imageUrl.
   * "example" pins are built into the site (lib/examplePins.ts) and never stored.
   */
  source: "upload" | "link" | "example";
  imageUrl: string | null;
  username: string;
  ownerId: string;
  /** Epoch milliseconds. */
  createdAt: number | null;
  likes: number;
}

/** Text fields a member fills in to create a pin. */
export interface PinInput {
  title: string;
  caption: string;
  category: Category;
  game: string;
  madeByMe: boolean;
  credit: string;
  imageUrl: string;
}

export type SortOption = "newest" | "oldest" | "mostLiked";
