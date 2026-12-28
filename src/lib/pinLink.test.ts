import { beforeEach, describe, expect, it, vi } from "vitest";
import { closePin, openPin, pinIdFromHash, pinLink, subscribeToLinkedPin } from "./pinLink";

beforeEach(() => history.replaceState(null, "", "/Cork/"));

describe("pin links", () => {
  it("round-trips a pin ID", () => {
    expect(pinIdFromHash(new URL(pinLink("aB3-_x")).hash)).toBe("aB3-_x");
  });

  it("ignores anything that isn't a plain ID", () => {
    for (const hash of ["", "#", "#pin=", "#pin=a/b", "#other=a", `#pin=${"a".repeat(65)}`]) {
      expect(pinIdFromHash(hash)).toBeNull();
    }
  });

  it("opens a pin and goes back on close", async () => {
    const seen = vi.fn();
    const stop = subscribeToLinkedPin(seen);
    openPin("abc");
    expect(seen).toHaveBeenLastCalledWith("abc");
    closePin();
    await vi.waitFor(() => expect(seen).toHaveBeenLastCalledWith(null));
    stop();
  });

  it("stays on the board when closing a pin that was opened by its link", () => {
    history.replaceState(null, "", "/Cork/#pin=abc");
    const seen = vi.fn();
    const stop = subscribeToLinkedPin(seen);
    expect(seen).toHaveBeenLastCalledWith("abc");
    closePin();
    expect(seen).toHaveBeenLastCalledWith(null);
    expect(location.href).toMatch(/\/Cork\/$/);
    stop();
  });
});
