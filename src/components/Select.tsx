import React, { useEffect, useId, useRef, useState } from "react";
import { Icon } from "./Icon";

export interface SelectOption<T extends string> {
  value: T;
  label: string;
  /** Small decoration before the label. */
  adornment?: React.ReactNode;
}

interface SelectProps<T extends string> {
  label: string;
  /** Shows the label inside the button ("Sort: Newest") rather than above it. */
  inline?: boolean;
  value: T;
  options: readonly SelectOption<T>[];
  onChange: (value: T) => void;
}

/**
 * Drop-down list, styled to match the theme. Works like a native one: arrow keys,
 * Home, End, Enter, Escape, and typing the start of an option.
 */
export const Select = <T extends string>({
  label,
  inline = false,
  value,
  options,
  onChange,
}: SelectProps<T>) => {
  const id = useId();
  const [isOpen, setIsOpen] = useState(false);
  const [active, setActive] = useState(0);
  const listRef = useRef<HTMLUListElement>(null);
  const typed = useRef({ text: "", at: 0 });

  const selected = Math.max(
    0,
    options.findIndex((o) => o.value === value)
  );
  const current = options[selected];

  useEffect(() => {
    if (isOpen) listRef.current?.children[active]?.scrollIntoView?.({ block: "nearest" });
  }, [isOpen, active]);

  const open = (index = selected) => {
    setActive(index);
    setIsOpen(true);
  };
  const choose = (index: number) => {
    const option = options[index];
    if (option && option.value !== value) onChange(option.value);
    setIsOpen(false);
  };

  const findTyped = (key: string): number => {
    const now = Date.now();
    const text = (now - typed.current.at < 700 ? typed.current.text : "") + key.toLowerCase();
    typed.current = { text, at: now };
    return options.findIndex((o) => o.label.toLowerCase().startsWith(text));
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.ctrlKey || e.metaKey) return;
    const last = options.length - 1;
    const isTyping = e.key.length === 1 && (e.key !== " " || Date.now() - typed.current.at < 700);

    if (isTyping) {
      const match = findTyped(e.key);
      if (match >= 0) open(match);
    } else if (e.key === "Tab") {
      if (isOpen) choose(active);
      return; // let focus move on
    } else if (!isOpen) {
      if (!["ArrowDown", "ArrowUp", "Enter", " "].includes(e.key)) return;
      open();
    } else {
      switch (e.key) {
        case "ArrowDown":
          setActive(Math.min(active + 1, last));
          break;
        case "ArrowUp":
          setActive(Math.max(active - 1, 0));
          break;
        case "Home":
          setActive(0);
          break;
        case "End":
          setActive(last);
          break;
        case "Enter":
        case " ":
          choose(active);
          break;
        case "Escape":
          e.stopPropagation(); // close the list, not the dialog around it
          setIsOpen(false);
          break;
        default:
          return;
      }
    }
    e.preventDefault();
  };

  return (
    <div className={`select ${inline ? "inline" : ""}`}>
      {!inline && (
        <span id={`${id}-label`} className="field-label">
          {label}
        </span>
      )}
      <button
        type="button"
        className="select-btn"
        role="combobox"
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        aria-controls={`${id}-list`}
        aria-activedescendant={isOpen ? `${id}-${active}` : undefined}
        aria-label={inline ? label : undefined}
        aria-labelledby={inline ? undefined : `${id}-label`}
        onClick={() => (isOpen ? setIsOpen(false) : open())}
        onKeyDown={handleKeyDown}
        onBlur={() => setIsOpen(false)}
      >
        {current?.adornment}
        {inline && <span className="select-prefix">{label}</span>}
        <span className="select-value">{current?.label}</span>
        <Icon name="chevron" />
      </button>
      <ul
        ref={listRef}
        id={`${id}-list`}
        className="select-list"
        role="listbox"
        aria-label={label}
        hidden={!isOpen}
        onMouseDown={(e) => e.preventDefault()} // keep focus on the button
      >
        {options.map((o, i) => (
          <li
            key={o.value}
            id={`${id}-${i}`}
            role="option"
            aria-selected={i === selected}
            className={i === active ? "active" : ""}
            onMouseMove={() => setActive(i)}
            onClick={() => choose(i)}
          >
            {o.adornment}
            <span className="select-value">{o.label}</span>
            {i === selected && <Icon name="check" />}
          </li>
        ))}
      </ul>
    </div>
  );
};
