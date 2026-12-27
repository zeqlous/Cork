import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Select } from "./Select";

const options = [
  { value: "newest", label: "Newest" },
  { value: "oldest", label: "Oldest" },
  { value: "mostLiked", label: "Most liked" },
];
const setup = () => {
  const onChange = vi.fn();
  render(<Select label="Sort" value="newest" options={options} onChange={onChange} />);
  return { onChange, user: userEvent.setup(), box: screen.getByRole("combobox", { name: "Sort" }) };
};

describe("Select", () => {
  it("picks an option with the mouse", async () => {
    const { user, box, onChange } = setup();
    expect(screen.queryByRole("option")).toBeNull();
    await user.click(box);
    expect(screen.getByRole("option", { name: "Newest" })).toHaveAttribute("aria-selected", "true");
    await user.click(screen.getByRole("option", { name: "Oldest" }));
    expect(onChange).toHaveBeenCalledWith("oldest");
    expect(box).toHaveAttribute("aria-expanded", "false");
  });

  it("works from the keyboard", async () => {
    const { user, box, onChange } = setup();
    await user.tab();
    expect(box).toHaveFocus();
    await user.keyboard("{Enter}{ArrowDown}{ArrowDown}{ArrowDown}{Enter}");
    expect(onChange).toHaveBeenLastCalledWith("mostLiked");
    await user.keyboard("ol{Enter}");
    expect(onChange).toHaveBeenLastCalledWith("oldest");
  });

  it("closes on Escape without changing anything or closing what's around it", async () => {
    const { user, box, onChange } = setup();
    const outside = vi.fn();
    document.addEventListener("keydown", outside);
    await user.click(box);
    await user.keyboard("{ArrowDown}");
    outside.mockClear();
    await user.keyboard("{Escape}");
    document.removeEventListener("keydown", outside);
    expect(box).toHaveAttribute("aria-expanded", "false");
    expect(outside).not.toHaveBeenCalled();
    expect(onChange).not.toHaveBeenCalled();
  });
});
