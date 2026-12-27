// A pin's link is the board's address plus "#pin=<id>". The part after "#" never reaches
// the server, so links work on GitHub Pages without any routing.

export const pinIdFromHash = (hash: string): string | null =>
  /^#pin=([\w-]{1,64})$/.exec(hash)?.[1] ?? null;

export const pinLink = (pinId: string): string =>
  `${location.origin}${location.pathname}#pin=${pinId}`;

/** Follows the pin named in the address bar, including Back and Forward. */
export const subscribeToLinkedPin = (onChange: (pinId: string | null) => void): (() => void) => {
  const emit = () => onChange(pinIdFromHash(location.hash));
  window.addEventListener("popstate", emit);
  emit();
  return () => window.removeEventListener("popstate", emit);
};

const announce = () => window.dispatchEvent(new PopStateEvent("popstate"));

export const openPin = (pinId: string) => {
  history.pushState({ fromBoard: true }, "", `#pin=${pinId}`);
  announce();
};

/** Goes back if the pin was opened from the board, so Back doesn't reopen it later. */
export const closePin = () => {
  if ((history.state as { fromBoard?: boolean } | null)?.fromBoard) {
    history.back();
    return;
  }
  history.replaceState(null, "", location.pathname + location.search);
  announce();
};
