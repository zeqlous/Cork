import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

const createPin = vi.hoisted(() => vi.fn());
const shrinkImage = vi.hoisted(() => vi.fn());
vi.mock("../lib/pins", () => ({ createPin }));
vi.mock("../lib/shrinkImage", async (original) => ({
  ...(await original<typeof import("../lib/shrinkImage")>()),
  shrinkImage,
}));

const { PinModal } = await import("./PinModal");
const { PictureError } = await import("../lib/shrinkImage");

const author = { uid: "1", username: "ana" };
const small = new Blob(["small"], { type: "image/webp" });
const file = new File(["big"], "shot.png", { type: "image/png" });

const setup = () => {
  const onClose = vi.fn();
  const user = userEvent.setup();
  render(<PinModal author={author} onClose={onClose} />);
  return { user, onClose };
};
const pinIt = () => screen.getByRole("button", { name: "Pin it" });

beforeEach(() => {
  createPin.mockReset().mockResolvedValue(undefined);
  shrinkImage.mockReset().mockResolvedValue(small);
  URL.createObjectURL = vi.fn(() => "blob:preview");
  URL.revokeObjectURL = vi.fn();
});

describe("PinModal", () => {
  it("shows field errors and does not submit an empty form", async () => {
    const { user } = setup();
    await user.click(pinIt());
    expect(screen.getByText("Please choose a picture.")).toBeInTheDocument();
    expect(screen.getByLabelText("Title")).toHaveAttribute("aria-invalid", "true");
    expect(createPin).not.toHaveBeenCalled();
  });

  it("submits the shrunken upload and closes", async () => {
    const { user, onClose } = setup();
    await user.upload(screen.getByLabelText("Choose a picture"), file);
    expect(await screen.findByAltText("Your picture")).toBeInTheDocument();
    await user.type(screen.getByLabelText("Title"), "Sunset");
    await user.click(pinIt());
    expect(createPin).toHaveBeenCalledWith(
      expect.objectContaining({ title: "Sunset", imageUrl: null }), small, author
    );
    expect(onClose).toHaveBeenCalled();
  });

  it("accepts a pasted screenshot", async () => {
    setup();
    fireEvent.paste(document, { clipboardData: { files: [file] } });
    expect(await screen.findByAltText("Your picture")).toBeInTheDocument();
  });

  it("explains a picture it can't use", async () => {
    shrinkImage.mockRejectedValue(new PictureError("That file isn't a picture."));
    const { user } = setup();
    await user.upload(screen.getByLabelText("Choose a picture"), file);
    expect(await screen.findByText("That file isn't a picture.")).toBeInTheDocument();
  });

  it("submits a link, with a proxied preview", async () => {
    const { user } = setup();
    await user.click(screen.getByRole("button", { name: "Use a link instead" }));
    await user.type(screen.getByLabelText("Link to a picture"), "i.imgur.com/cat.png");
    const preview = await screen.findByAltText("Preview of the linked picture");
    expect(preview.getAttribute("src")).toMatch(/^https:\/\/images\.weserv\.nl\//);
    await user.type(screen.getByLabelText("Title"), "Cat");
    await user.click(pinIt());
    expect(createPin).toHaveBeenCalledWith(
      expect.objectContaining({ imageUrl: "https://i.imgur.com/cat.png" }), null, author
    );
  });

  it("asks for credit when it's someone else's work", async () => {
    const { user } = setup();
    await user.click(screen.getByLabelText("I made or captured this"));
    await user.click(pinIt());
    expect(screen.getByLabelText("Who made it, or where is it from?")).toHaveAttribute("aria-invalid", "true");
  });

  it("explains a rejected pin and stays open", async () => {
    createPin.mockRejectedValue({ code: "permission-denied" });
    vi.spyOn(console, "error").mockImplementation(() => {});
    const { user, onClose } = setup();
    await user.upload(screen.getByLabelText("Choose a picture"), file);
    await screen.findByAltText("Your picture");
    await user.type(screen.getByLabelText("Title"), "Sunset");
    await user.click(pinIt());
    expect(await screen.findByRole("alert")).toHaveTextContent(/30 seconds/);
    expect(onClose).not.toHaveBeenCalled();
  });
});
