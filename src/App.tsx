import React, { useCallback, useDeferredValue, useEffect, useMemo, useState } from "react";
import type { Pin, SortOption } from "./types";
import { signOut, subscribeToSession, type Session } from "./lib/accounts";
import { isOverQuota, subscribeToFreeze, type FreezeReason } from "./lib/board";
import { errorCode } from "./lib/errorCode";
import { NO_FILTERS, countActiveFilters, filterAndSort, type FilterState } from "./lib/filterAndSort";
import {
  PAGE_SIZE,
  deletePin,
  reportPin,
  setLiked,
  subscribeToMyLikes,
  subscribeToPins,
  subscribeToReports,
} from "./lib/pins";
import { THEMES, applyTheme, isTheme, loadTheme, type Theme } from "./lib/theme";
import { AccountModal } from "./components/AccountModal";
import { Card } from "./components/Card";
import { FilterBar } from "./components/FilterBar";
import { HelpModal } from "./components/HelpModal";
import { Modal } from "./components/Modal";
import { PinImage } from "./components/PinImage";
import { PinModal } from "./components/PinModal";

type Status = "loading" | "ready" | "error" | "frozen";
type Dialog = "help" | "account" | "pin" | null;

const SORT_OPTIONS: { value: SortOption; label: string }[] = [
  { value: "newest", label: "Newest" },
  { value: "oldest", label: "Oldest" },
  { value: "mostLiked", label: "Most liked" },
];

const FREEZE_MESSAGES: Record<Exclude<FreezeReason, null>, string> = {
  full: "The board is full, so it's frozen. You can still look around.",
  paused: "The board is frozen for now. You can still look around.",
};

const SKELETON_COUNT = 8;
const NO_LIKES: ReadonlySet<string> = new Set();
const NO_REPORTS: ReadonlyMap<string, number> = new Map();

