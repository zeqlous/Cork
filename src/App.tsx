import React, { useCallback, useDeferredValue, useEffect, useMemo, useState } from "react";
import type { Pin, SortOption } from "./types";
import { initialSession, signOut, subscribeToSession, type Session } from "./lib/accounts";
import { isOverQuota, subscribeToFreeze, type FreezeReason } from "./lib/board";
import { errorCode } from "./lib/errorCode";
import { examplesFor } from "./lib/examplePins";
import { NO_FILTERS, countActiveFilters, filterAndSort, type FilterState } from "./lib/filterAndSort";
import { creditLine, formatDate } from "./lib/format";
import { closePin, openPin, pinLink, subscribeToLinkedPin } from "./lib/pinLink";
import {
  PAGE_SIZE,
  deletePin,
  getPin,
  reportPin,
  setLiked,
  subscribeToMyLikes,
  subscribeToPins,
  subscribeToReports,
} from "./lib/pins";
import { THEMES, applyTheme, loadTheme, type Theme } from "./lib/theme";
import { AccountModal } from "./components/AccountModal";
import { AskModal } from "./components/AskModal";
import { Card } from "./components/Card";
import { FilterBar } from "./components/FilterBar";
import { HelpModal } from "./components/HelpModal";
import { Icon } from "./components/Icon";
import { Modal } from "./components/Modal";
import { PinImage } from "./components/PinImage";
import { PinModal } from "./components/PinModal";
import { Select } from "./components/Select";

type Status = "loading" | "ready" | "error" | "frozen";
type Dialog = "help" | "account" | "pin" | null;

const SORT_OPTIONS: { value: SortOption; label: string }[] = [
  { value: "newest", label: "Newest" },
  { value: "oldest", label: "Oldest" },
  { value: "mostLiked", label: "Most liked" },
];

// Each theme is shown with its own board and pin colors.
const THEME_OPTIONS = THEMES.map((t) => ({
  ...t,
  adornment: (
    <span
      className={`swatch ${t.value === "default" ? "theme-default" : t.value}`}
      aria-hidden="true"
    />
  ),
}));

const FREEZE_MESSAGES: Record<Exclude<FreezeReason, null>, string> = {
  full: "The board is full, so it's frozen. You can still look around.",
  paused: "The board is frozen for now. You can still look around.",
};

const failureMessage = (err: unknown, fallback: string): string => {
  console.error(fallback, err);
  return errorCode(err) === "resource-exhausted"
    ? "Cork is frozen for now. Please try again later."
    : fallback;
};

