import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { AskModal } from "./AskModal";

const setup = (onConfirm: (reason: string) => Promise<string | null>) => {
  const onClose = vi.fn();
  render(
    <AskModal
      title="Report this pin?"
      message="Only the site owner sees reports."
      confirmLabel="Send report"
      reasonLabel="What's wrong with it?"
      onConfirm={onConfirm}
      onClose={onClose}
    />
  );
  return { onClose, user: userEvent.setup() };
};

describe("AskModal", () => {
  it("passes the reason on, then closes", async () => {
    const onConfirm = vi.fn().mockResolvedValue(null);
    const { user, onClose } = setup(onConfirm);
    await user.type(screen.getByLabelText("What's wrong with it?"), "Not theirs");
    await user.click(screen.getByRole("button", { name: "Send report" }));
    expect(onConfirm).toHaveBeenCalledWith("Not theirs");
    expect(onClose).toHaveBeenCalledOnce();
  });

  it("stays open and explains when it fails", async () => {
    const { user, onClose } = setup(async () => "Couldn't send that.");
    await user.click(screen.getByRole("button", { name: "Send report" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Couldn't send that.");
    expect(onClose).not.toHaveBeenCalled();
  });

  it("does nothing on cancel", async () => {
    const onConfirm = vi.fn();
    const { user, onClose } = setup(onConfirm);
    await user.click(screen.getByRole("button", { name: "Cancel" }));
    expect(onConfirm).not.toHaveBeenCalled();
    expect(onClose).toHaveBeenCalledOnce();
  });
});
