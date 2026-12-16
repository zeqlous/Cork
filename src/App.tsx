import React, { useCallback, useDeferredValue, useEffect, useMemo, useState } from "react";
import { onAuthStateChanged } from "firebase/auth";
import { auth } from "./firebase";
import type { Post, SortOption } from "./types";
import { PAGE_SIZE, deletePost, subscribeToPosts } from "./lib/posts";
import { filterAndSort } from "./lib/filterAndSort";
import { THEMES, applyTheme, isTheme, loadTheme, type Theme } from "./lib/theme";
import { Card } from "./components/Card";
import { PostModal } from "./components/PostModal";
import { HelpModal } from "./components/HelpModal";

type Status = "loading" | "ready" | "error";

const SORT_OPTIONS: { value: SortOption; label: string }[] = [
  { value: "newest", label: "Newest" },
  { value: "oldest", label: "Oldest" },
  { value: "title", label: "Name (A-Z)" },
  { value: "priceAsc", label: "Price: Low to High" },
  { value: "priceDesc", label: "Price: High to Low" },
];

const SKELETON_COUNT = 8;

export const App: React.FC = () => {
  const [posts, setPosts] = useState<Post[]>([]);
  const [status, setStatus] = useState<Status>("loading");
  const [hasMore, setHasMore] = useState(false);
  const [pageCount, setPageCount] = useState(PAGE_SIZE);
  const [retryKey, setRetryKey] = useState(0);
  const [uid, setUid] = useState<string | null>(null);

  const [searchTerm, setSearchTerm] = useState("");
  const deferredSearch = useDeferredValue(searchTerm);
  const [sortMode, setSortMode] = useState<SortOption>("newest");
  const [theme, setTheme] = useState<Theme>(loadTheme);
  const [isPostOpen, setIsPostOpen] = useState(false);
  const [isHelpOpen, setIsHelpOpen] = useState(false);
  const [notice, setNotice] = useState("");

  useEffect(() => applyTheme(theme), [theme]);

  useEffect(() => onAuthStateChanged(auth, (user) => setUid(user?.uid ?? null)), []);

  useEffect(
    () =>
      subscribeToPosts(
        pageCount,
        (page) => {
          setPosts(page.posts);
          setHasMore(page.hasMore);
          setStatus("ready");
        },
        (error) => {
          console.error("Error loading posts from Firebase:", error);
          setStatus("error");
        }
      ),
    [pageCount, retryKey]
  );

  const visiblePosts = useMemo(
    () => filterAndSort(posts, deferredSearch, sortMode),
    [posts, deferredSearch, sortMode]
  );

  const handleDelete = useCallback(async (id: string) => {
    try {
      await deletePost(id);
      setNotice("Listing removed.");
    } catch (err) {
      console.error("Error deleting post:", err);
      setNotice("Couldn't remove that listing. Please try again.");
      throw err;
    }
  }, []);

  const retry = () => {
    setStatus("loading");
    setRetryKey((k) => k + 1);
  };

  const isSearching = deferredSearch.trim().length > 0;

  return (
    <>
      <header>
        <h1>Cork</h1>
      </header>

      <div className="top-bar" role="search">
        <label htmlFor="search-input" className="sr-only">
          Search items or sellers
        </label>
        <input
          id="search-input"
          type="search"
          placeholder="Search items or sellers..."
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
        />

        <label htmlFor="sort-select" className="sr-only">
          Sort items
        </label>
        <select
          id="sort-select"
          value={sortMode}
          onChange={(e) => setSortMode(e.target.value as SortOption)}
        >
          {SORT_OPTIONS.map((o) => (
            <option key={o.value} value={o.value}>
              Sort by: {o.label}
            </option>
          ))}
        </select>

        <label htmlFor="theme-select" className="sr-only">
          Select theme
        </label>
        <select
          id="theme-select"
          value={theme}
          onChange={(e) => isTheme(e.target.value) && setTheme(e.target.value)}
        >
          {THEMES.map((t) => (
            <option key={t.value} value={t.value}>
              Theme: {t.label}
            </option>
          ))}
        </select>
      </div>

      <main>
        <p className="sr-only" role="status" aria-live="polite">
          {notice ||
            (status === "ready" && isSearching ? `${visiblePosts.length} listings match.` : "")}
        </p>

        {status === "error" && (
          <div className="status-panel" role="alert">
            <h2>Couldn't load the board.</h2>
            <p>Check your connection and try again.</p>
            <button type="button" className="primary-btn" onClick={retry}>
              Retry
            </button>
          </div>
        )}

        {status === "loading" && (
          <div className="board-grid" aria-busy="true" aria-label="Loading listings">
            {Array.from({ length: SKELETON_COUNT }, (_, i) => (
              <div key={i} className="card-skeleton" aria-hidden="true" />
            ))}
          </div>
        )}

        {status === "ready" && visiblePosts.length === 0 && (
          <div className="status-panel">
            {isSearching ? (
              <>
                <h2>No listings match "{deferredSearch.trim()}".</h2>
                <p>Try a different search{hasMore ? ", or load more listings below" : ""}.</p>
              </>
            ) : (
              <>
                <h2>The board is empty.</h2>
                <p>Be the first to pin something!</p>
                <button type="button" className="primary-btn" onClick={() => setIsPostOpen(true)}>
                  Create a listing
                </button>
              </>
            )}
          </div>
        )}

        {status === "ready" && visiblePosts.length > 0 && (
          <div className="board-grid">
            {visiblePosts.map((item) => (
              <Card
                key={item.id}
                item={item}
                isOwner={uid !== null && item.ownerId === uid}
                onDelete={handleDelete}
              />
            ))}
          </div>
        )}

        {status === "ready" && hasMore && (
          <div className="load-more">
            <button type="button" onClick={() => setPageCount((n) => n + PAGE_SIZE)}>
              Load more
            </button>
          </div>
        )}
      </main>

      <button className="fab-help" onClick={() => setIsHelpOpen(true)} aria-label="Open help guide">
        ?
      </button>

      <button className="fab" onClick={() => setIsPostOpen(true)} aria-label="Create a new post">
        +
      </button>

      <PostModal isOpen={isPostOpen} onClose={() => setIsPostOpen(false)} />
      <HelpModal isOpen={isHelpOpen} onClose={() => setIsHelpOpen(false)} />
    </>
  );
};

export default App;
