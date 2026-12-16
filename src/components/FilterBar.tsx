import React from "react";
import { PRICE_INPUT_PATTERN, type FilterState } from "../lib/filterAndSort";

interface FilterBarProps {
  id: string;
  value: FilterState;
  onChange: (next: FilterState) => void;
  onClear: () => void;
  /** "My listings" only makes sense once this browser has an anonymous identity. */
  canFilterMine: boolean;
  resultCount: number;
  loadedCount: number;
}

export const FilterBar: React.FC<FilterBarProps> = ({
  id,
  value,
  onChange,
  onClear,
  canFilterMine,
  resultCount,
  loadedCount,
}) => {
  const setPrice = (key: "minPrice" | "maxPrice") => (e: React.ChangeEvent<HTMLInputElement>) => {
    if (PRICE_INPUT_PATTERN.test(e.target.value)) onChange({ ...value, [key]: e.target.value });
  };

  const min = Number(value.minPrice);
  const max = Number(value.maxPrice);
  const rangeInverted = value.minPrice !== "" && value.maxPrice !== "" && min > max;

  return (
    <div id={id} className="filter-bar" role="group" aria-label="Filter listings">
      <div className="filter-price">
        <label htmlFor="min-price">Price</label>
        <input
          id="min-price"
          type="text"
          inputMode="decimal"
          placeholder="Min $"
          value={value.minPrice}
          onChange={setPrice("minPrice")}
          aria-invalid={rangeInverted || undefined}
        />
        <span aria-hidden="true">to</span>
        <label htmlFor="max-price" className="sr-only">
          Maximum price
        </label>
        <input
          id="max-price"
          type="text"
          inputMode="decimal"
          placeholder="Max $"
          value={value.maxPrice}
          onChange={setPrice("maxPrice")}
          aria-invalid={rangeInverted || undefined}
        />
      </div>

      <label className="filter-check">
        <input
          type="checkbox"
          checked={value.hasImage}
          onChange={(e) => onChange({ ...value, hasImage: e.target.checked })}
        />
        Has photo
      </label>

      {canFilterMine && (
        <label className="filter-check">
          <input
            type="checkbox"
            checked={value.mineOnly}
            onChange={(e) => onChange({ ...value, mineOnly: e.target.checked })}
          />
          My listings
        </label>
      )}

      <span className="filter-summary">
        {rangeInverted
          ? "Min is above max"
          : `Showing ${resultCount} of ${loadedCount} loaded`}
      </span>

      <button type="button" className="filter-clear" onClick={onClear}>
        Clear
      </button>
    </div>
  );
};
