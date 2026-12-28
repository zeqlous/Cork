import React from "react";
import type { FilterState } from "../lib/filterAndSort";
import { CATEGORIES } from "../lib/validatePin";

interface FilterBarProps {
  value: FilterState;
  onChange: (next: FilterState) => void;
  /** "My pins" only makes sense for members. */
  canFilterMine: boolean;
  resultCount: number;
  loadedCount: number;
}

const OPTIONS = [{ value: "all", label: "Everything" }, ...CATEGORIES] as const;

export const FilterBar: React.FC<FilterBarProps> = ({
  value,
  onChange,
  canFilterMine,
  resultCount,
  loadedCount,
}) => (
  <div className="filter-bar" role="group" aria-label="Filter pins">
    {OPTIONS.map((o) => (
      <button
        key={o.value}
        type="button"
        className="chip"
        aria-pressed={value.category === o.value}
        onClick={() => onChange({ ...value, category: o.value })}
      >
        {o.label}
      </button>
    ))}
    {canFilterMine && (
      <button
        type="button"
        className="chip"
        aria-pressed={value.mineOnly}
        onClick={() => onChange({ ...value, mineOnly: !value.mineOnly })}
      >
        My pins
      </button>
    )}
    <span className="filter-summary">
      {resultCount === loadedCount
        ? `${loadedCount} ${loadedCount === 1 ? "pin" : "pins"}`
        : `${resultCount} of ${loadedCount} pins`}
    </span>
  </div>
);