const openLinked = (pin: Pin) => openPin(pin.id);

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

  const [session, setSession] = useState<Session>(initialSession);
  const [myLikes, setMyLikes] = useState(NO_LIKES);
  const [reports, setReports] = useState(NO_REPORTS);

  const [searchTerm, setSearchTerm] = useState("");
  const deferredSearch = useDeferredValue(searchTerm);
  const [sortMode, setSortMode] = useState<SortOption>("newest");
  const [filters, setFilters] = useState<FilterState>(NO_FILTERS);
  const [theme, setTheme] = useState<Theme>(loadTheme);

  const [dialog, setDialog] = useState<Dialog>(null);
  const [pinAfterSignIn, setPinAfterSignIn] = useState(false);
  const [asking, setAsking] = useState<{ action: "remove" | "report"; pin: Pin } | null>(null);
  const [linkedId, setLinkedId] = useState<string | null>(null);
  const [fetchedPin, setFetchedPin] = useState<Pin | null>(null);
  const [notice, setNotice] = useState("");

  const member = session.status === "member" ? session : null;
  const uid = member?.uid ?? null;
  const shownName = session.status === "visitor" ? null : session.username;
  const isSigningIn = session.status === "loading";
  const isAdmin = member?.isAdmin ?? false;

  useEffect(() => applyTheme(theme), [theme]);
  useEffect(() => subscribeToSession(setSession), []);
  useEffect(() => subscribeToFreeze(setFreeze), []);
  useEffect(() => subscribeToLinkedPin(setLinkedId), []);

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

  // The pin open at full size is the one in the address bar. A link can name a pin that
  // hasn't been loaded yet, so those are fetched on their own.
  const loadedPin = linkedId
    ? [...pins, ...examplesFor(0)].find((p) => p.id === linkedId)
    : undefined;
  const viewing = linkedId
    ? (loadedPin ?? (fetchedPin?.id === linkedId ? fetchedPin : null))
    : null;
  const mustFetch = linkedId !== null && !loadedPin && status === "ready";

  useEffect(() => {
    if (!mustFetch || !linkedId) return;
    let cancelled = false;
    const giveUp = (message: string) => {
      setFetchedPin(null);
      setNotice(message);
      closePin();
    };
    getPin(linkedId).then(
      (pin) => {
        if (cancelled) return;
        if (pin) setFetchedPin(pin);
        else giveUp("That pin isn't on the board anymore.");
      },
      (err) => !cancelled && giveUp(failureMessage(err, "Couldn't open that pin. Please try again."))
    );
    return () => {
      cancelled = true;
    };
  }, [mustFetch, linkedId]);

  // A quiet board is topped up with examples, always after the real pins.
  const examples = useMemo(
    () => (status === "ready" ? examplesFor(pins.length) : []),
    [status, pins.length]
  );
  const visiblePins = useMemo(
    () =>
      [pins, examples].flatMap((group) =>
        filterAndSort(group, deferredSearch, sortMode, filters, uid)
      ),
    [pins, examples, deferredSearch, sortMode, filters, uid]
  );

  const openAccount = useCallback((thenPin: boolean) => {
    setPinAfterSignIn(thenPin);
    setDialog("account");
  }, []);

  const startPin = () => {
    if (freeze) setNotice(FREEZE_MESSAGES[freeze]);
    else if (member) setDialog("pin");
    else if (isSigningIn) {
      // Opens as soon as we know whether this is a member (the form) or not (sign in).
      setPinAfterSignIn(true);
      setDialog("pin");
    } else openAccount(true);
  };

  const handleLike = useCallback(
    async (pin: Pin, liked: boolean) => {
      if (isSigningIn) return setNotice("Still signing you in. Try again in a moment.");
      if (!uid) return openAccount(false);
      try {
        await setLiked(pin.id, uid, liked);
      } catch (err) {
        setNotice(failureMessage(err, "Couldn't save that like. Please try again."));
      }
    },
    [uid, isSigningIn, openAccount]
  );

  const askRemove = useCallback((pin: Pin) => setAsking({ action: "remove", pin }), []);
  const askReport = useCallback((pin: Pin) => setAsking({ action: "report", pin }), []);

  const confirmRemove = async (pin: Pin): Promise<string | null> => {
    try {
      await deletePin(pin);
      setNotice("Pin removed.");
      return null;
    } catch (err) {
      return failureMessage(err, "Couldn't remove that pin. Please try again.");
    }
  };

  const confirmReport = async (pin: Pin, reason: string): Promise<string | null> => {
    if (!member) return "Please sign in to report a pin.";
    try {
      await reportPin(pin.id, member, reason);
      setNotice("Thanks. The site owner will see your report.");
      return null;
    } catch (err) {
      return failureMessage(err, "Couldn't send that report. You may have reported this pin already.");
    }
  };

  const copyLink = async (pin: Pin) => {
    try {
      await navigator.clipboard.writeText(pinLink(pin.id));
      setNotice("Link copied.");
    } catch {
      setNotice("Couldn't copy the link. You can copy it from the address bar.");
    }
  };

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
      <header className="site-header">
        <div className="header-row">
          <a className="brand" href={import.meta.env.BASE_URL}>
            <img src={`${import.meta.env.BASE_URL}favicon.svg`} alt="" />
            <div>
              <h1>Cork</h1>
              <p className="tagline">A shared wall for cool things</p>
            </div>
          </a>

          <div className="search" role="search">
            <label htmlFor="search-input" className="sr-only">
              Search pins
            </label>
            <Icon name="search" />
            <input
              id="search-input"
              type="search"
              placeholder="Search titles, games, people"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>

          <div className="account">
            {shownName && <span className="account-name">{shownName}</span>}
            {session.status === "visitor" && (
              <button type="button" className="bar-btn" onClick={() => openAccount(false)}>
                Sign in
              </button>
            )}
            {session.status === "needsInvite" && (
              <button type="button" className="bar-btn" onClick={() => openAccount(false)}>
                Finish joining
              </button>
            )}
            {shownName && (
              <button
                type="button"
                className="bar-btn"
                disabled={isSigningIn}
                onClick={() => void signOut()}
              >
                Sign out
              </button>
            )}
          </div>

          <button
            type="button"
            className="primary-btn pin-btn"
            onClick={startPin}
            disabled={status === "frozen"}
          >
            <Icon name="plus" /> Pin something
          </button>
        </div>

        <div className="toolbar">
          <FilterBar
            value={filters}
            onChange={setFilters}
            canFilterMine={member !== null}
            resultCount={visiblePins.length}
            loadedCount={pins.length + examples.length}
          />

          <Select label="Sort" inline value={sortMode} options={SORT_OPTIONS} onChange={setSortMode} />
          <Select label="Theme" inline value={theme} options={THEME_OPTIONS} onChange={setTheme} />
        </div>
      </header>

      <main>
        <p className="sr-only" role="status">
          {status === "ready" && isNarrowed ? `${visiblePins.length} pins match.` : ""}
        </p>

        {freeze && status === "ready" && (
          <div className="board-note">
            <p>{FREEZE_MESSAGES[freeze]}</p>
          </div>
        )}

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

        {status === "ready" && pins.length === 0 && (
          <div className="board-note">
            <p>Nothing pinned yet. These examples make way as real pins arrive.</p>
            {!freeze && (
              <button type="button" className="primary-btn" onClick={startPin}>
                Pin the first thing
              </button>
            )}
          </div>
        )}

        {status === "ready" && visiblePins.length === 0 && (
          <div className="status-panel">
            <h2>Nothing here matches.</h2>
            <p>Try something else{hasMore ? ", or load more pins below" : ""}.</p>
            <button type="button" className="primary-btn" onClick={clearAll}>
              Show everything
            </button>
          </div>
        )}

        {status === "ready" && visiblePins.length > 0 && (
          <div className="board-grid">
            {visiblePins.map((pin) => (
              <Card
                key={pin.id}
                pin={pin}
                isLiked={myLikes.has(pin.id)}
                canRemove={pin.source !== "example" && (isAdmin || (uid !== null && pin.ownerId === uid))}
                canReport={pin.source !== "example" && uid !== null && pin.ownerId !== uid}
                reportCount={reports.get(pin.id) ?? 0}
                onLike={handleLike}
                onView={openLinked}
                onReport={askReport}
                onRemove={askRemove}
              />
            ))}
          </div>
        )}

        {status === "ready" && hasMore && (
          <div className="load-more">
            <button type="button" className="secondary-btn" onClick={() => setPageCount((n) => n + PAGE_SIZE)}>
              Load more
            </button>
          </div>
        )}
      </main>

      <div className="toast" role="status">
        {notice}
      </div>

      <footer className="site-footer">
        <div>
          <p>Anyone can look around. Pinning is by invite.</p>
          <button type="button" onClick={() => setDialog("help")}>
            About Cork
          </button>
          <a href="https://github.com/zeqlous/Cork">Source on GitHub</a>
        </div>
      </footer>

      {dialog === "pin" && member && <PinModal author={member} onClose={() => setDialog(null)} />}
      {(dialog === "account" || (dialog === "pin" && !member && !isSigningIn)) && (
        <AccountModal
          needsInvite={session.status === "needsInvite"}
          onClose={() => setDialog(null)}
          onDone={() => setDialog(pinAfterSignIn ? "pin" : null)}
        />
      )}
      {asking?.action === "remove" && (
        <AskModal
          title="Remove this pin?"
          message={`"${asking.pin.title}" will be taken off the board for everyone. This can't be undone.`}
          confirmLabel="Remove pin"
          onConfirm={() => confirmRemove(asking.pin)}
          onClose={() => setAsking(null)}
        />
      )}
      {asking?.action === "report" && (
        <AskModal
          title="Report this pin?"
          message={`Your report about "${asking.pin.title}" goes only to the site owner.`}
          confirmLabel="Send report"
          reasonLabel="What's wrong with it? (optional)"
          onConfirm={(reason) => confirmReport(asking.pin, reason)}
          onClose={() => setAsking(null)}
        />
      )}
      <HelpModal isOpen={dialog === "help"} onClose={() => setDialog(null)} />
      <Modal isOpen={viewing !== null} onClose={closePin} title={viewing?.title ?? ""} wide>
        {viewing && (
          <>
            <PinImage pin={viewing} width={1600} />
            <div className="view-details">
              {viewing.caption && <p>{viewing.caption}</p>}
              <p className="meta-info">
                {creditLine(viewing)}
                {viewing.source === "example"
                  ? ". Example pin."
                  : `. Pinned by ${viewing.username}, ${formatDate(viewing.createdAt)}.`}
              </p>
              {viewing.source !== "example" && (
                <button type="button" className="text-btn" onClick={() => void copyLink(viewing)}>
                  <Icon name="link" /> Copy link
                </button>
              )}
            </div>
          </>
        )}
      </Modal>
    </>
  );
};

export default App;