export const App: React.FC = () => {
  const [pins, setPins] = useState<Pin[]>([]);
  const [status, setStatus] = useState<Status>("loading");
  const [hasMore, setHasMore] = useState(false);
  const [pageCount, setPageCount] = useState(PAGE_SIZE);
  const [retryKey, setRetryKey] = useState(0);
  const [freeze, setFreeze] = useState<FreezeReason>(null);

  const [session, setSession] = useState<Session>({ status: "loading" });
  const [myLikes, setMyLikes] = useState(NO_LIKES);
  const [reports, setReports] = useState(NO_REPORTS);

  const [searchTerm, setSearchTerm] = useState("");
  const deferredSearch = useDeferredValue(searchTerm);
  const [sortMode, setSortMode] = useState<SortOption>("newest");
  const [filters, setFilters] = useState<FilterState>(NO_FILTERS);
  const [theme, setTheme] = useState<Theme>(loadTheme);

  const [dialog, setDialog] = useState<Dialog>(null);
  const [pinAfterSignIn, setPinAfterSignIn] = useState(false);
  const [viewing, setViewing] = useState<Pin | null>(null);
  const [notice, setNotice] = useState("");

  const member = session.status === "member" ? session : null;
  const uid = member?.uid ?? null;
  const isAdmin = member?.isAdmin ?? false;

  useEffect(() => applyTheme(theme), [theme]);
  useEffect(() => subscribeToSession(setSession), []);
  useEffect(() => subscribeToFreeze(setFreeze), []);

  useEffect(() => {
    let stopped = false;
    const stop = subscribeToPins(
      pageCount,
      (page) => {
        setPins(page.pins);
        setHasMore(page.hasMore);
        setStatus("ready");
      },
      async (error) => {
        if (error) console.error("Error loading pins:", error);
        const frozen = await isOverQuota();
        // Pins that already loaded stay on screen.
        if (!stopped) setStatus((s) => (s === "ready" ? s : frozen ? "frozen" : "error"));
      }
    );
    return () => {
      stopped = true;
      stop();
    };
  }, [pageCount, retryKey]);

  useEffect(() => {
    if (!uid) return;
    const stop = subscribeToMyLikes(uid, setMyLikes);
    return () => {
      stop();
      setMyLikes(NO_LIKES);
    };
  }, [uid]);

  useEffect(() => {
    if (!isAdmin) return;
    const stop = subscribeToReports(setReports);
    return () => {
      stop();
      setReports(NO_REPORTS);
    };
  }, [isAdmin]);

  useEffect(() => {
    if (!notice) return;
    const id = setTimeout(() => setNotice(""), 5000);
    return () => clearTimeout(id);
  }, [notice]);

  const visiblePins = useMemo(
    () => filterAndSort(pins, deferredSearch, sortMode, filters, uid),
    [pins, deferredSearch, sortMode, filters, uid]
  );

  const openAccount = useCallback((thenPin: boolean) => {
    setPinAfterSignIn(thenPin);
    setDialog("account");
  }, []);

  const startPin = () => {
    if (freeze) setNotice(FREEZE_MESSAGES[freeze]);
    else if (member) setDialog("pin");
    else openAccount(true);
  };

  const explainFailure = useCallback((err: unknown, fallback: string) => {
    console.error(fallback, err);
    setNotice(
      errorCode(err) === "resource-exhausted"
        ? "Cork is frozen for now. Please try again later."
        : fallback
    );
  }, []);

  const handleLike = useCallback(
    async (pin: Pin, liked: boolean) => {
      if (!uid) return openAccount(false);
      try {
        await setLiked(pin.id, uid, liked);
      } catch (err) {
        explainFailure(err, "Couldn't save that like. Please try again.");
      }
    },
    [uid, openAccount, explainFailure]
  );

  const handleRemove = useCallback(
    async (pin: Pin) => {
      if (!window.confirm(`Remove "${pin.title}" from the board?`)) return;
      try {
        await deletePin(pin);
        setNotice("Pin removed.");
      } catch (err) {
        explainFailure(err, "Couldn't remove that pin. Please try again.");
      }
    },
    [explainFailure]
  );

  const username = member?.username;
  const handleReport = useCallback(
    async (pin: Pin) => {
      if (!uid || !username) return;
      const reason = window.prompt(`Report "${pin.title}" to the site owner. What's wrong with it?`);
      if (reason === null) return;
      try {
        await reportPin(pin.id, { uid, username }, reason);
        setNotice("Thanks. The site owner will see your report.");
      } catch (err) {
        explainFailure(err, "Couldn't send that report. You may have reported this pin already.");
      }
    },
    [uid, username, explainFailure]
  );

  const retry = () => {
    setStatus("loading");
    setRetryKey((k) => k + 1);
  };

  const isSearching = deferredSearch.trim().length > 0;
  const isNarrowed = isSearching || countActiveFilters(filters) > 0;
  const clearAll = () => {
    setSearchTerm("");
    setFilters(NO_FILTERS);
  };

  return (
    <>
      <header>
        <h1>Cork</h1>
        <p className="tagline">A shared wall for cool things</p>
      </header>

      <div className="top-bar" role="search">
        <label htmlFor="search-input" className="sr-only">
          Search pins
        </label>
        <input
          id="search-input"
          type="search"
          placeholder="Search titles, games, people..."
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
        />

        <label htmlFor="sort-select" className="sr-only">
          Sort pins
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

        <div className="account">
          {session.status === "visitor" && (
            <button type="button" className="chip" onClick={() => openAccount(false)}>
              Sign in
            </button>
          )}
          {session.status === "needsInvite" && (
            <button type="button" className="chip" onClick={() => openAccount(false)}>
              Finish joining
            </button>
          )}
          {(session.status === "member" || session.status === "needsInvite") && (
            <>
              <span className="account-name">{session.username}</span>
              <button type="button" className="chip" onClick={() => void signOut()}>
                Sign out
              </button>
            </>
          )}
        </div>

        <FilterBar
          value={filters}
          onChange={setFilters}
          canFilterMine={member !== null}
          resultCount={visiblePins.length}
          loadedCount={pins.length}
        />
      </div>

      <main>
        <p className="sr-only" role="status">
          {status === "ready" && isNarrowed ? `${visiblePins.length} pins match.` : ""}
        </p>

        {freeze && status === "ready" && <p className="freeze-banner">{FREEZE_MESSAGES[freeze]}</p>}

        {(status === "error" || status === "frozen") && (
          <div className="status-panel" role="alert">
            <h2>{status === "frozen" ? "Cork is frozen for now." : "Couldn't load the board."}</h2>
            <p>
              {status === "frozen"
                ? "It has used up its free allowance. It will thaw by itself when that resets, so try again later."
                : "Check your connection and try again."}
            </p>
            <button type="button" className="primary-btn" onClick={retry}>
              Retry
            </button>
          </div>
        )}

        {status === "loading" && (
          <div className="board-grid" aria-busy="true" aria-label="Loading pins">
            {Array.from({ length: SKELETON_COUNT }, (_, i) => (
              <div key={i} className="card-skeleton" aria-hidden="true" />
            ))}
          </div>
        )}

        {status === "ready" && visiblePins.length === 0 && (
          <div className="status-panel">
            {isNarrowed ? (
              <>
                <h2>Nothing here matches.</h2>
                <p>Try something else{hasMore ? ", or load more pins below" : ""}.</p>
                <button type="button" className="primary-btn" onClick={clearAll}>
                  Show everything
                </button>
              </>
            ) : (
              <>
                <h2>The wall is empty.</h2>
                <p>Got a good screenshot, or something you made?</p>
                {!freeze && (
                  <button type="button" className="primary-btn" onClick={startPin}>
                    Pin the first thing
                  </button>
                )}
              </>
            )}
          </div>
        )}

        {status === "ready" && visiblePins.length > 0 && (
          <div className="board-grid">
            {visiblePins.map((pin) => (
              <Card
                key={pin.id}
                pin={pin}
                isLiked={myLikes.has(pin.id)}
                canRemove={isAdmin || (uid !== null && pin.ownerId === uid)}
                canReport={uid !== null && pin.ownerId !== uid}
                reportCount={reports.get(pin.id) ?? 0}
                onLike={handleLike}
                onView={setViewing}
                onReport={handleReport}
                onRemove={handleRemove}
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

      <div className="toast" role="status">
        {notice}
      </div>

      <button className="fab-help" onClick={() => setDialog("help")} aria-label="About Cork">
        ?
      </button>
      <button className="fab" onClick={startPin} aria-label="Pin something" disabled={status === "frozen"}>
        +
      </button>

      {dialog === "pin" && member && <PinModal author={member} onClose={() => setDialog(null)} />}
      {dialog === "account" && (
        <AccountModal
          needsInvite={session.status === "needsInvite"}
          onClose={() => setDialog(null)}
          onDone={() => setDialog(pinAfterSignIn ? "pin" : null)}
        />
      )}
      <HelpModal isOpen={dialog === "help"} onClose={() => setDialog(null)} />
      <Modal isOpen={viewing !== null} onClose={() => setViewing(null)} title={viewing?.title ?? ""} wide>
        {viewing && <PinImage pin={viewing} width={1600} />}
      </Modal>
    </>
  );
};

export default App;
