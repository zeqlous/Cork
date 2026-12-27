import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { examplesFor } from "../lib/examplePins";
import type { Pin } from "../types";

vi.mock("./PinImage", () => ({ PinImage: () => null }));
const { Card } = await import("./Card");

const example = examplesFor(0)[0]!;
const show = (pin: Pin) =>
  render(
    <Card
      pin={pin}
      isLiked={false}
      canRemove={false}
      canReport={false}
      reportCount={0}
      onLike={vi.fn()}
      onView={vi.fn()}
      onReport={vi.fn()}
      onRemove={vi.fn()}
    />
  );
const likeButton = () => screen.queryByRole("button", { name: /^Like / });

describe("Card", () => {
  it("labels example pins and leaves out the like button", () => {
    show(example);
    expect(screen.getByText("Example")).toBeInTheDocument();
    expect(likeButton()).toBeNull();
  });

  it("shows who pinned a real pin, with a like button", () => {
    show({ ...example, source: "upload", username: "ana" });
    expect(screen.getByText("ana")).toBeInTheDocument();
    expect(likeButton()).toBeInTheDocument();
  });
});
