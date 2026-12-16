import { describe, expect, it, vi, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

const createPost = vi.fn();
vi.mock("../lib/posts", () => ({
  createPost: (...args: unknown[]) => createPost(...args),
  errorCode: (err: { code?: string }) => err?.code,
}));

const { PostModal } = await import("./PostModal");

const setup = () => {
  const onClose = vi.fn();
  const user = userEvent.setup();
  render(<PostModal isOpen onClose={onClose} />);
  return { user, onClose };
};

describe("PostModal", () => {
  beforeEach(() => {
    createPost.mockReset();
  });

  it("is an accessible dialog that focuses the first field", () => {
    setup();
    expect(screen.getByRole("dialog", { name: "Create New Listing" })).toBeInTheDocument();
    expect(screen.getByLabelText("Title")).toHaveFocus();
  });

  it("shows field errors and does not submit invalid input", async () => {
    const { user } = setup();
    await user.click(screen.getByRole("button", { name: "Post Item" }));
    expect(screen.getByLabelText("Title")).toHaveAttribute("aria-invalid", "true");
    expect(screen.getByText("Please enter a title.")).toBeInTheDocument();
    expect(createPost).not.toHaveBeenCalled();
  });

  it("ignores non-numeric price input", async () => {
    const { user } = setup();
    const price = screen.getByLabelText("Price in US dollars");
    await user.type(price, "12abc.345");
    expect(price).toHaveValue("12.34");
  });

  it("submits normalized values and closes on success", async () => {
    createPost.mockResolvedValue(undefined);
    const { user, onClose } = setup();
    await user.type(screen.getByLabelText("Title"), "Desk lamp");
    await user.type(screen.getByLabelText("Price in US dollars"), "12.5");
    await user.type(screen.getByLabelText("Seller Name"), "Robin");
    await user.click(screen.getByRole("button", { name: "Post Item" }));

    expect(createPost).toHaveBeenCalledWith({
      title: "Desk lamp",
      price: 12.5,
      description: "",
      seller: "Robin",
      imageUrl: null,
    });
    expect(onClose).toHaveBeenCalled();
  });

  it("explains the rate limit when the server rejects a post", async () => {
    createPost.mockImplementation(async () => {
      throw Object.assign(new Error("denied"), { code: "permission-denied" });
    });
    const errSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    const { user, onClose } = setup();
    await user.type(screen.getByLabelText("Title"), "Desk lamp");
    await user.type(screen.getByLabelText("Price in US dollars"), "12");
    await user.type(screen.getByLabelText("Seller Name"), "Robin");
    await user.click(screen.getByRole("button", { name: "Post Item" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(/30 seconds/);
    expect(errSpy).toHaveBeenCalled();
    expect(onClose).not.toHaveBeenCalled();
  });

  it("previews the formatted price and caps whole dollars at 9 digits", async () => {
    const { user } = setup();
    const price = screen.getByLabelText("Price in US dollars");
    await user.type(price, "1234567.5");
    expect(screen.getByLabelText("Price as it will appear")).toHaveTextContent("$1,234,567.50");

    await user.clear(price);
    await user.type(price, "12345678901");
    expect(price).toHaveValue("123456789");
  });

  it("shows an image preview for a valid https link", async () => {
    const { user } = setup();
    await user.type(screen.getByLabelText("Image URL (optional)"), "i.imgur.com/cat.png");
    const img = await screen.findByAltText("Preview of the linked image");
    expect(img.getAttribute("src")).toContain(encodeURIComponent("https://i.imgur.com/cat.png"));
  });

  it("does not preview malformed links", async () => {
    const { user } = setup();
    await user.type(screen.getByLabelText("Image URL (optional)"), "not a link");
    await new Promise((r) => setTimeout(r, 500));
    expect(screen.queryByAltText("Preview of the linked image")).not.toBeInTheDocument();
  });

  it("closes on Escape", async () => {
    const { user, onClose } = setup();
    await user.keyboard("{Escape}");
    expect(onClose).toHaveBeenCalled();
  });
});
